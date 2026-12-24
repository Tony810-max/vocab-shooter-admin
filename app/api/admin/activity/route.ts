import { NextResponse, type NextRequest } from "next/server";
import { getActivityPage } from "@/lib/activity-data";
import { adminErrorMessage } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/vocab-admin-server";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const sp = request.nextUrl.searchParams;
  try {
    const data = await getActivityPage({
      page: Math.max(1, Number.parseInt(sp.get("page") ?? "1", 10) || 1),
      q: sp.get("q") ?? undefined,
      action: sp.get("action") ?? undefined,
      days: Number.parseInt(sp.get("days") ?? "0", 10) || 0,
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (e) {
    const err = adminErrorMessage(e);
    return NextResponse.json({ ok: false, title: err.title, message: err.message }, { status: 500 });
  }
}
