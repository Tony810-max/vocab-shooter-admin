// Bảng người chơi + ô tìm kiếm (lọc ở phía client theo tên / email).
"use client";

import { useMemo, useState } from "react";
import { useToast } from "@/components/ToastProvider";
import { formatDate } from "@/lib/format";
import type { PlayerRow } from "@/lib/types";

export default function PlayersTable({ players }: { players: PlayerRow[] }) {
  const [query, setQuery] = useState("");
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
    if (!q) return players;
    return players.filter(
      (p) => p.displayName.toLowerCase().includes(q) || p.email.toLowerCase().includes(q),
    );
  }, [players, query]);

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
                <th>Tham gia</th>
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
                  <td>{formatDate(p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
