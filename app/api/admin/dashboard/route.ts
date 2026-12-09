// GET /api/admin/dashboard — số liệu bảng điều khiển (cho React Query).
// Yêu cầu tài khoản quản trị (requireAdmin). Dữ liệu lấy bằng service_role
// ở phía server, giống trang Bảng điều khiển trước đây (chỉ khác: trả JSON
// thay vì render ở Server Component để client cache được).
import { NextResponse } from "next/server";
import { adminErrorMessage, getDashboardData } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/vocab-admin-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const data = await getDashboardData();
    return NextResponse.json({ ok: true, ...data });
  } catch (e) {
    const err = adminErrorMessage(e);
    return NextResponse.json(
      { ok: false, title: err.title, message: err.message },
      { status: 500 },
    );
  }
}
