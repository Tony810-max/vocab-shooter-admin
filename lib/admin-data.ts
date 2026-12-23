// Đọc dữ liệu quản trị qua service_role client (chỉ chạy ở phía server).
// Mọi lỗi Supabase (chưa cấu hình key, chưa chạy migration, lỗi mạng) đều
// được ném ra để trang gọi tới bắt và hiển thị trạng thái thân thiện.
import { AdminNotConfiguredError, getAdminClient, getServiceKeyKind } from "@/lib/supabase/admin";
import type { GameSession, PlayerRow, Profile, SessionRow } from "@/lib/types";

/** Chi tiết lỗi PostgREST: kèm mã lỗi (vd: 42501) vì thông báo đôi khi rỗng. */
function describePostgrestError(error: { code?: string; message?: string }): string {
  const code = error.code ? `[${error.code}] ` : "";
  return `${code}${error.message ?? ""}`;
}

/** Dịch lỗi kỹ thuật thành tiêu đề + thông báo thân thiện cho trang admin. */
export function adminErrorMessage(error: unknown): { title: string; message: string } {
  if (error instanceof AdminNotConfiguredError) {
    return {
      title: "Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY",
      message:
        "Thêm SUPABASE_SERVICE_ROLE_KEY (lấy trong Supabase Dashboard → Project Settings → API) vào biến môi trường rồi deploy lại. Key này chỉ ở phía server, không bao giờ đưa lên trình duyệt.",
    };
  }
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("Could not find the table") || message.includes("PGRST205")) {
    return {
      title: "Chưa có dữ liệu",
      message:
        "Chưa tìm thấy bảng profiles / game_sessions trong Supabase. Chạy file migration 001_auth_progress.sql (repo game chính) một lần trong Supabase Dashboard → SQL Editor rồi tải lại trang.",
    };
  }
  if (message.includes("Invalid API key")) {
    return {
      title: "Service role key không hợp lệ",
      message:
        "SUPABASE_SERVICE_ROLE_KEY trong Vercel đã sai hoặc key đó đã bị xóa trong Supabase. Copy Secret key hiện tại trong Supabase Dashboard → Settings → API Keys vào biến đó rồi deploy lại.",
    };
  }
  if (message.includes("permission denied") || message.includes("42501")) {
    const kind = getServiceKeyKind();
    // Từ 30/10/2026 Supabase không tự cấp quyền cho bảng mới: Secret key bỏ
    // qua RLS nhưng KHÔNG bỏ qua GRANT, nên service_role vẫn báo 42501 nếu
    // bảng chưa có GRANT cho nó. Đây là nguyên nhân thật khi key đã đúng.
    if (kind.startsWith("sb_secret_")) {
      return {
        title: "Bảng chưa cấp quyền cho service_role",
        message:
          "Key đang dùng đã là Secret key. Từ 30/10/2026 Supabase không tự cấp quyền cho bảng mới — Secret key bỏ qua RLS nhưng không bỏ qua GRANT. Chạy trong Supabase Dashboard → SQL Editor: grant select, insert, update, delete on public.profiles to service_role; grant select, insert, update, delete on public.game_sessions to service_role; rồi tải lại trang (không cần redeploy).",
      };
    }
    return {
      title: "Key chưa đủ quyền đọc bảng",
      message: `Key đang dùng trong bản deploy: ${kind}. SUPABASE_SERVICE_ROLE_KEY trong Vercel phải là Secret key (bắt đầu bằng sb_secret_) — kiểm tra lại biến rồi bấm Redeploy để bản chạy mới nhận key đúng.`,
    };
  }
  // Lỗi rỗng (không có chi tiết sau dấu ":"): thường do truy vấn đếm dùng
  // HEAD nên Supabase không trả được nội dung lỗi, và key trong bản deploy
  // đang chạy chưa phải Secret key đúng. Từ bản này, truy vấn đếm không dùng
  // HEAD nữa nên lỗi sau sẽ luôn có chi tiết; còn lỗi rỗng này thì xử lý
  // bằng cách kiểm tra lại biến rồi Redeploy.
  if (/:\s*$/.test(message)) {
    return {
      title: "Không đọc được dữ liệu (lỗi không có chi tiết)",
      message:
        "Supabase trả lỗi rỗng. Kiểm tra SUPABASE_SERVICE_ROLE_KEY trong Vercel (project vocab-shooter-admin, môi trường Production, giá trị phải bắt đầu bằng sb_secret_) rồi bấm Redeploy và tải lại trang.",
    };
  }
  return {
    title: "Không đọc được dữ liệu",
    message: `Supabase báo lỗi: ${message}`,
  };
}

/**
 * Đọc TOÀN BỘ một bảng theo từng trang 1000 hàng. PostgREST giới hạn mỗi
 * truy vấn tối đa 1000 hàng — select không phân trang sẽ bị cắt cụt âm thầm
 * khi bảng lớn hơn 1000 hàng và mọi thống kê tổng hợp đều sai. Hàm này lặp
 * range() cho tới khi trang cuối trả về ít hơn 1000 hàng.
 */
async function fetchAllRows<T>(
  table: string,
  columns: string,
  fallbackColumns?: string,
): Promise<T[]> {
  const admin = getAdminClient();
  const PAGE = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    let { data, error } = await admin
      .from(table)
      .select(columns)
      .range(from, from + PAGE - 1);
    if (error && fallbackColumns && from === 0) {
      // Cột mới chưa có (migration chưa chạy): đọc lại không kèm cột đó
      // thay vì làm hỏng cả trang — vd cột device của migration 012.
      columns = fallbackColumns;
      fallbackColumns = undefined;
      ({ data, error } = await admin
        .from(table)
        .select(columns)
        .range(from, from + PAGE - 1));
    }
    if (error) throw new Error(`Không đọc được bảng ${table}: ${describePostgrestError(error)}`);
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  return rows;
}

async function fetchProfiles(): Promise<Map<string, Profile>> {
  const rows = await fetchAllRows<Profile>("profiles", "id, display_name, created_at");
  const map = new Map<string, Profile>();
  for (const row of rows) map.set(row.id, row);
  return map;
}

async function fetchAuthUsers(): Promise<
  Map<string, { email: string; createdAt: string; bannedUntil: string | null }>
> {
  const admin = getAdminClient();
  const map = new Map<string, { email: string; createdAt: string; bannedUntil: string | null }>();
  // listUsers cũng phân trang (tối đa 1000/trang) — lặp tới trang cuối.
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`Không đọc được danh sách tài khoản: ${error.message}`);
    for (const u of data.users) {
      map.set(u.id, {
        email: u.email ?? "",
        createdAt: u.created_at,
        bannedUntil: u.banned_until ?? null,
      });
    }
    if (data.users.length < 1000) break;
  }
  return map;
}

/** Chuyển một hàng game_sessions thành hàng hiển thị (export để test node). */
export function toSessionRow(s: GameSession, profiles: Map<string, Profile>): SessionRow {
  const base = {
    id: s.id,
    mode: s.mode ?? "shooter",
    status: s.status ?? "finished",
    topic: s.topic ?? null,
    score: s.score,
    level: s.level,
    wpm: s.wpm,
    accuracy: s.accuracy,
    correctCount: s.correct_count,
    missedCount: s.missed_count,
    playedAt: s.played_at,
    device: s.device ?? null,
  };
  // Khách (migration 008): không có tài khoản nên không có tên — hiện
  // "Khách" + 8 ký tự đầu của guest_id để phân biệt các khách với nhau.
  if (s.user_id === null) {
    const short = (s.guest_id ?? "").slice(0, 8);
    return {
      ...base,
      userId: null,
      isGuest: true,
      guestId: s.guest_id,
      playerName: short ? `Khách ${short}` : "Khách",
    };
  }
  const profile = profiles.get(s.user_id);
  return {
    ...base,
    userId: s.user_id,
    isGuest: false,
    guestId: s.guest_id,
    playerName: profile?.display_name?.trim() || `Người chơi ${s.user_id.slice(0, 8)}`,
  };
}

// ---------------------------------------------------------------------------
// Bảng điều khiển
// ---------------------------------------------------------------------------

/** Một điểm dữ liệu theo ngày (biểu đồ 14 ngày): value là số ván / số người mới. */
export interface DayCount {
  date: string;
  label: string;
  value: number;
}

/** Số ván chơi theo level. */
export interface LevelCount {
  level: number;
  games: number;
}

/** Một ngày tách khách / đã đăng ký (biểu đồ cột chồng 14 ngày). */
export interface DaySplit {
  date: string;
  label: string;
  guest: number;
  registered: number;
}

/** Độ chính xác trung bình một ngày (chỉ ván đã chơi xong); accuracy null =
 *  ngày không có ván nào xong — không vẽ điểm, tuyệt đối không thành 0%. */
export interface DayAccuracy {
  date: string;
  label: string;
  accuracy: number | null;
  games: number;
}

/** Số ván theo thứ trong tuần (giờ VN, Thứ 2 → Chủ nhật). */
export interface WeekdayCount {
  label: string;
  games: number;
}

/** Số phiên chơi theo chế độ (mode thô trong DB, nhãn hiển thị ở client). */
export interface ModeCount {
  mode: string;
  games: number;
}

/** Các chế độ đã biết, đúng thứ tự hiển thị khi số ván bằng nhau. */
export const KNOWN_MODES = [
  "shooter",
  "quiz",
  "matching",
  "flashcards",
  "grammar",
  "reading",
  "writing",
] as const;

export interface DashboardData {
  usersCount: number;
  gamesCount: number;
  totalCorrect: number;
  avgAccuracy: number;
  topPlayers: { userId: string; name: string; bestScore: number; games: number }[];
  /** 10 phiên chơi gần nhất (bảng điều khiển chỉ hiện 10, xem thêm ở trang Phiên chơi). */
  recent: SessionRow[];
  /** Toàn bộ phiên, mới nhất trước — tab Phiên chơi lọc phía client
   *  (chế độ/level/khách/ngày/tên) cho cả bảng lẫn biểu đồ. */
  sessions: SessionRow[];
  /** Ván chơi mỗi ngày, 14 ngày gần nhất (kết thúc hôm nay, giờ VN). */
  dailyGames: DayCount[];
  /** Người chơi mới mỗi ngày, 14 ngày gần nhất. */
  dailyUsers: DayCount[];
  /** Số ván theo level, tăng dần theo level. */
  levelCounts: LevelCount[];
  /** Số phiên theo chế độ — đủ 7 chế độ đã biết (kể cả 0), nhiều nhất trước. */
  modeCounts: ModeCount[];
  gamesToday: number;
  newUsersToday: number;
  /** Tài khoản mới trong 7 / 30 ngày gần nhất (gồm hôm nay, giờ VN). */
  newUsers7d: number;
  newUsers30d: number;
  /** Người đã đăng ký có ít nhất 1 phiên trong 7 / 30 ngày gần nhất. */
  activeUsers7d: number;
  activeUsers30d: number;
  /** Số phiên của khách (chưa đăng nhập) — đếm riêng, không trộn vào top. */
  guestGamesCount: number;
  guestGamesToday: number;
  /** Số phiên của người đã đăng ký. */
  registeredGamesCount: number;
  /** Số khách phân biệt (theo guest_id) đã từng chơi. */
  distinctGuests: number;
  /** Phiên đã xong / còn đang chơi (chưa kết thúc). */
  finishedCount: number;
  playingCount: number;
  /** Khách / đã đăng ký mỗi ngày, 14 ngày gần nhất (cột chồng). */
  dailySplit: DaySplit[];
  /** Độ chính xác trung bình mỗi ngày, 14 ngày gần nhất (đường). */
  dailyAccuracy: DayAccuracy[];
  /** Số ván theo thứ trong tuần, toàn bộ thời gian (giờ VN). */
  weekdayCounts: WeekdayCount[];
  /** Tổng lượt trả lời sai (missed_count) mọi phiên. */
  totalMissed: number;
  /** Phiên theo thiết bị (donut Mobile/Desktop); unknown = phiên cũ chưa có dữ liệu. */
  deviceStats: {
    mobile: number;
    desktop: number;
    unknown: number;
    /** Số người/khách phân biệt từng chơi bằng mỗi loại máy. */
    mobilePlayers: number;
    desktopPlayers: number;
  };
}

/** Khung 14 ngày gần nhất (giờ VN, múi giờ châu Á/Hồ Chí Minh không có DST
 * nên trừ từng ngày theo mili-giây là an toàn). */
function last14Days(): { key: string; label: string }[] {
  const keyFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const labelFmt = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
  });
  const days: { key: string; label: string }[] = [];
  const now = Date.now();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now - i * 86400000);
    days.push({ key: keyFmt.format(d), label: labelFmt.format(d) });
  }
  return days;
}

/**
 * Mốc bắt đầu của cửa sổ N ngày gần nhất gồm hôm nay (giờ VN): 00:00 của
 * ngày cách đây N-1 ngày. VN không có DST nên tính theo mili-giây an toàn.
 */
function vnWindowStartMs(days: number): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  // 00:00 giờ VN = 17:00 UTC hôm trước (UTC+7).
  const todayStartUtc = Date.UTC(get("year"), get("month") - 1, get("day")) - 7 * 3600000;
  return todayStartUtc - (days - 1) * 86400000;
}

/** Đếm các mốc thời gian ISO theo từng ngày (giờ VN). */
function countByDay(isoDates: string[]): DayCount[] {
  const frame = last14Days();
  const counts = new Map<string, number>();
  const keyFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  for (const iso of isoDates) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) continue;
    const key = keyFmt.format(d);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return frame.map((day) => ({ date: day.key, label: day.label, value: counts.get(day.key) ?? 0 }));
}

export async function getDashboardData(): Promise<DashboardData> {
  const admin = getAdminClient();
  // KHÔNG dùng head: true ở đây: truy vấn HEAD không trả nội dung nên khi lỗi,
  // Supabase trả về thông báo rỗng ("Không đọc được bảng profiles: " cụt lủn)
  // và không ai đoán được nguyên nhân. Đếm bằng GET thường thì lỗi luôn có
  // chi tiết + mã lỗi (vd: [42501] permission denied).
  const [{ count: usersCount, error: e1 }, { count: gamesCount, error: e2 }] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact" }),
    admin.from("game_sessions").select("id", { count: "exact" }),
  ]);
  if (e1) throw new Error(`Không đọc được bảng profiles: ${describePostgrestError(e1)}`);
  if (e2) throw new Error(`Không đọc được bảng game_sessions: ${describePostgrestError(e2)}`);

  // Đọc toàn bộ phiên theo trang 1000 — select thường bị PostgREST cắt ở
  // 1000 hàng và thống kê (tổng từ đúng, top, biểu đồ) sẽ sai âm thầm.
  const sessions = await fetchAllRows<GameSession>(
    "game_sessions",
    "id, user_id, guest_id, mode, status, score, level, wpm, accuracy, correct_count, missed_count, played_at, device",
    "id, user_id, guest_id, mode, status, score, level, wpm, accuracy, correct_count, missed_count, played_at",
  );

  const totalCorrect = sessions.reduce((sum, s) => sum + (s.correct_count ?? 0), 0);
  // Chỉ ván đã xong mới có độ chính xác thật; ván đang chơi dở lưu accuracy
  // mặc định 0 lúc bắt đầu, tính vào sẽ kéo trung bình xuống oan (và có thể
  // tạo điểm 0% giả cho ngày chỉ có ván dở). status null = ván cũ đã xong.
  const finishedSessions = sessions.filter((s) => (s.status ?? "finished") !== "playing");
  const avgAccuracy = finishedSessions.length
    ? Math.round(
        finishedSessions.reduce((sum, s) => sum + (s.accuracy ?? 0), 0) /
          finishedSessions.length,
      )
    : 0;

  // Top 10 người chơi theo điểm cao nhất — chỉ người đã đăng ký; khách
  // không có danh tính để xếp hạng nên không vào top (đếm riêng bên dưới).
  const byUser = new Map<string, { best: number; games: number }>();
  for (const s of sessions) {
    if (s.user_id === null) continue;
    const cur = byUser.get(s.user_id) ?? { best: 0, games: 0 };
    cur.best = Math.max(cur.best, s.score ?? 0);
    cur.games += 1;
    byUser.set(s.user_id, cur);
  }
  const profiles = await fetchProfiles();
  const topPlayers = [...byUser.entries()]
    .sort((a, b) => b[1].best - a[1].best)
    .slice(0, 10)
    .map(([userId, stats]) => ({
      userId,
      name: profiles.get(userId)?.display_name?.trim() || `Người chơi ${userId.slice(0, 8)}`,
      bestScore: stats.best,
      games: stats.games,
    }));

  // Bảng điều khiển chỉ hiện 10 phiên gần nhất; danh sách đầy đủ (phân
  // trang) nằm ở trang Phiên chơi qua nút "Xem thêm".
  const allSessionRows = [...sessions]
    .sort((a, b) => +new Date(b.played_at) - +new Date(a.played_at))
    .map((s) => toSessionRow(s, profiles));
  const recent = allSessionRows.slice(0, 10);

  // Biểu đồ: ván chơi + người mới theo ngày (14 ngày), ván theo level.
  const dailyGames = countByDay(sessions.map((s) => s.played_at));
  const dailyUsers = countByDay([...profiles.values()].map((p) => p.created_at));
  const levelMap = new Map<number, number>();
  for (const s of sessions) {
    levelMap.set(s.level, (levelMap.get(s.level) ?? 0) + 1);
  }
  const levelCounts: LevelCount[] = [...levelMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([level, games]) => ({ level, games }));

  // Phiên theo chế độ: đủ 7 chế độ đã biết (kể cả 0 để thấy chế độ chưa ai
  // chơi), chế độ lạ trong DB (nếu có) xếp cuối. Nhiều phiên nhất lên trước.
  const modeMap = new Map<string, number>();
  for (const s of sessions) {
    const mode = s.mode ?? "shooter";
    modeMap.set(mode, (modeMap.get(mode) ?? 0) + 1);
  }
  const knownOrder = new Map<string, number>(KNOWN_MODES.map((m, i) => [m, i]));
  const modeCounts: ModeCount[] = [...new Set([...KNOWN_MODES, ...modeMap.keys()])]
    .map((mode) => ({ mode, games: modeMap.get(mode) ?? 0 }))
    .sort(
      (a, b) =>
        b.games - a.games || (knownOrder.get(a.mode) ?? 99) - (knownOrder.get(b.mode) ?? 99),
    );

  // Thống kê người dùng theo cửa sổ 7 / 30 ngày (gồm hôm nay, giờ VN).
  const start7d = vnWindowStartMs(7);
  const start30d = vnWindowStartMs(30);
  const profileList = [...profiles.values()];
  const newUsers7d = profileList.filter((p) => +new Date(p.created_at) >= start7d).length;
  const newUsers30d = profileList.filter((p) => +new Date(p.created_at) >= start30d).length;
  const active7d = new Set<string>();
  const active30d = new Set<string>();
  const guestIds = new Set<string>();
  let finishedCount = 0;
  let playingCount = 0;
  for (const s of sessions) {
    if ((s.status ?? "finished") === "playing") playingCount += 1;
    else finishedCount += 1;
    if (s.user_id === null) {
      if (s.guest_id) guestIds.add(s.guest_id);
      continue;
    }
    const playedMs = +new Date(s.played_at);
    if (playedMs >= start7d) active7d.add(s.user_id);
    if (playedMs >= start30d) active30d.add(s.user_id);
  }
  const guestGamesCount = sessions.filter((s) => s.user_id === null).length;

  // Cột chồng khách / đã đăng ký + độ chính xác theo ngày (14 ngày, giờ VN).
  const frame = last14Days();
  const keyFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const splitMap = new Map<string, { guest: number; registered: number }>();
  const accMap = new Map<string, { sum: number; games: number }>();
  for (const s of sessions) {
    const d = new Date(s.played_at);
    if (Number.isNaN(d.getTime())) continue;
    const key = keyFmt.format(d);
    const split = splitMap.get(key) ?? { guest: 0, registered: 0 };
    if (s.user_id === null) split.guest += 1;
    else split.registered += 1;
    splitMap.set(key, split);
    // Độ chính xác theo ngày: bỏ ván đang chơi dở (accuracy 0 mặc định).
    if ((s.status ?? "finished") === "playing") continue;
    const acc = accMap.get(key) ?? { sum: 0, games: 0 };
    acc.sum += s.accuracy ?? 0;
    acc.games += 1;
    accMap.set(key, acc);
  }
  const dailySplit: DaySplit[] = frame.map((day) => ({
    date: day.key,
    label: day.label,
    guest: splitMap.get(day.key)?.guest ?? 0,
    registered: splitMap.get(day.key)?.registered ?? 0,
  }));
  const dailyAccuracy: DayAccuracy[] = frame.map((day) => {
    const acc = accMap.get(day.key);
    return {
      date: day.key,
      label: day.label,
      accuracy: acc && acc.games > 0 ? Math.round(acc.sum / acc.games) : null,
      games: acc?.games ?? 0,
    };
  });

  // Ván theo thứ trong tuần (giờ VN): người chơi hay chơi thứ mấy.
  const weekdayFmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "short",
  });
  const weekdayOrder = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const weekdayLabels = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "CN"];
  const weekdayMap = new Map<string, number>();
  for (const s of sessions) {
    const d = new Date(s.played_at);
    if (Number.isNaN(d.getTime())) continue;
    const wd = weekdayFmt.format(d);
    weekdayMap.set(wd, (weekdayMap.get(wd) ?? 0) + 1);
  }
  const weekdayCounts: WeekdayCount[] = weekdayOrder.map((wd, i) => ({
    label: weekdayLabels[i],
    games: weekdayMap.get(wd) ?? 0,
  }));
  const totalMissed = sessions.reduce((sum, s) => sum + (s.missed_count ?? 0), 0);

  // Thiết bị: phiên Mobile (gồm máy tính bảng) / Desktop cho donut;
  // phiên cũ chưa có device đếm riêng là unknown, không trộn vào tỉ lệ.
  const deviceStats = { mobile: 0, desktop: 0, unknown: 0, mobilePlayers: 0, desktopPlayers: 0 };
  const mobilePlayerIds = new Set<string>();
  const desktopPlayerIds = new Set<string>();
  for (const s of sessions) {
    const playerKey = s.user_id ?? (s.guest_id ? `guest:${s.guest_id}` : null);
    if (s.device?.type === "mobile") {
      deviceStats.mobile += 1;
      if (playerKey) mobilePlayerIds.add(playerKey);
    } else if (s.device?.type === "desktop") {
      deviceStats.desktop += 1;
      if (playerKey) desktopPlayerIds.add(playerKey);
    } else {
      deviceStats.unknown += 1;
    }
  }
  deviceStats.mobilePlayers = mobilePlayerIds.size;
  deviceStats.desktopPlayers = desktopPlayerIds.size;

  return {
    usersCount: usersCount ?? 0,
    gamesCount: gamesCount ?? 0,
    totalCorrect,
    avgAccuracy,
    topPlayers,
    recent,
    sessions: allSessionRows,
    dailyGames,
    dailyUsers,
    levelCounts,
    modeCounts,
    gamesToday: dailyGames[dailyGames.length - 1]?.value ?? 0,
    newUsersToday: dailyUsers[dailyUsers.length - 1]?.value ?? 0,
    newUsers7d,
    newUsers30d,
    activeUsers7d: active7d.size,
    activeUsers30d: active30d.size,
    guestGamesCount,
    guestGamesToday:
      countByDay(sessions.filter((s) => s.user_id === null).map((s) => s.played_at)).pop()?.value ??
      0,
    registeredGamesCount: sessions.length - guestGamesCount,
    distinctGuests: guestIds.size,
    finishedCount,
    playingCount,
    dailySplit,
    dailyAccuracy,
    weekdayCounts,
    totalMissed,
    deviceStats,
  };
}

// ---------------------------------------------------------------------------
// Người chơi
// ---------------------------------------------------------------------------

export async function getPlayersData(): Promise<PlayerRow[]> {
  const [profiles, authUsers, sessionsRes] = await Promise.all([
    fetchProfiles(),
    fetchAuthUsers(),
    // Phân trang 1000/trang — select thường bị cắt cụt âm thầm ở 1000 phiên.
    fetchAllRows<Pick<GameSession, "user_id" | "score" | "correct_count" | "played_at" | "device">>(
      "game_sessions",
      "user_id, score, correct_count, played_at, device",
      "user_id, score, correct_count, played_at",
    ),
  ]);

  const stats = new Map<
    string,
    {
      games: number;
      best: number;
      correct: number;
      lastPlayedAt: string | null;
      lastDevice: GameSession["device"];
    }
  >();
  for (const s of sessionsRes) {
    // Hàng khách không có tài khoản — không tính vào thống kê người chơi.
    if (s.user_id === null) continue;
    const cur = stats.get(s.user_id) ?? {
      games: 0,
      best: 0,
      correct: 0,
      lastPlayedAt: null,
      lastDevice: null,
    };
    cur.games += 1;
    cur.best = Math.max(cur.best, s.score ?? 0);
    cur.correct += s.correct_count ?? 0;
    if (
      s.played_at &&
      (cur.lastPlayedAt === null || +new Date(s.played_at) > +new Date(cur.lastPlayedAt))
    ) {
      cur.lastPlayedAt = s.played_at;
      if (s.device) cur.lastDevice = s.device;
    }
    stats.set(s.user_id, cur);
  }

  const ids = new Set([...profiles.keys(), ...authUsers.keys()]);
  const rows: PlayerRow[] = [...ids].map((id) => {
    const profile = profiles.get(id);
    const authUser = authUsers.get(id);
    const s = stats.get(id) ?? {
      games: 0,
      best: 0,
      correct: 0,
      lastPlayedAt: null,
      lastDevice: null,
    };
    const email = authUser?.email ?? "";
    return {
      id,
      email,
      displayName:
        profile?.display_name?.trim() || email.split("@")[0] || `Người chơi ${id.slice(0, 8)}`,
      createdAt: profile?.created_at ?? authUser?.createdAt ?? "",
      games: s.games,
      bestScore: s.best,
      totalCorrect: s.correct,
      lastPlayedAt: s.lastPlayedAt,
      bannedUntil: authUser?.bannedUntil ?? null,
      lastDevice: s.lastDevice ?? null,
    };
  });

  // Nhiều ván nhất lên trước.
  rows.sort((a, b) => b.games - a.games || b.bestScore - a.bestScore);
  return rows;
}

// ---------------------------------------------------------------------------
// Phiên chơi (phân trang)
// ---------------------------------------------------------------------------

export interface SessionsPageData {
  rows: SessionRow[];
  page: number;
  totalPages: number;
  total: number;
}

export async function getSessionsPage(page: number, pageSize = 20): Promise<SessionsPageData> {
  const admin = getAdminClient();
  const from = (page - 1) * pageSize;
  const columns =
    "id, user_id, guest_id, topic, mode, status, finished_at, score, level, wpm, accuracy, correct_count, missed_count, played_at";
  let {
    data,
    error,
    count,
  }: { data: unknown; error: { message: string } | null; count: number | null } = await admin
    .from("game_sessions")
    .select(`${columns}, device`, { count: "exact" })
    .order("played_at", { ascending: false })
    .range(from, from + pageSize - 1);
  if (error) {
    // Cột device chưa có (migration 012 chưa chạy): đọc lại không kèm.
    ({ data, error, count } = await admin
      .from("game_sessions")
      .select(columns, { count: "exact" })
      .order("played_at", { ascending: false })
      .range(from, from + pageSize - 1));
  }
  if (error) throw new Error(`Không đọc được bảng game_sessions: ${describePostgrestError(error)}`);
  const profiles = await fetchProfiles();
  const rows = ((data ?? []) as GameSession[]).map((s) => toSessionRow(s, profiles));
  const total = count ?? 0;
  return {
    rows,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    total,
  };
}
