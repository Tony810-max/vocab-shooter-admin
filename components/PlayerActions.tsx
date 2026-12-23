"use client";

// Hành động quản trị một người chơi + popup xác nhận kỹ lưỡng.
// Hành động phá huỷ (ban, xoá điểm, xoá tài khoản) luôn hỏi lại,
// nêu rõ tên + email + hậu quả; xoá phải gõ đúng email mới bật nút.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ToastProvider";
import type { PlayerRow } from "@/lib/types";

type ActionKind =
  "ban" | "unban" | "rename" | "hide-name" | "reset-password" | "wipe-scores" | "delete";

const BAN_OPTIONS = [
  { value: "24h", label: "24 giờ" },
  { value: "7d", label: "7 ngày" },
  { value: "30d", label: "30 ngày" },
  { value: "permanent", label: "Vĩnh viễn" },
];

// Chỉ một menu "Quản trị" được mở tại một thời điểm trên toàn trang:
// mở menu của hàng này thì phát sự kiện để mọi hàng khác tự đóng.
const MENU_OPEN_EVENT = "player-actions-menu-open";
const MENU_WIDTH = 240;
const MENU_HEIGHT = 320; // ước lượng để lật menu lên trên khi gần đáy màn hình

export default function PlayerActions({ player }: { player: PlayerRow }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<ActionKind | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLSpanElement>(null);
  const [duration, setDuration] = useState("7d");
  const [reason, setReason] = useState("");
  const [newName, setNewName] = useState(player.displayName);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const banned = player.bannedUntil !== null && +new Date(player.bannedUntil) > Date.now();
  const needsEmailConfirm = kind === "delete" || kind === "wipe-scores";
  const ready =
    !busy &&
    (!needsEmailConfirm || confirmEmail.trim().toLowerCase() === player.email.toLowerCase()) &&
    (kind !== "rename" || newName.trim().length >= 1);

  function closeMenu(returnFocus = false) {
    setMenuOpen(false);
    setMenuPos(null);
    if (returnFocus) buttonRef.current?.focus();
  }

  function toggleMenu() {
    if (menuOpen) {
      closeMenu();
      return;
    }
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      const flipUp = rect.bottom + MENU_HEIGHT > window.innerHeight && rect.top > MENU_HEIGHT;
      setMenuPos({
        top: flipUp ? rect.top - MENU_HEIGHT - 6 : rect.bottom + 6,
        left: Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8)),
      });
    }
    // Báo cho các hàng khác đóng menu của chúng trước khi mở menu này.
    window.dispatchEvent(new CustomEvent(MENU_OPEN_EVENT, { detail: player.id }));
    setMenuOpen(true);
  }

  // Đóng khi menu hàng khác mở, bấm ra ngoài, nhấn Escape, cuộn trang
  // hoặc đổi kích thước cửa sổ (menu dùng position: fixed nên không
  // tự bám theo nút khi cuộn).
  useEffect(() => {
    if (!menuOpen) return;
    const onOtherOpen = (e: Event) => {
      if ((e as CustomEvent).detail !== player.id) closeMenu();
    };
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!buttonRef.current?.contains(t) && !menuRef.current?.contains(t)) closeMenu();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu(true);
    };
    const onScrollOrResize = () => closeMenu();
    window.addEventListener(MENU_OPEN_EVENT, onOtherOpen);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener(MENU_OPEN_EVENT, onOtherOpen);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [menuOpen, player.id]);

  function open(k: ActionKind) {
    setMenuOpen(false);
    setKind(k);
    setError("");
    setConfirmEmail("");
    setReason("");
    setNewName(player.displayName);
  }

  async function run() {
    if (!kind || !ready) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/players/${player.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: kind,
          duration,
          reason,
          displayName: newName,
          hide: true,
          confirmEmail,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Thao tác thất bại.");
        return;
      }
      toast("success", data.message ?? "Đã xong.");
      setKind(null);
      await queryClient.invalidateQueries();
    } catch {
      setError("Không gọi được máy chủ. Chưa có gì thay đổi.");
    } finally {
      setBusy(false);
    }
  }

  const titles: Record<ActionKind, string> = {
    ban: "🚫 Ban người chơi này?",
    unban: "Gỡ ban người chơi này?",
    rename: "Đổi tên hiển thị",
    "hide-name": "Ẩn tên trên bảng xếp hạng?",
    "reset-password": "Gửi email đặt lại mật khẩu?",
    "wipe-scores": "⚠️ Xoá toàn bộ điểm và lịch sử?",
    delete: "⚠️ Xoá sạch tài khoản này?",
  };

  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      <button
        ref={buttonRef}
        type="button"
        className="btn btn-small-action btn-dark"
        onClick={toggleMenu}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-controls={`player-menu-${player.id}`}
      >
        Quản trị <span className="menu-caret" aria-hidden="true">▾</span>
      </button>
      {menuOpen &&
        menuPos &&
        createPortal(
          <span
            ref={menuRef}
            id={`player-menu-${player.id}`}
            role="menu"
            style={{
              position: "fixed",
              top: menuPos.top,
              left: menuPos.left,
              zIndex: 60,
              background: "#fff",
              border: "1px solid #cbd5e1",
              borderRadius: 12,
              boxShadow: "0 16px 40px rgba(0,0,0,.25)",
              padding: 6,
              display: "flex",
              flexDirection: "column",
              minWidth: 240,
            }}
          >
            {(
              [
                ["rename", "✏️ Đổi tên hiển thị"],
                ["hide-name", "🙈 Ẩn tên khỏi bảng xếp hạng"],
                ["reset-password", "✉️ Gửi email đặt lại mật khẩu"],
                banned ? ["unban", "✅ Gỡ ban"] : ["ban", "🚫 Ban tài khoản…"],
                ["wipe-scores", "🧹 Xoá điểm & lịch sử…"],
                ["delete", "🗑️ Xoá sạch tài khoản…"],
              ] as [ActionKind, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="menuitem"
                onClick={() => open(k)}
                style={{
                  textAlign: "left",
                  padding: "10px 12px",
                  border: "none",
                  background: "transparent",
                  borderRadius: 8,
                  cursor: "pointer",
                  fontSize: "0.95rem",
                  color: k === "delete" || k === "wipe-scores" ? "#b91c1c" : "#0b2239",
                  fontWeight: k === "delete" ? 700 : 400,
                }}
              >
                {label}
              </button>
            ))}
          </span>,
          document.body,
        )}

      {kind && (
        <div className="modal-overlay" role="presentation" onClick={() => !busy && setKind(null)}>
          <div
            className="modal-card"
            role="alertdialog"
            aria-modal="true"
            aria-label={titles[kind]}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>{titles[kind]}</h2>
            <p>
              Người chơi: <strong>{player.displayName}</strong> ({player.email}) · {player.games}{" "}
              ván · điểm cao nhất {player.bestScore}
            </p>

            {kind === "ban" && (
              <>
                <p>
                  Người này sẽ <strong>không đăng nhập được</strong> trong thời hạn ban (chặn ở tầng
                  tài khoản). Dữ liệu và điểm vẫn giữ nguyên, gỡ ban lúc nào cũng được.
                </p>
                <label className="modal-field">
                  Thời hạn ban
                  <select value={duration} onChange={(e) => setDuration(e.target.value)}>
                    {BAN_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="modal-field">
                  Lý do (ghi chú nội bộ, không gửi cho người chơi)
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Ví dụ: gian lận điểm, spam…"
                  />
                </label>
              </>
            )}
            {kind === "unban" && (
              <p>Người này sẽ đăng nhập và chơi lại bình thường ngay lập tức.</p>
            )}
            {kind === "rename" && (
              <label className="modal-field">
                Tên hiển thị mới
                <input
                  type="text"
                  value={newName}
                  maxLength={40}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </label>
            )}
            {kind === "hide-name" && (
              <p>
                Tên của người này sẽ bị ẩn khỏi bảng xếp hạng công khai. Tài khoản vẫn chơi bình
                thường.
              </p>
            )}
            {kind === "reset-password" && (
              <p>
                Hệ thống gửi email đặt lại mật khẩu tới <strong>{player.email}</strong>. Mật khẩu cũ
                vẫn dùng được cho tới khi họ đặt mật khẩu mới.
              </p>
            )}
            {kind === "wipe-scores" && (
              <>
                <p>
                  Xoá{" "}
                  <strong>
                    toàn bộ {player.games} ván chơi, điểm số, vị trí xếp hạng và chuỗi ngày
                  </strong>{" "}
                  của người này. Tài khoản đăng nhập vẫn còn. <strong>Không khôi phục được.</strong>
                </p>
                <label className="modal-field">
                  Gõ đúng email {player.email} để xác nhận
                  <input
                    type="text"
                    value={confirmEmail}
                    onChange={(e) => setConfirmEmail(e.target.value)}
                    autoComplete="off"
                    placeholder={player.email}
                  />
                </label>
              </>
            )}
            {kind === "delete" && (
              <>
                <p>
                  Xoá <strong>sạch banh</strong>: hồ sơ, {player.games} ván chơi, điểm số, bảng xếp
                  hạng, chuỗi ngày và cả tài khoản đăng nhập.{" "}
                  <strong>Không khôi phục được bằng bất kỳ cách nào.</strong> Nếu chỉ muốn chặn tạm
                  thời, hãy dùng Ban thay vì Xoá.
                </p>
                <label className="modal-field">
                  Gõ đúng email {player.email} để xác nhận
                  <input
                    type="text"
                    value={confirmEmail}
                    onChange={(e) => setConfirmEmail(e.target.value)}
                    autoComplete="off"
                    placeholder={player.email}
                  />
                </label>
              </>
            )}

            {error && (
              <p role="alert" style={{ color: "#b91c1c", fontWeight: 600 }}>
                {error}
              </p>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-dark"
                onClick={() => setKind(null)}
                disabled={busy}
              >
                Huỷ, không làm gì cả
              </button>
              <button
                type="button"
                className={`btn ${kind === "delete" || kind === "wipe-scores" || kind === "ban" ? "btn-danger-confirm" : ""}`}
                onClick={() => void run()}
                disabled={!ready}
                style={!ready ? { opacity: 0.45, cursor: "not-allowed" } : undefined}
              >
                {busy ? "Đang xử lý…" : "Xác nhận"}
              </button>
            </div>
          </div>
        </div>
      )}
    </span>
  );
}
