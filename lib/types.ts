// Kiểu dữ liệu dùng chung cho trang quản trị.
// Khớp với bảng public.profiles và public.game_sessions trong Supabase
// (xem migration 001_auth_progress.sql ở repo game chính).

export interface Profile {
  id: string;
  display_name: string | null;
  created_at: string;
}

/** Thông tin thiết bị của một phiên (cột jsonb device, migration 012). */
export interface DeviceInfo {
  type: "mobile" | "desktop";
  os: string;
  osVersion: string | null;
  browser: string;
  browserVersion: string | null;
  model: string | null;
  /** true = model chỉ ước đoán theo màn hình (iPhone). */
  modelEstimate: boolean;
  screenW: number | null;
  screenH: number | null;
  dpr: number | null;
  touch: boolean;
  language: string | null;
  timezone: string | null;
  ua: string;
}

export interface GameSession {
  id: string;
  /** null khi là khách (migration 008: user_id nullable, guest_id text). */
  user_id: string | null;
  guest_id: string | null;
  topic: string | null;
  mode: string;
  status: string;
  finished_at: string | null;
  score: number;
  level: number;
  wpm: number;
  accuracy: number;
  correct_count: number;
  missed_count: number;
  max_combo: number;
  played_at: string;
  /** null khi phiên cũ / migration 012 chưa chạy. */
  device?: DeviceInfo | null;
}

/** Một người chơi kèm thống kê tổng hợp (trang Người chơi). */
export interface PlayerRow {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
  games: number;
  bestScore: number;
  totalCorrect: number;
  /** Lần chơi gần nhất (played_at mới nhất); null = chưa chơi ván nào. */
  lastPlayedAt: string | null;
  /** Bị ban tới thời điểm này (Supabase Auth); null = không bị ban. */
  bannedUntil: string | null;
  /** Thiết bị của lần chơi gần nhất; null = chưa có dữ liệu. */
  lastDevice: DeviceInfo | null;
}

/** Một phiên chơi kèm tên người chơi (trang Phiên chơi / Bảng điều khiển). */
export interface SessionRow {
  id: string;
  userId: string | null;
  /** true khi là khách (không có tài khoản) — hiện "Khách" + id ngắn. */
  isGuest: boolean;
  guestId: string | null;
  mode: string;
  status: string;
  topic: string | null;
  playerName: string;
  score: number;
  level: number;
  wpm: number;
  accuracy: number;
  correctCount: number;
  missedCount: number;
  playedAt: string;
  /** Thiết bị của phiên; null = phiên cũ chưa có dữ liệu. */
  device: DeviceInfo | null;
}
