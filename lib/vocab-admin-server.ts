// Kiểm tra quyền quản trị cho các route API từ vựng.
// CHỈ route handler (server) được import file này — nó dùng next/headers
// qua getSessionUser nên không bao giờ lọt vào bundle client.
import { NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/admin";
import { getSessionUser } from "@/lib/supabase/server";

/** Chặn route API khi không phải tài khoản quản trị. Trả về null nếu được
 * phép, ngược lại trả về Response lỗi 401/403 để route trả thẳng. */
export async function requireAdmin(): Promise<NextResponse | null> {
  const user = await getSessionUser();
  if (!user?.email) {
    return NextResponse.json({ ok: false, error: "Chưa đăng nhập." }, { status: 401 });
  }
  if (!isAdminEmail(user.email)) {
    return NextResponse.json(
      { ok: false, error: "Tài khoản này không có quyền quản trị." },
      { status: 403 },
    );
  }
  return null;
}
