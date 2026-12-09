// GET /api/admin/sessions?page=N — một trang phiên chơi (cho React Query).
// Yêu cầu tài khoản quản trị (requireAdmin). Dữ liệu lấy bằng service_role
// ở phía server, giống trang Phiên chơi trước đây (chỉ khác: trả JSON thay
// vì render ở Server Component để client cache được theo từng trang).
import { NextResponse, type NextRequest } from "next/server";
import { adminErrorMessage, getSessionsPage } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/vocab-admin-server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const page = Math.max(
    1,
    Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10) || 1,
  );
  try {
    const data = await getSessionsPage(page);
    return NextResponse.json({ ok: true, ...data });
  } catch (e) {
    const err = adminErrorMessage(e);
    return NextResponse.json(
      { ok: false, title: err.title, message: err.message },
      { status: 500 },
    );
  }
}
