// Các query dùng chung phía client cho khu vực quản trị (TanStack Query v5).
// File này thuần client-safe: chỉ import TYPE từ lib/admin-data (bị xóa lúc
// biên dịch) và kiểu + hằng từ lib/types, lib/vocab-admin — không import code
// server (next/headers, supabase/server, service_role...) nên dùng được
// trong mọi client component.
//
// Phạm vi: 4 nguồn dữ liệu của admin — người chơi, phiên chơi, bảng điều
// khiển, từ vựng. Trước đây cả 4 đều là Server Component fetch mới ở phía
// server mỗi lần chuyển trang (cộng với staleTimes.dynamic = 0 mặc định của
// Next 15 nên router cache cũng không giữ), vì vậy vào lại trang đã xem vẫn
// gọi Supabase + hiện skeleton. Giờ dữ liệu đi qua useQuery: vào lại trong
// 30s thì đọc cache, không fetch, không skeleton; quá 30s thì tải lại nền
// trong lúc dữ liệu cũ vẫn hiển thị.
import { keepPreviousData, useQuery, type QueryClient } from "@tanstack/react-query";
import type { DashboardData, SessionsPageData } from "@/lib/admin-data";
import type { PlayerRow } from "@/lib/types";
import type { VocabRow } from "@/lib/vocab-admin";
import { ADMIN_STALE_TIME } from "@/components/QueryProvider";

/** Gốc key cho mọi query quản trị — nút "Làm mới" invalidate theo gốc này. */
export const adminQueryKey = ["admin"] as const;
/** Danh sách người chơi (không phân trang: toàn bộ profiles + thống kê). */
export const playersQueryKey = ["admin", "players"] as const;
/** Bảng điều khiển (thống kê + biểu đồ + top 10 + 10 phiên gần nhất). */
export const dashboardQueryKey = ["admin", "dashboard"] as const;
/** Một trang phiên chơi (?page=N): mỗi trang là một key riêng. */
export const sessionsQueryKey = (page: number) => ["admin", "sessions", page] as const;
/** Gốc key cho danh sách từ vựng (mọi bộ lọc / trang con của nó). */
export const vocabQueryKeyBase = ["admin", "vocab"] as const;
/** Một trang danh sách từ vựng với bộ lọc q/level/topic/page hiện tại. */
export const vocabQueryKey = (params: VocabListParams) =>
  [
    "admin",
    "vocab",
    params.q,
    params.level,
    params.topic,
    params.page,
    params.pageSize ?? VOCAB_PAGE_SIZE,
  ] as const;

/** Số hàng mỗi trang danh sách từ vựng (server kẹp tối đa 100). */
export const VOCAB_PAGE_SIZE = 50;

/** Bộ lọc + phân trang của danh sách từ vựng (khớp query của GET /api/vocab). */
export interface VocabListParams {
  q: string;
  level: string;
  topic: string;
  page: number;
  pageSize?: number;
}

export interface PlayersResponse {
  ok: true;
  players: PlayerRow[];
}

export type SessionsResponse = SessionsPageData & { ok: true };

export type DashboardResponse = DashboardData & { ok: true };

export interface VocabListResponse {
  ok: true;
  rows: VocabRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** Lỗi trả về từ API quản trị: tiêu đề + thông báo thân thiện (giống
 * AdminError ở các trang server trước đây). */
interface AdminApiErrorBody {
  ok: boolean;
  title?: string;
  message?: string;
  error?: string;
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    // Truyền signal của React Query: đổi bộ lọc/trang liên tục thì request
    // cũ bị huỷ ngay ở client thay vì xếp hàng chạy hết trên máy chủ.
    res = await fetch(url, { signal });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new Error("Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.");
  }
  const data = (await res.json().catch(() => null)) as (T & AdminApiErrorBody) | null;
  if (!res.ok || !data || data.ok === false) {
    const message = data?.message ?? data?.error ?? `Lỗi máy chủ (HTTP ${res.status}).`;
    const err = new Error(message) as Error & { title?: string };
    if (data?.title) err.title = data.title;
    throw err;
  }
  return data as T;
}

/** Tiêu đề lỗi cho AdminError từ lỗi của một query (mặc định chung khi API
 * không gửi kèm tiêu đề riêng). */
export function adminQueryErrorTitle(error: unknown): string {
  const title = (error as { title?: unknown } | null)?.title;
  return typeof title === "string" && title.length > 0 ? title : "Không đọc được dữ liệu";
}

/** Danh sách người chơi kèm thống kê — cache 30s, vào lại không fetch lại. */
export function usePlayersQuery() {
  return useQuery({
    queryKey: playersQueryKey,
    queryFn: ({ signal }) => fetchJson<PlayersResponse>("/api/admin/players", signal),
    staleTime: ADMIN_STALE_TIME,
  });
}

/** Một trang phiên chơi — đổi trang thì key đổi nên fetch trang mới; quay
 * lại trang đã xem trong 30s thì đọc cache. keepPreviousData giữ bảng cũ
 * hiển thị trong lúc trang mới đang tải (không chớp "Đang tải..."). */
export function useSessionsQuery(page: number) {
  return useQuery({
    queryKey: sessionsQueryKey(page),
    queryFn: ({ signal }) =>
      fetchJson<SessionsResponse>(`/api/admin/sessions?page=${page}`, signal),
    staleTime: ADMIN_STALE_TIME,
    placeholderData: keepPreviousData,
  });
}

/** Bảng điều khiển — cache 30s, vào lại không fetch lại. */
export function useDashboardQuery() {
  return useQuery({
    queryKey: dashboardQueryKey,
    queryFn: ({ signal }) => fetchJson<DashboardResponse>("/api/admin/dashboard", signal),
    staleTime: ADMIN_STALE_TIME,
  });
}

/** Danh sách từ vựng theo bộ lọc hiện tại — mỗi bộ lọc là một key riêng,
 * keepPreviousData giữ bảng cũ trong lúc bộ lọc mới đang tải. */
export function useAdminVocabQuery(params: VocabListParams) {
  const search = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize ?? VOCAB_PAGE_SIZE),
    ...(params.q ? { q: params.q } : {}),
    ...(params.level ? { level: params.level } : {}),
    ...(params.topic ? { topic: params.topic } : {}),
  });
  return useQuery({
    queryKey: vocabQueryKey(params),
    queryFn: ({ signal }) =>
      fetchJson<VocabListResponse>(`/api/vocab?${search.toString()}`, signal),
    staleTime: ADMIN_STALE_TIME,
    placeholderData: keepPreviousData,
  });
}

/**
 * Sau một thao tác đổi dữ liệu (thêm/sửa/xoá/nhập từ, nút "Làm mới"):
 * đánh dấu các query quản trị là cũ để lần đọc sau tải lại số liệu mới.
 * Mặc định invalidate toàn bộ gốc ["admin"]; truyền key hẹp hơn (vd
 * vocabQueryKeyBase) khi chỉ một nguồn dữ liệu đổi.
 */
export function invalidateAdminQueries(
  queryClient: QueryClient,
  key: readonly unknown[] = adminQueryKey,
): void {
  void queryClient.invalidateQueries({ queryKey: key });
}
