// Mục Bảng điều khiển (client): đọc số liệu qua useQuery để vào lại trang
// trong 30s thì lấy từ cache (không gọi Supabase, không hiện skeleton),
// quá 30s thì tải lại nền trong lúc số liệu cũ vẫn hiển thị.
//
// Nội dung chia 4 tab cho đỡ dài (2026-12-23): Tổng quan / Người chơi /
// Phiên chơi / Thiết bị & mùa. Tab đang mở ghi vào hash của URL
// (#tong-quan, #nguoi-choi, #phien-choi, #thiet-bi) để tải lại trang
// hoặc gửi link vẫn mở đúng tab; nút Back/Forward cũng đổi tab theo.
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AdminError from "@/components/AdminError";
import BarChart from "@/components/BarChart";
import DonutChart from "@/components/DonutChart";
import HorizontalBars from "@/components/HorizontalBars";
import LineChart from "@/components/LineChart";
import StackedBarChart from "@/components/StackedBarChart";
import RefreshButton from "@/components/RefreshButton";
import DeviceCell from "@/components/DeviceCell";
import SeasonControl from "@/components/SeasonControl";
import { formatDateTime, modeLabel, sessionStatusLabel } from "@/lib/format";
import { adminQueryErrorTitle, useDashboardQuery } from "@/lib/admin-queries";
import type { SessionRow } from "@/lib/types";

const MEDALS = ["🥇", "🥈", "🥉"];

/** Màu cố định theo chế độ để donut/chú thích nhất quán giữa các lần tải. */
const MODE_COLORS: Record<string, string> = {
  shooter: "#0a4a7a",
  quiz: "#ff6b57",
  matching: "#f7b731",
  flashcards: "#1dd1a1",
  grammar: "#6c5ce7",
  reading: "#00b8d9",
  writing: "#e84393",
};

const TABS = [
  { id: "tong-quan", label: "Tổng quan", icon: "📊" },
  { id: "nguoi-choi", label: "Người chơi", icon: "👥" },
  { id: "phien-choi", label: "Phiên chơi", icon: "🎮" },
  { id: "thiet-bi", label: "Thiết bị & mùa", icon: "📱" },
] as const;

type TabId = (typeof TABS)[number]["id"];

function tabFromHash(): TabId {
  if (typeof window === "undefined") return "tong-quan";
  const hash = window.location.hash.replace(/^#/, "").split("?")[0];
  return TABS.some((t) => t.id === hash) ? (hash as TabId) : "tong-quan";
}

// --- Bộ lọc tab Phiên chơi (2026-12-23) ---
// Lọc ghi vào hash dạng #phien-choi?mode=quiz&level=2&who=guest&range=7&q=...
// để tải lại trang / gửi link vẫn giữ nguyên bộ lọc.
interface SessionFilters {
  mode: string; // "" = mọi chế độ
  level: string; // "" = mọi level
  who: string; // "" | "guest" | "registered"
  status: string; // "" | "finished" | "playing"
  device: string; // "" | "mobile" | "desktop"
  range: string; // "all" | "7" | "14" | "30"
  q: string; // tìm theo tên người chơi
}
const EMPTY_FILTERS: SessionFilters = {
  mode: "", level: "", who: "", status: "", device: "", range: "all", q: "",
};

function filtersFromHash(): SessionFilters {
  if (typeof window === "undefined") return EMPTY_FILTERS;
  const query = window.location.hash.split("?")[1] ?? "";
  const params = new URLSearchParams(query);
  const pick = (key: keyof SessionFilters) => params.get(key) ?? EMPTY_FILTERS[key];
  return {
    mode: pick("mode"), level: pick("level"), who: pick("who"),
    status: pick("status"), device: pick("device"),
    range: ["7", "14", "30"].includes(pick("range")) ? pick("range") : "all",
    q: pick("q"),
  };
}

function hashFor(tab: TabId, f: SessionFilters): string {
  if (tab !== "phien-choi") return `#${tab}`;
  const params = new URLSearchParams();
  (Object.keys(EMPTY_FILTERS) as (keyof SessionFilters)[]).forEach((k) => {
    if (f[k] !== EMPTY_FILTERS[k]) params.set(k, f[k]);
  });
  const query = params.toString();
  return query ? `#phien-choi?${query}` : "#phien-choi";
}

/** Mốc bắt đầu cửa sổ N ngày gồm hôm nay, 00:00 giờ VN (giống phía server). */
function vnWindowStartMs(days: number): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((x) => x.type === type)?.value ?? 0);
  const todayStartUtc = Date.UTC(get("year"), get("month") - 1, get("day")) - 7 * 3600000;
  return todayStartUtc - (days - 1) * 86400000;
}

/** Phiên có khớp bộ lọc không; `ignore` = bỏ qua một chiều lọc (cross-filter:
 *  biểu đồ chế độ không tự lọc theo chế độ, biểu đồ level tương tự). */
function sessionMatches(s: SessionRow, f: SessionFilters, ignore?: keyof SessionFilters): boolean {
  if (ignore !== "mode" && f.mode && s.mode !== f.mode) return false;
  if (ignore !== "level" && f.level && String(s.level) !== f.level) return false;
  if (f.who === "guest" && !s.isGuest) return false;
  if (f.who === "registered" && s.isGuest) return false;
  if (f.status && (s.status ?? "finished") !== f.status) return false;
  if (f.device && s.device?.type !== f.device) return false;
  if (f.range !== "all" && +new Date(s.playedAt) < vnWindowStartMs(Number(f.range))) return false;
  if (f.q && !s.playerName.toLowerCase().includes(f.q.trim().toLowerCase())) return false;
  return true;
}

export default function DashboardSection() {
  const { data, isLoading, isError, error } = useDashboardQuery();
  const [tab, setTab] = useState<TabId>("tong-quan");
  const [filters, setFilters] = useState<SessionFilters>(EMPTY_FILTERS);

  // Mở đúng tab theo hash khi vào trang; Back/Forward (popstate) và
  // sửa hash tay (hashchange) cũng đổi tab theo.
  useEffect(() => {
    setTab(tabFromHash());
    setFilters(filtersFromHash());
    const onNav = () => {
      setTab(tabFromHash());
      setFilters(filtersFromHash());
    };
    window.addEventListener("popstate", onNav);
    window.addEventListener("hashchange", onNav);
    return () => {
      window.removeEventListener("popstate", onNav);
      window.removeEventListener("hashchange", onNav);
    };
  }, []);

  const selectTab = useCallback(
    (id: TabId) => {
      setTab(id);
      // pushState thay vì gán location.hash để trang không nhảy cuộn
      // tới phần tử trùng id và vẫn có mục lịch sử cho nút Back.
      window.history.pushState(null, "", hashFor(id, filters));
    },
    [filters],
  );

  // Đổi bộ lọc: replaceState (không spam lịch sử Back từng phím gõ tìm kiếm).
  const updateFilters = useCallback((next: SessionFilters) => {
    setFilters(next);
    window.history.replaceState(null, "", hashFor("phien-choi", next));
  }, []);
  const setFilter = useCallback(
    (key: keyof SessionFilters, value: string) =>
      updateFilters({ ...filters, [key]: value }),
    [filters, updateFilters],
  );
  const hasFilters = (Object.keys(EMPTY_FILTERS) as (keyof SessionFilters)[]).some(
    (k) => filters[k] !== EMPTY_FILTERS[k],
  );

  // Số liệu tab Phiên chơi sau lọc (cross-filter cho 2 biểu đồ đầu).
  const sessionView = useMemo(() => {
    if (!data) return null;
    const all = data.sessions;
    const filtered = all.filter((s) => sessionMatches(s, filters));
    const forMode = all.filter((s) => sessionMatches(s, filters, "mode"));
    const forLevel = all.filter((s) => sessionMatches(s, filters, "level"));
    const modeCounts = data.modeCounts.map((m) => ({
      mode: m.mode,
      games: forMode.filter((s) => s.mode === m.mode).length,
    }));
    const levelCounts = data.levelCounts.map((l) => ({
      level: l.level,
      games: forLevel.filter((s) => s.level === l.level).length,
    }));
    // Độ chính xác theo ngày: khung = khoảng ngày đang lọc (tất cả = 14 ngày),
    // chỉ ván đã xong (ván dở accuracy 0 mặc định, không tính).
    const frameDays = filters.range === "all" ? 14 : Number(filters.range);
    const keyFmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
    });
    const labelFmt = new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit",
    });
    const accMap = new Map<string, { sum: number; games: number }>();
    for (const s of filtered) {
      if ((s.status ?? "finished") === "playing") continue;
      const d = new Date(s.playedAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = keyFmt.format(d);
      const acc = accMap.get(key) ?? { sum: 0, games: 0 };
      acc.sum += s.accuracy ?? 0;
      acc.games += 1;
      accMap.set(key, acc);
    }
    const dailyAccuracy = Array.from({ length: frameDays }, (_, i) => {
      const d = new Date(Date.now() - (frameDays - 1 - i) * 86400000);
      const acc = accMap.get(keyFmt.format(d));
      return {
        label: labelFmt.format(d),
        accuracy: acc && acc.games > 0 ? Math.round(acc.sum / acc.games) : null,
        games: acc?.games ?? 0,
      };
    });
    const weekdayFmt = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Ho_Chi_Minh", weekday: "short",
    });
    const weekdayOrder = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const weekdayLabels = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "CN"];
    const weekdayMap = new Map<string, number>();
    for (const s of filtered) {
      const d = new Date(s.playedAt);
      if (Number.isNaN(d.getTime())) continue;
      const wd = weekdayFmt.format(d);
      weekdayMap.set(wd, (weekdayMap.get(wd) ?? 0) + 1);
    }
    const weekdayCounts = weekdayOrder.map((wd, i) => ({
      label: weekdayLabels[i],
      games: weekdayMap.get(wd) ?? 0,
    }));
    return { filtered, modeCounts, levelCounts, dailyAccuracy, frameDays, weekdayCounts };
  }, [data, filters]);

  // Phím mũi tên trái/phải chuyển tab như tablist chuẩn.
  const onTabKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const idx = TABS.findIndex((t) => t.id === tab);
    const next =
      TABS[(idx + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
    selectTab(next.id);
    document
      .querySelector<HTMLButtonElement>(`[role="tab"][data-tab="${next.id}"]`)
      ?.focus();
  };

  const dataState = isLoading ? (
    <p className="empty-note">Đang tải bảng điều khiển…</p>
  ) : isError ? (
    <AdminError
      title={adminQueryErrorTitle(error)}
      message={error instanceof Error ? error.message : "Không đọc được dữ liệu."}
    />
  ) : !data ? (
    <p className="empty-note">Chưa có dữ liệu.</p>
  ) : null;

  return (
    <>
      <div className="page-head page-head-row">
        <div>
          <h1>Bảng điều khiển</h1>
          <p>Tổng quan người chơi và phiên chơi của game Vocab Shooter.</p>
        </div>
        <RefreshButton />
      </div>

      <div className="dash-tabs" role="tablist" aria-label="Mục bảng điều khiển">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            data-tab={t.id}
            aria-selected={tab === t.id}
            tabIndex={tab === t.id ? 0 : -1}
            className={`dash-tab${tab === t.id ? " active" : ""}`}
            onClick={() => selectTab(t.id)}
            onKeyDown={onTabKeyDown}
          >
            <span aria-hidden="true">{t.icon}</span> {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {tab === "thiet-bi" ? (
          <>
            <SeasonControl />
            {dataState ??
              (data && (
                <>
              <div className="chart-grid chart-grid-single">
              <section className="chart-card" aria-label="Phiên chơi theo thiết bị">
                            <h2>Thiết bị chơi — Mobile / Desktop</h2>
                            {data.deviceStats.mobile + data.deviceStats.desktop === 0 ? (
                              <p className="empty-note">
                                Chưa có dữ liệu thiết bị. Số liệu bắt đầu có từ các phiên chơi mới
                                {data.deviceStats.unknown > 0
                                  ? ` (${data.deviceStats.unknown} phiên cũ chưa ghi thiết bị)`
                                  : ""}
                                .
                              </p>
                            ) : (
                              <>
                                <DonutChart
                                  slices={[
                                    { label: "📱 Mobile", value: data.deviceStats.mobile, color: "#ff6b57" },
                                    { label: "💻 Desktop", value: data.deviceStats.desktop, color: "#0a4a7a" },
                                  ]}
                                  centerLabel="phiên có dữ liệu"
                                  unit="phiên"
                                />
                                <p className="card-link">
                                  {data.deviceStats.mobilePlayers} người/khách chơi bằng Mobile ·{" "}
                                  {data.deviceStats.desktopPlayers} bằng Desktop
                                  {data.deviceStats.unknown > 0
                                    ? ` · ${data.deviceStats.unknown} phiên cũ chưa ghi thiết bị`
                                    : ""}
                                </p>
                              </>
                            )}
                          </section>
              </div>
                </>
              ))}
          </>
        ) : dataState ? (
          dataState
        ) : (
          data && (
            <>
              {tab === "tong-quan" && (
                <>
              <section className="stat-grid" aria-label="Thống kê tổng quan">
                          <div className="stat-card">
                            <span className="stat-icon" aria-hidden="true">
                              👥
                            </span>
                            <span className="stat-label">Người chơi</span>
                            <b>{data.usersCount}</b>
                            <span className="stat-sub">+{data.newUsersToday} hôm nay</span>
                          </div>
                          <div className="stat-card">
                            <span className="stat-icon" aria-hidden="true">
                              🎮
                            </span>
                            <span className="stat-label">Tổng số ván đã chơi</span>
                            <b>{data.gamesCount}</b>
                            <span className="stat-sub">+{data.gamesToday} hôm nay</span>
                          </div>
                          <div className="stat-card">
                            <span className="stat-icon" aria-hidden="true">
                              🎯
                            </span>
                            <span className="stat-label">Tổng từ bắt đúng</span>
                            <b>{data.totalCorrect}</b>
                            <span className="stat-sub">mọi người chơi</span>
                          </div>
                          <div className="stat-card">
                            <span className="stat-icon" aria-hidden="true">
                              ✅
                            </span>
                            <span className="stat-label">Độ chính xác trung bình</span>
                            <b>{data.avgAccuracy}%</b>
                            <span className="stat-sub">mọi phiên chơi</span>
                          </div>
                        </section>
              <div className="chart-grid">
              <section className="chart-card" aria-label="Ván chơi 14 ngày qua">
                            <h2>Ván chơi — 14 ngày qua</h2>
                            {data.gamesCount === 0 ? (
                              <p className="empty-note">Chưa có phiên chơi nào được lưu.</p>
                            ) : (
                              <BarChart data={data.dailyGames} color="#0a4a7a" unit="ván" />
                            )}
                          </section>
              <section className="chart-card" aria-label="Người chơi mới 14 ngày qua">
                            <h2>Người chơi mới — 14 ngày qua</h2>
                            {data.usersCount === 0 ? (
                              <p className="empty-note">Chưa có người chơi nào đăng ký.</p>
                            ) : (
                              <LineChart
                                data={data.dailyUsers.map((d) => ({ label: d.label, value: d.value }))}
                                color="#1dd1a1"
                                unit=" người"
                              />
                            )}
                          </section>
              </div>
                </>
              )}
              {tab === "nguoi-choi" && (
                <>
              <section aria-label="Thống kê người dùng">
                          <h2 className="section-title">Thống kê người dùng</h2>
                          <div className="stat-grid stat-grid-tight">
                            <div className="stat-card">
                              <span className="stat-icon" aria-hidden="true">
                                ✨
                              </span>
                              <span className="stat-label">Tài khoản mới — 7 ngày qua</span>
                              <b>{data.newUsers7d}</b>
                              <span className="stat-sub">
                                +{data.newUsersToday} hôm nay · {data.newUsers30d} trong 30 ngày
                              </span>
                            </div>
                            <div className="stat-card">
                              <span className="stat-icon" aria-hidden="true">
                                🔥
                              </span>
                              <span className="stat-label">Người chơi hoạt động — 7 ngày qua</span>
                              <b>{data.activeUsers7d}</b>
                              <span className="stat-sub">
                                {data.activeUsers30d} người trong 30 ngày · tổng {data.usersCount} tài khoản
                              </span>
                            </div>
                            <div className="stat-card">
                              <span className="stat-icon" aria-hidden="true">
                                👤
                              </span>
                              <span className="stat-label">Khách đã chơi (chưa đăng nhập)</span>
                              <b>{data.distinctGuests}</b>
                              <span className="stat-sub">
                                {data.guestGamesCount} phiên khách · +{data.guestGamesToday} hôm nay
                              </span>
                            </div>
                            <div className="stat-card">
                              <span className="stat-icon" aria-hidden="true">
                                🏁
                              </span>
                              <span className="stat-label">Tỉ lệ ván chơi xong</span>
                              <b>
                                {data.gamesCount === 0
                                  ? "—"
                                  : `${Math.round((data.finishedCount / data.gamesCount) * 100)}%`}
                              </b>
                              <span className="stat-sub">
                                {data.finishedCount} đã xong · {data.playingCount} đang chơi/chưa xong
                              </span>
                            </div>
                          </div>
                        </section>
              <div className="chart-grid">
              <section className="chart-card" aria-label="Top 10 người chơi">
                            <h2>Top 10 người chơi</h2>
                            {data.topPlayers.length === 0 ? (
                              <p className="empty-note">Chưa có phiên chơi nào được lưu.</p>
                            ) : (
                              <>
                                <HorizontalBars
                                  items={data.topPlayers.map((p, i) => ({
                                    label: p.name,
                                    value: p.bestScore,
                                    sub: `${p.games} ván`,
                                    rank: MEDALS[i] ?? String(i + 1),
                                  }))}
                                  color="#ff6b57"
                                  unit="điểm"
                                />
                                <p className="card-link">
                                  <Link href="/admin/nguoi-choi">Xem tất cả người chơi →</Link>
                                </p>
                              </>
                            )}
                          </section>
              <section className="chart-card" aria-label="Khách và người đã đăng ký theo ngày">
                            <h2>Khách / đã đăng ký — 14 ngày qua</h2>
                            {data.gamesCount === 0 ? (
                              <p className="empty-note">Chưa có phiên chơi nào được lưu.</p>
                            ) : (
                              <StackedBarChart
                                data={data.dailySplit}
                                bottomLabel="Đã đăng ký"
                                topLabel="Khách"
                                unit="phiên"
                              />
                            )}
                          </section>
              </div>
              <div className="chart-grid">
              <section
                            className="chart-card"
                            aria-label="Khách, người đã đăng ký và trạng thái phiên"
                          >
                            <h2>Khách và trạng thái phiên</h2>
                            {data.gamesCount === 0 ? (
                              <p className="empty-note">Chưa có phiên chơi nào được lưu.</p>
                            ) : (
                              <>
                                <h3 className="chart-subhead">Ai đang chơi?</h3>
                                <HorizontalBars
                                  items={[
                                    {
                                      label: "Đã đăng ký",
                                      value: data.registeredGamesCount,
                                      sub: `${Math.round((data.registeredGamesCount / data.gamesCount) * 100)}%`,
                                    },
                                    {
                                      label: "Khách",
                                      value: data.guestGamesCount,
                                      sub: `${Math.round((data.guestGamesCount / data.gamesCount) * 100)}%`,
                                    },
                                  ]}
                                  color="#0a4a7a"
                                  unit="phiên"
                                />
                                <h3 className="chart-subhead">Phiên đã kết thúc chưa?</h3>
                                <HorizontalBars
                                  items={[
                                    {
                                      label: "Đã xong",
                                      value: data.finishedCount,
                                      sub: `${Math.round((data.finishedCount / data.gamesCount) * 100)}%`,
                                    },
                                    {
                                      label: "Đang chơi",
                                      value: data.playingCount,
                                      sub: `${Math.round((data.playingCount / data.gamesCount) * 100)}%`,
                                    },
                                  ]}
                                  color="#1dd1a1"
                                  unit="phiên"
                                />
                              </>
                            )}
                          </section>
              <section className="chart-card" aria-label="Tỉ lệ trả lời đúng và sai">
                            <h2>Trả lời đúng / sai</h2>
                            {data.totalCorrect + data.totalMissed === 0 ? (
                              <p className="empty-note">Chưa có lượt trả lời nào được lưu.</p>
                            ) : (
                              <DonutChart
                                slices={[
                                  { label: "Đúng", value: data.totalCorrect, color: "#1dd1a1" },
                                  { label: "Sai", value: data.totalMissed, color: "#ff6b57" },
                                ]}
                                centerLabel="lượt trả lời"
                                unit="lượt"
                              />
                            )}
                          </section>
              </div>
                </>
              )}
              {tab === "phien-choi" && sessionView && (
                <>
                  <div className="session-filters" role="search" aria-label="Lọc phiên chơi">
                    <input
                      className="search-input session-filter-search"
                      type="search"
                      placeholder="Tìm theo tên người chơi…"
                      aria-label="Tìm theo tên người chơi"
                      value={filters.q}
                      onChange={(e) => setFilter("q", e.target.value)}
                    />
                    <select
                      className="filter-select"
                      aria-label="Lọc theo chế độ chơi"
                      value={filters.mode}
                      onChange={(e) => setFilter("mode", e.target.value)}
                    >
                      <option value="">Mọi chế độ</option>
                      {data.modeCounts.map((m) => (
                        <option key={m.mode} value={m.mode}>
                          {modeLabel(m.mode)}
                        </option>
                      ))}
                    </select>
                    <select
                      className="filter-select"
                      aria-label="Lọc theo level"
                      value={filters.level}
                      onChange={(e) => setFilter("level", e.target.value)}
                    >
                      <option value="">Mọi level</option>
                      {data.levelCounts.map((l) => (
                        <option key={l.level} value={String(l.level)}>
                          Level {l.level}
                        </option>
                      ))}
                    </select>
                    <select
                      className="filter-select"
                      aria-label="Lọc khách hay đã đăng ký"
                      value={filters.who}
                      onChange={(e) => setFilter("who", e.target.value)}
                    >
                      <option value="">Khách + đã đăng ký</option>
                      <option value="guest">Chỉ khách</option>
                      <option value="registered">Chỉ đã đăng ký</option>
                    </select>
                    <select
                      className="filter-select"
                      aria-label="Lọc theo trạng thái phiên"
                      value={filters.status}
                      onChange={(e) => setFilter("status", e.target.value)}
                    >
                      <option value="">Mọi trạng thái</option>
                      <option value="finished">Đã xong</option>
                      <option value="playing">Đang chơi</option>
                    </select>
                    <select
                      className="filter-select"
                      aria-label="Lọc theo thiết bị"
                      value={filters.device}
                      onChange={(e) => setFilter("device", e.target.value)}
                    >
                      <option value="">Mọi thiết bị</option>
                      <option value="mobile">📱 Mobile</option>
                      <option value="desktop">💻 Desktop</option>
                    </select>
                    <select
                      className="filter-select"
                      aria-label="Lọc theo khoảng ngày"
                      value={filters.range}
                      onChange={(e) => setFilter("range", e.target.value)}
                    >
                      <option value="all">Tất cả thời gian</option>
                      <option value="7">7 ngày qua</option>
                      <option value="14">14 ngày qua</option>
                      <option value="30">30 ngày qua</option>
                    </select>
                    <span className="toolbar-count" role="status">
                      {sessionView.filtered.length} / {data.gamesCount} phiên
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost session-filter-clear"
                      disabled={!hasFilters}
                      onClick={() => updateFilters(EMPTY_FILTERS)}
                    >
                      Xóa lọc
                    </button>
                  </div>
                  {sessionView.filtered.length === 0 ? (
                    <section className="admin-section">
                      <p className="empty-note">
                        Không có phiên chơi nào khớp bộ lọc.{" "}
                        <button
                          type="button"
                          className="link-button"
                          onClick={() => updateFilters(EMPTY_FILTERS)}
                        >
                          Xóa bộ lọc
                        </button>{" "}
                        để xem tất cả.
                      </p>
                    </section>
                  ) : (
                    <>
              <div className="chart-grid">
              <section className="chart-card" aria-label="Tỉ lệ phiên chơi theo chế độ">
                            <h2>Tỉ lệ phiên theo chế độ</h2>
                            <DonutChart
                                slices={sessionView.modeCounts
                                  .filter((m) => m.games > 0)
                                  .map((m) => ({
                                    label: modeLabel(m.mode),
                                    value: m.games,
                                    color: MODE_COLORS[m.mode] ?? "#94a3b8",
                                  }))}
                                centerLabel="phiên chơi"
                                unit="phiên"
                              />
                          </section>
              <section className="chart-card" aria-label="Ván chơi theo level">
                            <h2>Ván chơi theo level</h2>
                            <HorizontalBars
                                items={sessionView.levelCounts.map((l) => ({
                                  label: `Level ${l.level}`,
                                  value: l.games,
                                }))}
                                color="#0a4a7a"
                                unit="ván"
                              />
                          </section>
              </div>
              <div className="chart-grid">
              <section className="chart-card" aria-label="Độ chính xác trung bình theo ngày">
                            <h2>Độ chính xác — {sessionView.frameDays} ngày qua</h2>
                            <LineChart
                                data={sessionView.dailyAccuracy.map((d) => ({
                                  label: d.label,
                                  value: d.accuracy,
                                  tooltip:
                                    d.accuracy === null
                                      ? `${d.label}: không có ván nào`
                                      : `${d.label}: ${d.accuracy}% (${d.games} ván)`,
                                }))}
                                color="#6c5ce7"
                                unit="%"
                                maxValue={100}
                                labelZero
                              />
                          </section>
              <section className="chart-card" aria-label="Ván chơi theo thứ trong tuần">
                            <h2>Ván chơi theo thứ trong tuần</h2>
                            <BarChart
                                data={sessionView.weekdayCounts.map((w) => ({
                                  date: w.label,
                                  label: w.label,
                                  value: w.games,
                                }))}
                                color="#e84393"
                                unit="ván"
                              />
                          </section>
              </div>
              <section className="admin-section">
                          <h2>
                            {hasFilters
                              ? `Phiên chơi khớp bộ lọc — ${Math.min(10, sessionView.filtered.length)} gần nhất`
                              : "10 phiên chơi gần nhất"}
                          </h2>
                            <div className="table-wrap">
                              <table className="data-table">
                                <thead>
                                  <tr>
                                    <th>Người chơi</th>
                                    <th>Chế độ</th>
                                    <th>Điểm</th>
                                    <th>Level</th>
                                    <th>WPM</th>
                                    <th>Chính xác</th>
                                    <th>Thiết bị</th>
                                    <th>Trạng thái</th>
                                    <th>Thời gian</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {sessionView.filtered.slice(0, 10).map((s) => (
                                    <tr key={s.id}>
                                      <td>
                                        <strong>{s.playerName}</strong>
                                      </td>
                                      <td>{modeLabel(s.mode)}</td>
                                      <td>{s.score}</td>
                                      <td>{s.level}</td>
                                      <td>{s.wpm}</td>
                                      <td>{s.accuracy}%</td>
                                      <td>
                                        <DeviceCell device={s.device} context={s.playerName} />
                                      </td>
                                      <td>{sessionStatusLabel(s.status)}</td>
                                      <td>{formatDateTime(s.playedAt)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          <p className="card-link">
                            <Link href="/admin/phien-choi">Xem thêm — tất cả {data.gamesCount} phiên chơi →</Link>
                          </p>
                        </section>
                    </>
                  )}
                </>
              )}
            </>
          )
        )}
      </div>
    </>
  );
}
