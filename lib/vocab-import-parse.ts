// Đọc + phân tích file JSON từ vựng phía client trước khi gửi lên máy chủ.
// Tách riêng khỏi component để kiểm thử được bằng node thuần và để mọi
// trường hợp lỗi có thông báo cụ thể thay vì một câu chung chung.
import { formatCount } from "@/lib/format";

/** Trần an toàn phía client (không phải giới hạn nghiệp vụ): file thật của
 * người dùng tới ~50.000 từ / 30 MB vẫn nhập được nhờ gửi theo đợt.
 * Chỉ chặn file vô lý lớn tới mức trình duyệt không parse nổi. */
export const MAX_IMPORT_WORDS = 500000;
/** Gửi lên máy chủ theo đợt: file lớn (vài nghìn từ kèm ví dụ) dễ vượt
 * giới hạn dung lượng body của Vercel (~4,5 MB) nếu gửi một lần — máy chủ
 * trả trang lỗi HTML thay vì JSON và client không đọc được kết quả. */
export const IMPORT_CHUNK_SIZE = 1000;

/** Giải mã bytes của file thành text: nhận BOM UTF-8 (Notepad hay thêm),
 * UTF-16LE/BE (Notepad "Unicode"); còn lại coi là UTF-8. */
export function decodeFileBytes(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(buffer);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(buffer);
  }
  // TextDecoder utf-8 tự bỏ BOM UTF-8 ở đầu.
  return new TextDecoder("utf-8").decode(buffer);
}

export type ParsedVocabFile =
  { ok: true; words: unknown[]; note?: string } | { ok: false; error: string };

const SHAPE_EXAMPLE =
  'Định dạng đúng là mảng các từ, vd: [{"word":"apple","meaning":"quả táo","level":"A1","topic":"food"}] ' +
  'hoặc object {"words":[...]}.';

/** Vị trí lỗi cú pháp dạng "dòng X, cột Y" từ thông báo của JSON.parse
 * (V8 kèm "at position N"). Không lấy được vị trí thì trả chuỗi rỗng. */
function syntaxPosition(text: string, err: unknown): string {
  const message = err instanceof Error ? err.message : "";
  const lineCol = /\(line (\d+) column (\d+)\)/.exec(message);
  if (lineCol) return ` (gần dòng ${lineCol[1]}, cột ${lineCol[2]})`;
  const match = /position (\d+)/.exec(message);
  if (!match) return "";
  const pos = Math.min(Number(match[1]), text.length);
  const before = text.slice(0, pos);
  const line = before.split("\n").length;
  const col = pos - before.lastIndexOf("\n");
  return ` (gần dòng ${line}, cột ${col})`;
}

/** Phân tích nội dung file thành danh sách từ, hoặc lỗi cụ thể:
 * file trống / sai cú pháp JSON / sai hình dạng / quá nhiều từ.
 * Nhận cả JSONL (mỗi dòng một object) và một object từ duy nhất. */
export function parseVocabFileText(rawText: string): ParsedVocabFile {
  const text = rawText.replace(/^\uFEFF/, "").trim();
  if (!text) {
    return { ok: false, error: "File trống, không có nội dung để nhập." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch (parseErr) {
    // Thử JSONL: mỗi dòng không trống là một object từ.
    const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
    if (lines.length > 1) {
      const items: unknown[] = [];
      let jsonlOk = true;
      for (const line of lines) {
        try {
          const item = JSON.parse(line) as unknown;
          if (typeof item !== "object" || item === null || Array.isArray(item)) {
            jsonlOk = false;
            break;
          }
          items.push(item);
        } catch {
          jsonlOk = false;
          break;
        }
      }
      if (jsonlOk) return finish(items, "Đã nhận dạng file JSONL (mỗi dòng một từ).");
    }
    return {
      ok: false,
      error:
        `File không phải JSON hợp lệ${syntaxPosition(text, parseErr)}. ` +
        "Hãy kiểm tra dấu phẩy thừa ở cuối danh sách, dấu ngoặc chưa đóng, hoặc ký tự lạ trong file.",
    };
  }

  if (Array.isArray(parsed)) return finish(parsed);
  if (typeof parsed === "object" && parsed !== null) {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.words)) return finish(obj.words);
    if (typeof obj.word === "string") {
      return finish([parsed], "File chứa một từ duy nhất, đã nhập từ đó.");
    }
    return {
      ok: false,
      error: `File JSON là object nhưng không có mảng "words" và cũng không phải một từ. ${SHAPE_EXAMPLE}`,
    };
  }
  return {
    ok: false,
    error: `File JSON phải chứa danh sách từ, không phải ${typeof parsed}. ${SHAPE_EXAMPLE}`,
  };
}

function finish(words: unknown[], note?: string): ParsedVocabFile {
  if (words.length === 0) {
    return { ok: false, error: "File JSON không có từ nào (danh sách trống)." };
  }
  if (words.length > MAX_IMPORT_WORDS) {
    return {
      ok: false,
      error: `File có ${formatCount(words.length)} từ, vượt trần an toàn ${formatCount(MAX_IMPORT_WORDS)} từ cho một lần nhập trong trình duyệt. Hãy chia nhỏ file rồi nhập từng phần.`,
    };
  }
  return { ok: true, words, note };
}
