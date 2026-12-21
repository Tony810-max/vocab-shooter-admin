// Quản lý từ vựng: tìm kiếm/lọc/phân trang + thêm/sửa/xoá từng từ +
// tải xuống toàn bộ (JSON) + tải lên file JSON.
// Dữ liệu sống trong bảng public.vocabulary (migration 003, repo game chính).
"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ToastProvider";
import VocabFormModal from "@/components/VocabFormModal";
import { invalidateAdminQueries, useAdminVocabQuery, vocabQueryKeyBase } from "@/lib/admin-queries";
import { TOPIC_LABELS_VI, VOCAB_LEVELS, VOCAB_TOPICS, type VocabRow } from "@/lib/vocab-admin";
import { decodeFileBytes, IMPORT_CHUNK_SIZE, parseVocabFileText } from "@/lib/vocab-import-parse";
import { formatDate } from "@/lib/format";

/** Giữ lại giá trị trước đó cho tới khi ngừng gõ 300ms — tránh gọi API
 * từng ký tự như khi đưa thẳng ô tìm kiếm vào query key. */
function useDebouncedValue(value: string, delayMs: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export default function VocabManager() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [level, setLevel] = useState("");
  const [topic, setTopic] = useState("");
  const [modal, setModal] = useState<{ open: boolean; row: VocabRow | null }>({
    open: false,
    row: null,
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importLabel, setImportLabel] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // Tìm kiếm gõ xong 300ms mới đổi query key (tránh gọi API từng ký tự).
  // Đổi trang / đổi lọc thì query key đổi ngay, không chờ debounce.
  const debouncedQ = useDebouncedValue(q, 300);
  const listQuery = useAdminVocabQuery({ q: debouncedQ, level, topic, page });
  const rows = listQuery.data?.rows ?? [];
  const total = listQuery.data?.total ?? 0;
  const totalPages = listQuery.data?.totalPages ?? 1;
  // isLoading chỉ đúng khi chưa có dữ liệu nào: vào lại trang đã xem thì
  // cache trả ngay nên không chớp "Đang tải..."; đổi bộ lọc/trang thì
  // keepPreviousData giữ bảng cũ trong lúc tải nền. isFetching cho biết
  // đang tải nền để hiện dấu hiệu rõ ràng — không có nó, đổi bộ lọc trông
  // như màn hình bị đứng vì bảng cũ đứng yên không phản hồi gì.
  const loading = listQuery.isLoading;
  const fetching = listQuery.isFetching && !loading;
  const hasFilter = debouncedQ !== "" || level !== "" || topic !== "";
  const loadError = listQuery.isError
    ? listQuery.error instanceof Error
      ? listQuery.error.message
      : "Không tải được danh sách từ vựng."
    : "";

  /** Sau thêm/sửa/xoá/nhập: đánh dấu danh sách từ vựng là cũ để tải lại. */
  function refresh() {
    invalidateAdminQueries(queryClient, vocabQueryKeyBase);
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
      // Xoá hàng cuối cùng của trang > 1: lùi một trang, tránh trang trống.
      if (rows.length === 1 && page > 1) setPage(page - 1);
      refresh();
    } catch {
      toast("error", "Không kết nối được tới máy chủ.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleExport() {
    // Xuất toàn bộ chỉ chạy khi bấm nút (server đọc theo trang 1000 hàng),
    // không tải sẵn lúc mở trang. Nút đổi nhãn + khoá trong lúc xuất.
    setExporting(true);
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
      const exported = res.headers.get("X-Total-Count");
      toast(
        "success",
        exported
          ? `Đã tải xuống toàn bộ ${exported} từ vựng (file JSON).`
          : "Đã tải xuống toàn bộ từ vựng (file JSON).",
      );
    } catch {
      toast("error", "Không kết nối được tới máy chủ.");
    } finally {
      setExporting(false);
    }
  }

  async function handleImportFile(file: File) {
    // Không kiểm tra đuôi file/MIME: Windows hay báo .json là text/plain
    // hoặc rỗng. Chỉ xét nội dung — đọc được và đúng định dạng là nhận.
    setBusyAction(true);
    try {
      let text: string;
      try {
        text = decodeFileBytes(await file.arrayBuffer());
      } catch {
        toast("error", `Không đọc được nội dung file "${file.name}". Hãy thử chọn lại file.`);
        return;
      }
      const parsedFile = parseVocabFileText(text);
      if (!parsedFile.ok) {
        toast("error", parsedFile.error);
        return;
      }
      if (parsedFile.note) toast("info", parsedFile.note);

      // Gửi theo đợt 1000 từ: file lớn (50.000 từ / 30 MB) gửi một lần
      // vượt giới hạn dung lượng body của máy chủ (~4,5 MB), máy chủ trả
      // trang lỗi HTML và client không đọc được kết quả (trước đây hiện
      // thông báo sai là "hãy chọn file JSON" dù file hoàn toàn hợp lệ).
      const words = parsedFile.words;
      const chunks: unknown[][] = [];
      for (let i = 0; i < words.length; i += IMPORT_CHUNK_SIZE) {
        chunks.push(words.slice(i, i + IMPORT_CHUNK_SIZE));
      }
      toast(
        "info",
        `Tìm thấy ${words.length.toLocaleString("vi-VN")} từ trong file — sẽ nhập theo ${chunks.length} đợt.`,
      );
      let added = 0;
      let updated = 0;
      let skipped = 0;
      let doneRows = 0;
      const firstErrors: string[] = [];
      const failedBatches: string[] = [];
      for (let c = 0; c < chunks.length; c++) {
        setImportLabel(
          chunks.length > 1
            ? `Đang nhập… đợt ${c + 1}/${chunks.length} (${doneRows.toLocaleString("vi-VN")}/${words.length.toLocaleString("vi-VN")} từ)`
            : "Đang nhập…",
        );
        let res: Response;
        try {
          res = await fetch("/api/vocab/import", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(chunks[c]),
          });
        } catch {
          // Một đợt lỗi không huỷ các đợt còn lại: ghi nhận rồi chạy tiếp,
          // tổng kết cuối cùng nêu rõ đợt nào hỏng để nhập lại bổ sung.
          failedBatches.push(`đợt ${c + 1} (mất kết nối)`);
          continue;
        }
        // Đọc text rồi tự parse: phản hồi lỗi của hạ tầng (413/500/504)
        // là HTML, gọi res.json() sẽ ném lỗi và che mất nguyên nhân thật.
        const raw = await res.text().catch(() => "");
        type ImportResponse = {
          ok: boolean;
          added?: number;
          updated?: number;
          skipped?: number;
          errors?: string[];
          error?: string;
        };
        let data: ImportResponse | null = null;
        try {
          data = JSON.parse(raw) as ImportResponse;
        } catch {
          data = null;
        }
        if (!data || !data.ok) {
          const reason =
            data?.error ??
            (res.status === 401
              ? "phiên đăng nhập đã hết hạn"
              : res.status === 403
                ? "tài khoản không có quyền quản trị"
                : res.status === 413
                  ? "máy chủ từ chối vì dữ liệu quá lớn"
                  : res.status >= 500
                    ? `máy chủ gặp lỗi (mã ${res.status})`
                    : `máy chủ từ chối yêu cầu (mã ${res.status})`);
          failedBatches.push(`đợt ${c + 1} (${reason})`);
          // Lỗi quyền đăng nhập thì mọi đợt sau cũng hỏng: dừng sớm.
          if (res.status === 401 || res.status === 403) break;
          continue;
        }
        added += data.added ?? 0;
        updated += data.updated ?? 0;
        skipped += data.skipped ?? 0;
        doneRows += chunks[c].length;
        for (const e of data.errors ?? []) {
          if (firstErrors.length < 3) firstErrors.push(e);
        }
      }
      if (failedBatches.length === 0) {
        toast(
          "success",
          `Đã nhập xong ${words.length.toLocaleString("vi-VN")} từ: ${added.toLocaleString("vi-VN")} từ mới, ${updated.toLocaleString("vi-VN")} từ cập nhật, ${skipped.toLocaleString("vi-VN")} từ bỏ qua.`,
        );
      } else {
        toast(
          "error",
          `Nhập chưa trọn: ${added.toLocaleString("vi-VN")} từ mới, ${updated.toLocaleString("vi-VN")} cập nhật, ${skipped.toLocaleString("vi-VN")} bỏ qua. Hỏng ở ${failedBatches.join(", ")}. Hãy nhập lại cùng file để bổ sung phần thiếu (từ đã có sẽ cập nhật, không tạo trùng).`,
        );
      }
      if (firstErrors.length > 0) {
        toast("error", firstErrors[0]);
      }
      refresh();
    } finally {
      setBusyAction(false);
      setImportLabel("");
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
        <span className="toolbar-count" aria-live="polite">
          {total} từ{fetching ? <span className="fetching-note"> · Đang tải…</span> : null}
        </span>
      </div>

      <div className="toolbar">
        <button type="button" className="btn" onClick={() => setModal({ open: true, row: null })}>
          ＋ Thêm từ
        </button>
        <button
          type="button"
          className="btn btn-refresh"
          onClick={handleExport}
          disabled={busyAction || exporting}
        >
          {exporting ? "Đang xuất file…" : "⬇ Tải xuống JSON"}
        </button>
        <button
          type="button"
          className="btn btn-refresh"
          onClick={() => fileRef.current?.click()}
          disabled={busyAction}
        >
          {importLabel ? `⬆ ${importLabel}` : "⬆ Tải lên JSON"}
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
          accept=".json,.JSON,.jsonl,.txt,application/json,text/plain"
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
        <div className="admin-error" role="alert">
          <p>{loadError}</p>
          <button
            type="button"
            className="btn btn-refresh"
            onClick={() => void listQuery.refetch()}
            disabled={listQuery.isFetching}
          >
            ↻ Thử lại
          </button>
        </div>
      ) : rows.length === 0 && hasFilter ? (
        <p className="empty-note">
          Không tìm thấy từ nào khớp với bộ lọc hiện tại.{" "}
          <button
            type="button"
            className="btn btn-small-action"
            onClick={() => {
              setQ("");
              setLevel("");
              setTopic("");
              setPage(1);
            }}
          >
            Xoá bộ lọc
          </button>
        </p>
      ) : rows.length === 0 ? (
        <p className="empty-note">
          Bảng từ vựng đang trống. Hãy bấm <b>Tải lên JSON</b> và chọn file từ vựng (vd: file
          vocab-full.json gồm 1414 từ) để nhập toàn bộ vào bảng. Từ đã có trong bảng sẽ được cập
          nhật thay vì tạo trùng.
        </p>
      ) : (
        <>
          <div className={fetching ? "table-wrap is-fetching" : "table-wrap"} aria-busy={fetching}>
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
              disabled={page <= 1 || fetching}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Trước
            </button>
            <span>
              Trang {page} / {totalPages}
              {fetching ? " · Đang tải…" : ""}
            </span>
            <button
              type="button"
              className="page-link"
              disabled={page >= totalPages || fetching}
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
