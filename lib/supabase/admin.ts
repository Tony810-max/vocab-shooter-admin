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

/**
 * Loại key đang dùng — CHỈ tiết lộ tiền tố (loại key), không tiết lộ key.
 * Dùng để chẩn đoán: nếu bản deploy báo 42501 nhưng key là sb_secret_ thì
 * vấn đề nằm ở nơi khác; nếu là sb_publishable_ thì biến trong Vercel đang
 * giữ nhầm key anon.
 */
export function getServiceKeyKind(): string {
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (key.startsWith("sb_secret_")) return "sb_secret_ (Secret key)";
  if (key.startsWith("sb_publishable_")) return "sb_publishable_ (Publishable / anon key)";
  if (key.length === 0) return "(trống)";
  return `không rõ (dài ${key.length} ký tự)`;
}

/** Client quản trị (service_role). Chỉ gọi từ code chạy ở phía server. */
export function getAdminClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("Admin client chỉ dùng ở phía server.");
  }
  if (!isServiceRoleConfigured()) {
    throw new AdminNotConfiguredError();
  }
  // Chỉ ghi loại key (tiền tố), không ghi key — để soi trong Runtime Logs.
  console.log("[admin] service key:", getServiceKeyKind());
  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
