// GET /api/admin-check — kiểm tra phiên đăng nhập hiện tại có phải tài khoản
// quản trị không. Chỉ đọc ADMIN_EMAILS ở phía server; trình duyệt không bao
// giờ thấy danh sách này.
//
// Trả về: { ok: true, email } khi là admin,
// { ok: false, error: "not-configured" } khi chưa cấu hình ADMIN_EMAILS,
// { ok: false, error: "no-user" } khi chưa đăng nhập,
// { ok: false, error: "not-admin" } khi tài khoản thường.
import { NextResponse } from "next/server";
import { isAdminConfigured, isAdminEmail } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  if (!isAdminConfigured()) {
    return NextResponse.json({ ok: false, error: "not-configured" });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) {
    return NextResponse.json({ ok: false, error: "no-user" });
  }
  if (!isAdminEmail(user.email)) {
    return NextResponse.json({ ok: false, error: "not-admin" });
  }
  return NextResponse.json({ ok: true, email: user.email });
}
