// Đọc dữ liệu quản trị qua service_role client (chỉ chạy ở phía server).
// Mọi lỗi Supabase (chưa cấu hình key, chưa chạy migration, lỗi mạng) đều
// được ném ra để trang gọi tới bắt và hiển thị trạng thái thân thiện.
import { AdminNotConfiguredError, getAdminClient, getServiceKeyKind } from "@/lib/supabase/admin";
import type { GameSession, PlayerRow, Profile, SessionRow } from "@/lib/types";

/** Chi tiết lỗi PostgREST: kèm mã lỗi (vd: 42501) vì thông báo đôi khi rỗng. */
function describePostgrestError(error: { code?: string; message?: string }): string {
  const code = error.code ? `[${error.code}] ` : "";
  return `${code}${error.message ?? ""}`;
}

/** Dịch lỗi kỹ thuật thành tiêu đề + thông báo thân thiện cho trang admin. */
export function adminErrorMessage(error: unknown): { title: string; message: string } {
  if (error instanceof AdminNotConfiguredError) {
    return {
      title: "Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY",
      message:
        "Thêm SUPABASE_SERVICE_ROLE_KEY (lấy trong Supabase Dashboard → Project Settings → API) vào biến môi trường rồi deploy lại. Key này chỉ ở phía server, không bao giờ đưa lên trình duyệt.",
    };
  }
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("Could not find the table") || message.includes("PGRST205")) {
    return {
      title: "Chưa có dữ liệu",
      message:
        "Chưa tìm thấy bảng profiles / game_sessions trong Supabase. Chạy file migration 001_auth_progress.sql (repo game chính) một lần trong Supabase Dashboard → SQL Editor rồi tải lại trang.",
    };
  }
  if (message.includes("Invalid API key")) {
    return {
      title: "Service role key không hợp lệ",
      message:
        "SUPABASE_SERVICE_ROLE_KEY trong Vercel đã sai hoặc key đó đã bị xóa trong Supabase. Copy Secret key hiện tại trong Supabase Dashboard → Settings → API Keys vào biến đó rồi deploy lại.",
    };
  }
  if (message.includes("permission denied") || message.includes("42501")) {
    const kind = getServiceKeyKind();
    // Từ 30/10/2026 Supabase không tự cấp quyền cho bảng mới: Secret key bỏ
    // qua RLS nhưng KHÔNG bỏ qua GRANT, nên service_role vẫn báo 42501 nếu
    // bảng chưa có GRANT cho nó. Đây là nguyên nhân thật khi key đã đúng.
    if (kind.startsWith("sb_secret_")) {
      return {
        title: "Bảng chưa cấp quyền cho service_role",
        message:
          "Key đang dùng đã là Secret key. Từ 30/10/2026 Supabase không tự cấp quyền cho bảng mới — Secret key bỏ qua RLS nhưng không bỏ qua GRANT. Chạy trong Supabase Dashboard → SQL Editor: grant select, insert, update, delete on public.profiles to service_role; grant select, insert, update, delete on public.game_sessions to service_role; rồi tải lại trang (không cần redeploy).",
      };
    }
    return {
      title: "Key chưa đủ quyền đọc bảng",
      message: `Key đang dùng trong bản deploy: ${kind}. SUPABASE_SERVICE_ROLE_KEY trong Vercel phải là Secret key (bắt đầu bằng sb_secret_) — kiểm tra lại biến rồi bấm Redeploy để bản chạy mới nhận key đúng.`,
    };
  }
  // Lỗi rỗng (không có chi tiết sau dấu ":"): thường do truy vấn đếm dùng
  // HEAD nên Supabase không trả được nội dung lỗi, và key trong bản deploy
  // đang chạy chưa phải Secret key đúng. Từ bản này, truy vấn đếm không dùng
  // HEAD nữa nên lỗi sau sẽ luôn có chi tiết; còn lỗi rỗng này thì xử lý
  // bằng cách kiểm tra lại biến rồi Redeploy.
  if (/:\s*$/.test(message)) {
    return {
      title: "Không đọc được dữ liệu (lỗi không có chi tiết)",
      message:
        "Supabase trả lỗi rỗng. Kiểm tra SUPABASE_SERVICE_ROLE_KEY trong Vercel (project vocab-shooter-admin, môi trường Production, giá trị phải bắt đầu bằng sb_secret_) rồi bấm Redeploy và tải lại trang.",
    };
  }
  return {
    title: "Không đọc được dữ liệu",
    message: `Supabase báo lỗi: ${message}`,
  };
}

async function fetchProfiles(): Promise<Map<string, Profile>> {
  const admin = getAdminClient();
  const { data, error } = await admin.from("profiles").select("id, display_name, created_at");
  if (error) throw new Error(`Không đọc được bảng profiles: ${describePostgrestError(error)}`);
  const map = new Map<string, Profile>();
  for (const row of (data ?? []) as Profile[]) map.set(row.id, row);
  return map;
}

async function fetchAuthUsers(): Promise<Map<string, { email: string; createdAt: string }>> {
  const admin = getAdminClient();
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw new Error(`Không đọc được danh sách tài khoản: ${error.message}`);
  const map = new Map<string, { email: string; createdAt: string }>();
  for (const u of data.users) {
    map.set(u.id, { email: u.email ?? "", createdAt: u.created_at });
  }
  return map;
}

/** Chuyển một hàng game_sessions thành hàng hiển thị (export để test node). */
export function toSessionRow(s: GameSession, profiles: Map<string, Profile>): SessionRow {
  const base = {
    id: s.id,
    mode: s.mode ?? "shooter",
    status: s.status ?? "finished",
    topic: s.topic ?? null,
    score: s.score,
    level: s.level,
    wpm: s.wpm,
    accuracy: s.accuracy,
    correctCount: s.correct_count,
    missedCount: s.missed_count,
    playedAt: s.played_at,
  };
  // Khách (migration 008): không có tài khoản nên không có tên — hiện
  // "Khách" + 8 ký tự đầu của guest_id để phân biệt các khách với nhau.
  if (s.user_id === null) {
    const short = (s.guest_id ?? "").slice(0, 8);
    return {
      ...base,
      userId: null,
      isGuest: true,
      guestId: s.guest_id,
      playerName: short ? `Khách ${short}` : "Khách",
    };
  }
  const profile = profiles.get(s.user_id);
  return {
    ...base,
    userId: s.user_id,
    isGuest: false,
    guestId: s.guest_id,
    playerName: profile?.display_name?.trim() || `Người chơi ${s.user_id.slice(0, 8)}`,
  };
}

// ---------------------------------------------------------------------------
// Bảng điều khiển
// ---------------------------------------------------------------------------

/** Một điểm dữ liệu theo ngày (biểu đồ 14 ngày): value là số ván / số người mới. */
export interface DayCount {
  date: string;
  label: string;
  value: number;
}

/** Số ván chơi theo level. */
export interface LevelCount {
  level: number;
  games: number;
}

export interface DashboardData {
  usersCount: number;
  gamesCount: number;
  totalCorrect: number;
  avgAccuracy: number;
  topPlayers: { userId: string; name: string; bestScore: number; games: number }[];
  recent: SessionRow[];
  /** Ván chơi mỗi ngày, 14 ngày gần nhất (kết thúc hôm nay, giờ VN). */
  dailyGames: DayCount[];
  /** Người chơi mới mỗi ngày, 14 ngày gần nhất. */
  dailyUsers: DayCount[];
  /** Số ván theo level, tăng dần theo level. */
  levelCounts: LevelCount[];
  gamesToday: number;
  newUsersToday: number;
  /** Số phiên của khách (chưa đăng nhập) — đếm riêng, không trộn vào top. */
  guestGamesCount: number;
  guestGamesToday: number;
}

/** Khung 14 ngày gần nhất (giờ VN, múi giờ châu Á/Hồ Chí Minh không có DST
 * nên trừ từng ngày theo mili-giây là an toàn). */
function last14Days(): { key: string; label: string }[] {
  const keyFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const labelFmt = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
  });
  const days: { key: string; label: string }[] = [];
  const now = Date.now();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now - i * 86400000);
    days.push({ key: keyFmt.format(d), label: labelFmt.format(d) });
  }
  return days;
}

/** Đếm các mốc thời gian ISO theo từng ngày (giờ VN). */
function countByDay(isoDates: string[]): DayCount[] {
  const frame = last14Days();
  const counts = new Map<string, number>();
  const keyFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  for (const iso of isoDates) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) continue;
    const key = keyFmt.format(d);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return frame.map((day) => ({ date: day.key, label: day.label, value: counts.get(day.key) ?? 0 }));
}

export async function getDashboardData(): Promise<DashboardData> {
  const admin = getAdminClient();
  // KHÔNG dùng head: true ở đây: truy vấn HEAD không trả nội dung nên khi lỗi,
  // Supabase trả về thông báo rỗng ("Không đọc được bảng profiles: " cụt lủn)
  // và không ai đoán được nguyên nhân. Đếm bằng GET thường thì lỗi luôn có
  // chi tiết + mã lỗi (vd: [42501] permission denied).
  const [{ count: usersCount, error: e1 }, { count: gamesCount, error: e2 }] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact" }),
    admin.from("game_sessions").select("id", { count: "exact" }),
  ]);
  if (e1) throw new Error(`Không đọc được bảng profiles: ${describePostgrestError(e1)}`);
  if (e2) throw new Error(`Không đọc được bảng game_sessions: ${describePostgrestError(e2)}`);

  const { data, error: e3 } = await admin
    .from("game_sessions")
    .select(
      "id, user_id, guest_id, mode, status, score, level, wpm, accuracy, correct_count, missed_count, played_at",
    );
  if (e3) throw new Error(`Không đọc được bảng game_sessions: ${describePostgrestError(e3)}`);
  const sessions = (data ?? []) as GameSession[];

  const totalCorrect = sessions.reduce((sum, s) => sum + (s.correct_count ?? 0), 0);
  const avgAccuracy = sessions.length
    ? Math.round(sessions.reduce((sum, s) => sum + (s.accuracy ?? 0), 0) / sessions.length)
    : 0;

  // Top 10 người chơi theo điểm cao nhất — chỉ người đã đăng ký; khách
  // không có danh tính để xếp hạng nên không vào top (đếm riêng bên dưới).
  const byUser = new Map<string, { best: number; games: number }>();
  for (const s of sessions) {
    if (s.user_id === null) continue;
    const cur = byUser.get(s.user_id) ?? { best: 0, games: 0 };
    cur.best = Math.max(cur.best, s.score ?? 0);
    cur.games += 1;
    byUser.set(s.user_id, cur);
  }
  const profiles = await fetchProfiles();
  const topPlayers = [...byUser.entries()]
    .sort((a, b) => b[1].best - a[1].best)
    .slice(0, 10)
    .map(([userId, stats]) => ({
      userId,
      name: profiles.get(userId)?.display_name?.trim() || `Người chơi ${userId.slice(0, 8)}`,
      bestScore: stats.best,
      games: stats.games,
    }));

  const recent = [...sessions]
    .sort((a, b) => +new Date(b.played_at) - +new Date(a.played_at))
    .slice(0, 20)
    .map((s) => toSessionRow(s, profiles));

  // Biểu đồ: ván chơi + người mới theo ngày (14 ngày), ván theo level.
  const dailyGames = countByDay(sessions.map((s) => s.played_at));
  const dailyUsers = countByDay([...profiles.values()].map((p) => p.created_at));
  const levelMap = new Map<number, number>();
  for (const s of sessions) {
    levelMap.set(s.level, (levelMap.get(s.level) ?? 0) + 1);
  }
  const levelCounts: LevelCount[] = [...levelMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([level, games]) => ({ level, games }));

  return {
    usersCount: usersCount ?? 0,
    gamesCount: gamesCount ?? 0,
    totalCorrect,
    avgAccuracy,
    topPlayers,
    recent,
    dailyGames,
    dailyUsers,
    levelCounts,
    gamesToday: dailyGames[dailyGames.length - 1]?.value ?? 0,
    newUsersToday: dailyUsers[dailyUsers.length - 1]?.value ?? 0,
    guestGamesCount: sessions.filter((s) => s.user_id === null).length,
    guestGamesToday:
      countByDay(sessions.filter((s) => s.user_id === null).map((s) => s.played_at)).pop()?.value ??
      0,
  };
}

// ---------------------------------------------------------------------------
// Người chơi
// ---------------------------------------------------------------------------

export async function getPlayersData(): Promise<PlayerRow[]> {
  const [profiles, authUsers, sessionsRes] = await Promise.all([
    fetchProfiles(),
    fetchAuthUsers(),
    (async () => {
      const admin = getAdminClient();
      const { data, error } = await admin
        .from("game_sessions")
        .select("user_id, score, correct_count");
      if (error)
        throw new Error(`Không đọc được bảng game_sessions: ${describePostgrestError(error)}`);
      return (data ?? []) as Pick<GameSession, "user_id" | "score" | "correct_count">[];
    })(),
  ]);

  const stats = new Map<string, { games: number; best: number; correct: number }>();
  for (const s of sessionsRes) {
    // Hàng khách không có tài khoản — không tính vào thống kê người chơi.
    if (s.user_id === null) continue;
    const cur = stats.get(s.user_id) ?? { games: 0, best: 0, correct: 0 };
    cur.games += 1;
    cur.best = Math.max(cur.best, s.score ?? 0);
    cur.correct += s.correct_count ?? 0;
    stats.set(s.user_id, cur);
  }

  const ids = new Set([...profiles.keys(), ...authUsers.keys()]);
  const rows: PlayerRow[] = [...ids].map((id) => {
    const profile = profiles.get(id);
    const authUser = authUsers.get(id);
    const s = stats.get(id) ?? { games: 0, best: 0, correct: 0 };
    const email = authUser?.email ?? "";
    return {
      id,
      email,
      displayName:
        profile?.display_name?.trim() || email.split("@")[0] || `Người chơi ${id.slice(0, 8)}`,
      createdAt: profile?.created_at ?? authUser?.createdAt ?? "",
      games: s.games,
      bestScore: s.best,
      totalCorrect: s.correct,
    };
  });

  // Nhiều ván nhất lên trước.
  rows.sort((a, b) => b.games - a.games || b.bestScore - a.bestScore);
  return rows;
}

// ---------------------------------------------------------------------------
// Phiên chơi (phân trang)
// ---------------------------------------------------------------------------

export interface SessionsPageData {
  rows: SessionRow[];
  page: number;
  totalPages: number;
  total: number;
}

export async function getSessionsPage(page: number, pageSize = 20): Promise<SessionsPageData> {
  const admin = getAdminClient();
  const from = (page - 1) * pageSize;
  const { data, error, count } = await admin
    .from("game_sessions")
    .select(
      "id, user_id, guest_id, topic, mode, status, finished_at, score, level, wpm, accuracy, correct_count, missed_count, played_at",
      {
        count: "exact",
      },
    )
    .order("played_at", { ascending: false })
    .range(from, from + pageSize - 1);
  if (error) throw new Error(`Không đọc được bảng game_sessions: ${describePostgrestError(error)}`);
  const profiles = await fetchProfiles();
  const rows = ((data ?? []) as GameSession[]).map((s) => toSessionRow(s, profiles));
  const total = count ?? 0;
  return {
    rows,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    total,
  };
}
