// TanStack Query (React Query v5) cho khu vực quản trị: cache dữ liệu
// (người chơi, phiên chơi, bảng điều khiển, từ vựng) để vào lại một trang
// đã xem không fetch lại Supabase + không hiện skeleton nữa.
// QueryClient tạo 1 lần cho cả phiên (useState initializer) để không mất
// cache mỗi lần render lại provider.
"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

/**
 * Dữ liệu quản trị được coi là tươi 30 giây: người chơi / phiên chơi mới
 * vào liên tục nên không cache lâu như kho từ bên game (5 phút). Vào lại
 * một trang trong 30s thì đọc từ cache, không gọi Supabase; quá 30s thì
 * tự tải lại nền (không hiện skeleton vì dữ liệu cũ vẫn hiển thị).
 */
export const ADMIN_STALE_TIME = 30_000;

/** Tạo QueryClient với mặc định của khu vực quản trị (dùng chung cho
 * provider và cho test kiểm chứng hành vi cache). */
export function createAdminQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: ADMIN_STALE_TIME,
        // Giữ cache 5 phút sau lần dùng cuối rồi mới dọn.
        gcTime: 5 * 60_000,
        // Admin quay lại tab thì lấy dữ liệu mới (người chơi / phiên mới
        // vào liên tục) — khác game (không refetch khi focus). Điều hướng
        // trong app thì vẫn dùng cache trong 30s nhờ staleTime, nên nút
        // quay lại tab không ảnh hưởng tới việc đi lại giữa các trang.
        refetchOnWindowFocus: true,
        retry: 1,
      },
    },
  });
}

export default function QueryProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createAdminQueryClient);
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
