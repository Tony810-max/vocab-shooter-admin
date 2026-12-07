// Quản lý từ vựng: tìm kiếm/lọc/phân trang + thêm/sửa/xoá từng từ +
// tải xuống toàn bộ (JSON) + tải lên file JSON.
// Dữ liệu sống trong bảng public.vocabulary (migration 003, repo game chính).
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ToastProvider";
import VocabFormModal from "@/components/VocabFormModal";
import { TOPIC_LABELS_VI, VOCAB_LEVELS, VOCAB_TOPICS, type VocabRow } from "@/lib/vocab-admin";
import { formatDate } from "@/lib/format";

interface ListResponse {
  ok: boolean;
  rows?: VocabRow[];
  total?: number;
  page?: number;
  totalPages?: number;
  error?: string;
}

export default function VocabManager() {
  const toast = useToast();
  const [rows, setRows] = useState<VocabRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [q, setQ] = useState("");
  const [level, setLevel] = useState("");
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [modal, setModal] = useState<{ open: boolean; row: VocabRow | null }>({
    open: false,
    row: null,
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const fetchList = useCallback(
    async (opts: { q: string; level: string; topic: string; page: number }) => {
      setLoading(true);
      setLoadError("");
      try {
        const params = new URLSearchParams({
          page: String(opts.page),
          ...(opts.q ? { q: opts.q } : {}),
          ...(opts.level ? { level: opts.level } : {}),
          ...(opts.topic ? { topic: opts.topic } : {}),
        });
        const res = await fetch(`/api/vocab?${params.toString()}`);
        const data = (await res.json()) as ListResponse;
        if (!data.ok) {
          setLoadError(data.error ?? "Không tải được danh sách từ vựng.");
          setRows([]);
          return;
        }
        setRows(data.rows ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
      } catch {
        setLoadError("Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.");
        setRows([]);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Tìm kiếm gõ xong 300ms mới gọi API (tránh gọi liên tục từng ký tự).
  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchList({ q, level, topic, page });
    }, 300);
    return () => clearTimeout(timer);
  }, [q, level, topic, page, fetchList]);

  function refresh() {
    void fetchList({ q, level, topic, page });
  }

  async function handleDelete(row: VocabRow) {
    if (confirmDeleteId !== row.id) {
      setConfirmDeleteId(row.id);
      return;
    }
    setConfirmDeleteId(null);
    setBusyAction(true);
    try {
      const res = await fetch(`/api/vocab/${row.id}`, { method: "DELETE" });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        toast("error", data.error ?? "Không xoá được từ.");
        return;
      }
      toast("success", `Đã xoá từ "${row.word}".`);
      refresh();
    } catch {
      toast("error", "Không kết nối được tới máy chủ.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleExport() {
    setBusyAction(true);
    try {
      const res = await fetch("/api/vocab/export");
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        toast("error", data?.error ?? "Không xuất được file JSON.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const name = res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1];
      a.download = name ?? "vocab-shooter-tu-vung.json";
      a.click();
      URL.revokeObjectURL(url);
      toast("success", `Đã tải xuống ${total} từ vựng (file JSON).`);
    } catch {
      toast("error", "Không kết nối được tới máy chủ.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleImportFile(file: File) {
    setBusyAction(true);
    try {
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        toast("error", "File không phải JSON hợp lệ.");
        return;
      }
      const res = await fetch("/api/vocab/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const data = (await res.json()) as {
        ok: boolean;
        added?: number;
        updated?: number;
        skipped?: number;
        errors?: string[];
        error?: string;
      };
      if (!data.ok) {
        toast("error", data.error ?? "Không nhập được file JSON.");
        return;
      }
      toast(
        "success",
        `Đã nhập xong: ${data.added ?? 0} từ mới, ${data.updated ?? 0} từ cập nhật, ${data.skipped ?? 0} từ bỏ qua.`,
      );
      if (data.errors && data.errors.length > 0) {
        toast("error", data.errors[0]);
      }
      refresh();
    } catch {
      toast("error", "Không đọc được file. Hãy chọn file JSON.");
    } finally {
      setBusyAction(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Tìm theo từ hoặc nghĩa… (vd: apple, quả táo)"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          aria-label="Tìm từ vựng"
        />
        <select
          className="filter-select"
          value={level}
          onChange={(e) => {
            setLevel(e.target.value);
            setPage(1);
          }}
          aria-label="Lọc theo trình độ"
        >
          <option value="">Mọi trình độ</option>
          {VOCAB_LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <select
          className="filter-select"
          value={topic}
          onChange={(e) => {
            setTopic(e.target.value);
            setPage(1);
          }}
          aria-label="Lọc theo chủ đề"
        >
          <option value="">Mọi chủ đề</option>
          {VOCAB_TOPICS.map((t) => (
            <option key={t} value={t}>
              {TOPIC_LABELS_VI[t]}
            </option>
          ))}
        </select>
        <span className="toolbar-count">{total} từ</span>
      </div>

      <div className="toolbar">
        <button type="button" className="btn" onClick={() => setModal({ open: true, row: null })}>
          ＋ Thêm từ
        </button>
        <button
          type="button"
          className="btn btn-refresh"
          onClick={handleExport}
          disabled={busyAction}
        >
          ⬇ Tải xuống JSON
        </button>
        <button
          type="button"
          className="btn btn-refresh"
          onClick={() => fileRef.current?.click()}
          disabled={busyAction}
        >
          ⬆ Tải lên JSON
        </button>
        <button
          type="button"
          className="btn btn-refresh"
          onClick={() => {
            refresh();
            toast("success", "Đã cập nhật dữ liệu mới nhất.");
          }}
          disabled={loading || busyAction}
        >
          ↻ Làm mới
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleImportFile(file);
          }}
        />
      </div>

      {loading ? (
        <p className="empty-note">Đang tải danh sách từ vựng…</p>
      ) : loadError ? (
        <p className="admin-error" role="alert">
          {loadError}
        </p>
      ) : rows.length === 0 && total === 0 ? (
        <p className="empty-note">
          Bảng từ vựng đang trống. Hãy bấm <b>Tải lên JSON</b> và chọn file từ vựng (vd: file
          vocab-full.json gồm 1414 từ) để nhập toàn bộ vào bảng. Từ đã có trong bảng sẽ được cập
          nhật thay vì tạo trùng.
        </p>
      ) : rows.length === 0 ? (
        <p className="empty-note">Không tìm thấy từ nào khớp với bộ lọc hiện tại.</p>
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Từ</th>
                  <th>Nghĩa tiếng Việt</th>
                  <th>Ví dụ</th>
                  <th>Level</th>
                  <th>Chủ đề</th>
                  <th>Cập nhật</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.word}</strong>
                      {row.phonetic ? <div className="cell-sub">{row.phonetic}</div> : null}
                      {row.pos ? <div className="cell-sub">{row.pos}</div> : null}
                    </td>
                    <td>{row.meaning}</td>
                    <td>
                      <i>{row.example || "—"}</i>
                    </td>
                    <td>{row.level}</td>
                    <td>{TOPIC_LABELS_VI[row.topic]}</td>
                    <td>{formatDate(row.updated_at)}</td>
                    <td>
                      <span className="row-actions">
                        <button
                          type="button"
                          className="btn btn-small-action"
                          onClick={() => setModal({ open: true, row })}
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          className={
                            confirmDeleteId === row.id
                              ? "btn btn-small-action btn-danger-confirm"
                              : "btn btn-small-action btn-danger"
                          }
                          disabled={busyAction}
                          onClick={() => void handleDelete(row)}
                        >
                          {confirmDeleteId === row.id ? "Chắc chắn xoá?" : "Xoá"}
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav className="pagination" aria-label="Phân trang từ vựng">
            <button
              type="button"
              className="page-link"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Trước
            </button>
            <span>
              Trang {page} / {totalPages}
            </span>
            <button
              type="button"
              className="page-link"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Sau →
            </button>
          </nav>
        </>
      )}

      {modal.open ? (
        <VocabFormModal
          initial={modal.row}
          onClose={() => setModal({ open: false, row: null })}
          onSaved={(message) => {
            setModal({ open: false, row: null });
            toast("success", message);
            refresh();
          }}
        />
      ) : null}
    </>
  );
}
