// Form thêm / sửa một từ vựng (hiện trong modal). Gửi lên API rồi báo cho
// trang cha qua onSaved để toast + tải lại danh sách.
"use client";

import { useState } from "react";
import { TOPIC_LABELS_VI, VOCAB_LEVELS, VOCAB_TOPICS, type VocabRow } from "@/lib/vocab-admin";

export default function VocabFormModal({
  initial,
  onClose,
  onSaved,
}: {
  initial: VocabRow | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [word, setWord] = useState(initial?.word ?? "");
  const [meaning, setMeaning] = useState(initial?.meaning ?? "");
  const [example, setExample] = useState(initial?.example ?? "");
  const [level, setLevel] = useState<string>(initial?.level ?? "A1");
  const [topic, setTopic] = useState<string>(initial?.topic ?? "daily");
  const [phonetic, setPhonetic] = useState(initial?.phonetic ?? "");
  const [pos, setPos] = useState(initial?.pos ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const payload = {
        word: word.trim(),
        meaning: meaning.trim(),
        example: example.trim(),
        level,
        topic,
        phonetic: phonetic.trim() || null,
        pos: pos.trim() || null,
      };
      const res = await fetch(initial ? `/api/vocab/${initial.id}` : "/api/vocab", {
        method: initial ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        setError(data.error ?? "Không lưu được từ.");
        return;
      }
      onSaved(initial ? `Đã sửa từ "${payload.word}".` : `Đã thêm từ "${payload.word}".`);
    } catch {
      setError("Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={initial ? "Sửa từ vựng" : "Thêm từ vựng"}
    >
      <div className="modal-card">
        <h2>{initial ? "Sửa từ vựng" : "Thêm từ vựng"}</h2>
        <form onSubmit={handleSubmit}>
          <label className="modal-field">
            Từ vựng *
            <input
              type="text"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              placeholder="vd: apple"
              maxLength={80}
              required
              autoFocus
            />
          </label>
          <label className="modal-field">
            Nghĩa tiếng Việt *
            <input
              type="text"
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
              placeholder="vd: quả táo"
              maxLength={500}
              required
            />
          </label>
          <label className="modal-field">
            Ví dụ (câu tiếng Anh)
            <input
              type="text"
              value={example}
              onChange={(e) => setExample(e.target.value)}
              placeholder="vd: I eat an apple every day."
              maxLength={500}
            />
          </label>
          <div className="modal-row">
            <label className="modal-field">
              Trình độ *
              <select value={level} onChange={(e) => setLevel(e.target.value)}>
                {VOCAB_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="modal-field">
              Chủ đề *
              <select value={topic} onChange={(e) => setTopic(e.target.value)}>
                {VOCAB_TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {TOPIC_LABELS_VI[t]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="modal-row">
            <label className="modal-field">
              Phiên âm (IPA)
              <input
                type="text"
                value={phonetic}
                onChange={(e) => setPhonetic(e.target.value)}
                placeholder="vd: /ˈæpl/"
                maxLength={80}
              />
            </label>
            <label className="modal-field">
              Loại từ
              <input
                type="text"
                value={pos}
                onChange={(e) => setPos(e.target.value)}
                placeholder="vd: n, v, adj"
                maxLength={20}
              />
            </label>
          </div>
          {error ? (
            <p className="auth-error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-ghost btn-dark"
              onClick={onClose}
              disabled={busy}
            >
              Huỷ
            </button>
            <button type="submit" className="btn" disabled={busy}>
              {busy ? "Đang lưu…" : initial ? "Lưu thay đổi" : "Thêm từ"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
