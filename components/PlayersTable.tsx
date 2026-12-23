// Bảng người chơi + ô tìm kiếm (lọc ở phía client theo tên / email).
"use client";

import { useMemo, useState } from "react";
import { useToast } from "@/components/ToastProvider";
import { formatDate, formatDateTime } from "@/lib/format";
import PlayerActions from "@/components/PlayerActions";
import DeviceCell from "@/components/DeviceCell";
import type { PlayerRow } from "@/lib/types";

export default function PlayersTable({ players }: { players: PlayerRow[] }) {
  const [query, setQuery] = useState("");
  // Sắp xếp theo lần cuối chơi: null = giữ thứ tự mặc định (nhiều ván nhất).
  const [lastPlayedSort, setLastPlayedSort] = useState<"desc" | "asc" | null>(null);
  const toast = useToast();

  async function copyEmail(player: PlayerRow) {
    try {
      await navigator.clipboard.writeText(player.email);
      toast("success", `Đã sao chép email của ${player.displayName}.`);
    } catch {
      toast("error", "Không sao chép được email.");
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = !q
      ? players
      : players.filter(
          (p) => p.displayName.toLowerCase().includes(q) || p.email.toLowerCase().includes(q),
        );
    if (!lastPlayedSort) return base;
    // Chưa chơi (null) luôn xếp cuối, bất kể chiều sắp xếp.
    return [...base].sort((a, b) => {
      if (a.lastPlayedAt === null && b.lastPlayedAt === null) return 0;
      if (a.lastPlayedAt === null) return 1;
      if (b.lastPlayedAt === null) return -1;
      const diff = +new Date(a.lastPlayedAt) - +new Date(b.lastPlayedAt);
      return lastPlayedSort === "desc" ? -diff : diff;
    });
  }, [players, query, lastPlayedSort]);

  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Tìm theo tên hoặc email…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Tìm người chơi"
        />
        <span className="toolbar-count">
          {filtered.length} / {players.length} người chơi
        </span>
      </div>

      {filtered.length === 0 ? (
        <p className="empty-note">Không tìm thấy người chơi nào khớp với “{query}”.</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Người chơi</th>
                <th>Email</th>
                <th>Số ván</th>
                <th>Điểm cao nhất</th>
                <th>Tổng từ đúng</th>
                <th>
                  <button
                    type="button"
                    className="th-sort"
                    onClick={() => setLastPlayedSort((cur) => (cur === "desc" ? "asc" : "desc"))}
                    title="Sắp xếp theo lần cuối chơi"
                  >
                    Lần cuối chơi
                    <span className="sort-arrow" aria-hidden="true">{lastPlayedSort === "desc" ? "↓" : lastPlayedSort === "asc" ? "↑" : "↕"}</span>
                  </button>
                </th>
                <th>Thiết bị gần nhất</th>
                <th>Tham gia</th>
                <th>Trạng thái</th>
                <th>Quản trị</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.displayName}</strong>
                  </td>
                  <td>
                    <span className="cell-with-action">
                      {p.email}
                      <button
                        type="button"
                        className="copy-btn"
                        title={`Sao chép email của ${p.displayName}`}
                        aria-label={`Sao chép email của ${p.displayName}`}
                        onClick={() => void copyEmail(p)}
                      >
                        📋
                      </button>
                    </span>
                  </td>
                  <td>{p.games}</td>
                  <td>{p.bestScore}</td>
                  <td>{p.totalCorrect}</td>
                  <td>{p.lastPlayedAt ? formatDateTime(p.lastPlayedAt) : "Chưa chơi"}</td>
                  <td>
                    <DeviceCell device={p.lastDevice} context={p.displayName} />
                  </td>
                  <td>{formatDate(p.createdAt)}</td>
                  <td>
                    {p.bannedUntil && +new Date(p.bannedUntil) > Date.now() ? (
                      <span style={{ color: "#b91c1c", fontWeight: 700 }}>
                        🚫 Đang bị ban
                        {+new Date(p.bannedUntil) > Date.now() + 365 * 24 * 3600 * 1000
                          ? " (vĩnh viễn)"
                          : ` tới ${formatDateTime(p.bannedUntil)}`}
                      </span>
                    ) : (
                      "Bình thường"
                    )}
                  </td>
                  <td>
                    <PlayerActions player={p} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
