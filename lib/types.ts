// Kiểu dữ liệu dùng chung cho trang quản trị.
// Khớp với bảng public.profiles và public.game_sessions trong Supabase
// (xem migration 001_auth_progress.sql ở repo game chính).

export interface Profile {
  id: string;
  display_name: string | null;
  created_at: string;
}

export interface GameSession {
  id: string;
  user_id: string;
  score: number;
  level: number;
  wpm: number;
  accuracy: number;
  correct_count: number;
  missed_count: number;
  max_combo: number;
  played_at: string;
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
}

/** Một phiên chơi kèm tên người chơi (trang Phiên chơi / Bảng điều khiển). */
export interface SessionRow {
  id: string;
  userId: string;
  playerName: string;
  score: number;
  level: number;
  wpm: number;
  accuracy: number;
  correctCount: number;
  missedCount: number;
  playedAt: string;
}
