// Từ vựng do quản trị quản lý — bảng public.vocabulary (migration 003,
// repo game chính). Mọi ghi (thêm/sửa/xoá/nhập) chạy bằng service_role key
// ở phía server; đọc công khai qua RLS cho game.
//
// File này KHÔNG import gì phía server (next/headers, cookies...) để các
// component client (VocabManager, VocabFormModal) dùng chung được. Kiểm tra
// quyền quản trị nằm ở lib/vocab-admin-server.ts (chỉ route handler import).

export const VOCAB_LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
/** 45 chủ đề — 3 chủ đề gốc, 26 chủ đề mở rộng (migration 006), 16 chủ đề thêm (migration 011). */
export const VOCAB_TOPICS = [
  "daily",
  "work",
  "travel",
  "academic",
  "business",
  "communication",
  "customer_service",
  "education",
  "environment",
  "feelings",
  "finance",
  "food",
  "general",
  "government",
  "health",
  "hospitality",
  "human_resources",
  "legal",
  "marketing",
  "personality",
  "relationships",
  "restaurant",
  "retail",
  "safety",
  "shopping",
  "society",
  "technology",
  "time",
  "transport",
  "science",
  "nature",
  "animals",
  "geography",
  "history",
  "art",
  "music",
  "sports",
  "home",
  "family",
  "body",
  "clothing",
  "agriculture",
  "engineering",
  "religion",
  "politics",
] as const;

export type VocabLevel = (typeof VOCAB_LEVELS)[number];
export type VocabTopic = (typeof VOCAB_TOPICS)[number];

export interface VocabRow {
  id: string;
  word: string;
  meaning: string;
  example: string;
  level: VocabLevel;
  topic: VocabTopic;
  phonetic: string | null;
  pos: string | null;
  source: string | null;
  created_at: string;
  updated_at: string;
}

export interface VocabInput {
  word: string;
  meaning: string;
  example: string;
  level: VocabLevel;
  topic: VocabTopic;
  phonetic: string | null;
  pos: string | null;
}

export const TOPIC_LABELS_VI: Record<VocabTopic, string> = {
  daily: "Đời sống",
  work: "Công việc & Học tập",
  travel: "Du lịch",
  academic: "Học thuật",
  business: "Kinh doanh",
  communication: "Giao tiếp",
  customer_service: "Chăm sóc khách hàng",
  education: "Giáo dục",
  environment: "Môi trường",
  feelings: "Cảm xúc",
  finance: "Tài chính",
  food: "Ẩm thực",
  general: "Tổng hợp",
  government: "Chính phủ",
  health: "Sức khỏe",
  hospitality: "Khách sạn",
  human_resources: "Nhân sự",
  legal: "Pháp luật",
  marketing: "Tiếp thị",
  personality: "Tính cách",
  relationships: "Mối quan hệ",
  restaurant: "Nhà hàng",
  retail: "Bán lẻ",
  safety: "An toàn",
  shopping: "Mua sắm",
  society: "Xã hội",
  technology: "Công nghệ",
  time: "Thời gian",
  transport: "Giao thông",
  science: "Khoa học",
  nature: "Thiên nhiên",
  animals: "Động vật",
  geography: "Địa lý",
  history: "Lịch sử",
  art: "Nghệ thuật",
  music: "Âm nhạc",
  sports: "Thể thao",
  home: "Nhà cửa",
  family: "Gia đình",
  body: "Cơ thể",
  clothing: "Trang phục",
  agriculture: "Nông nghiệp",
  engineering: "Kỹ thuật",
  religion: "Tôn giáo",
  politics: "Chính trị",
};

function asString(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (s.length === 0 || s.length > max) return null;
  return s;
}

function asOptionalString(v: unknown, max: number): string | null {
  if (v === undefined || v === null || v === "") return null;
  return asString(v, max);
}

/** Kiểm tra dữ liệu một từ gửi lên từ form / file JSON. */
export function validateVocabInput(
  input: unknown,
): { ok: true; value: VocabInput } | { ok: false; error: string } {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, error: "Dữ liệu từ phải là một object." };
  }
  const o = input as Record<string, unknown>;
  const word = asString(o.word, 80);
  if (!word) return { ok: false, error: "Từ vựng bắt buộc, tối đa 80 ký tự." };
  const meaning = asString(o.meaning, 500);
  if (!meaning)
    return { ok: false, error: `Từ "${word}": nghĩa tiếng Việt bắt buộc, tối đa 500 ký tự.` };
  // Ví dụ là tùy chọn (form không đánh dấu *): rỗng thì nhận là "".
  // Chỉ báo lỗi khi có nhập mà sai (không phải chuỗi hoặc quá 500 ký tự).
  // (Giữ kết quả thô ở biến riêng: gộp `?? ""` ngay sẽ làm nhánh lỗi bên
  // dưới không bao giờ chạy được, vì example không còn null nữa.)
  const exampleRaw = asOptionalString(o.example, 500);
  if (o.example !== undefined && o.example !== null && o.example !== "" && exampleRaw === null) {
    return { ok: false, error: `Từ "${word}": ví dụ tối đa 500 ký tự.` };
  }
  const example = exampleRaw ?? "";
  const level = o.level;
  if (typeof level !== "string" || !(VOCAB_LEVELS as readonly string[]).includes(level)) {
    return { ok: false, error: `Từ "${word}": level phải là A1, A2, B1, B2 hoặc C1.` };
  }
  const topic = o.topic;
  if (typeof topic !== "string" || !(VOCAB_TOPICS as readonly string[]).includes(topic)) {
    return {
      ok: false,
      error: `Từ "${word}": topic phải là một trong 45 chủ đề (${VOCAB_TOPICS.join(", ")}).`,
    };
  }
  const phonetic = asOptionalString(o.phonetic, 80);
  if (o.phonetic !== undefined && o.phonetic !== null && o.phonetic !== "" && phonetic === null) {
    return { ok: false, error: `Từ "${word}": phiên âm tối đa 80 ký tự.` };
  }
  const pos = asOptionalString(o.pos, 20);
  if (o.pos !== undefined && o.pos !== null && o.pos !== "" && pos === null) {
    return { ok: false, error: `Từ "${word}": loại từ tối đa 20 ký tự.` };
  }
  return {
    ok: true,
    value: {
      word,
      meaning,
      example,
      level: level as VocabLevel,
      topic: topic as VocabTopic,
      phonetic,
      pos,
    },
  };
}
