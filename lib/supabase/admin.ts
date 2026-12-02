// Supabase client QUẢN TRỊ — CHỈ DÙNG Ở PHÍA SERVER.
//
// Dùng service_role key nên BYPASS toàn bộ RLS: đọc được mọi hàng của mọi
// user và gọi được Auth Admin API (listUsers). Vì vậy:
// - CHỈ import file này từ Server Components / Route Handlers.
// - KHÔNG BAO GIỜ import vào Client Component (key sẽ lọt ra trình duyệt).
// - Key lấy từ biến SUPABASE_SERVICE_ROLE_KEY (không có tiền tố NEXT_PUBLIC_).
//
// Khi key chưa cấu hình (placeholder), getAdminClient() throw lỗi rõ ràng
// AdminNotConfiguredError — các trang admin bắt lỗi này và hiển thị trạng
// thái thân thiện thay vì crash.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co";
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "placeholder";

export class AdminNotConfiguredError extends Error {
  constructor() {
    super("Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY");
    this.name = "AdminNotConfiguredError";
  }
}

/** Service role key thật đã được cấu hình hay vẫn là placeholder? */
export function isServiceRoleConfigured(): boolean {
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  return key.length > 20 && key !== "placeholder";
}

/** Client quản trị (service_role). Chỉ gọi từ code chạy ở phía server. */
export function getAdminClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("Admin client chỉ dùng ở phía server.");
  }
  if (!isServiceRoleConfigured()) {
    throw new AdminNotConfiguredError();
  }
  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
