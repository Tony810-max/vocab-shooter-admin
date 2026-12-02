// Bảng từ vựng (mirror từ repo game chính) + ô tìm kiếm ở phía client.
"use client";

import { useMemo, useState } from "react";
import { LEVELS, LEVEL_META, TOPIC_LABELS, VOCAB } from "@/lib/vocab";

export default function VocabTable() {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return VOCAB;
    return VOCAB.filter(
      (w) =>
        w.word.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        w.example.toLowerCase().includes(q),
    );
  }, [query]);

  const byLevel = LEVELS.map((level) => ({
    level,
    words: filtered.filter((w) => w.level === level),
  })).filter((g) => g.words.length > 0);

  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Tìm từ, nghĩa hoặc ví dụ… (vd: register, đăng ký)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Tìm từ vựng"
        />
        <span className="toolbar-count">
          {filtered.length} / {VOCAB.length} từ
        </span>
      </div>

      {byLevel.length === 0 ? (
        <p className="empty-note">Không tìm thấy từ nào khớp với “{query}”.</p>
      ) : (
        byLevel.map((group) => (
          <section key={group.level} className="vocab-group">
            <h2>
              {LEVEL_META[group.level].label} — {group.words.length} từ
            </h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Từ</th>
                    <th>Nghĩa tiếng Việt</th>
                    <th>Ví dụ</th>
                    <th>Chủ đề</th>
                  </tr>
                </thead>
                <tbody>
                  {group.words.map((w) => (
                    <tr key={w.word}>
                      <td>
                        <strong>{w.word}</strong>
                      </td>
                      <td>{w.meaning}</td>
                      <td>
                        <i>{w.example}</i>
                      </td>
                      <td>{TOPIC_LABELS[w.topic]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}
    </>
  );
}
