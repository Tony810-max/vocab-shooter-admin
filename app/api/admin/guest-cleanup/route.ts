// GET/POST /api/admin/guest-cleanup — dọn phiên khách chưa đăng nhập
// quá 30 ngày (yêu cầu chủ web 2026-12-23, cho nhẹ bộ nhớ).
// Chỉ tài khoản quản trị (requireAdmin), chạy bằng service_role ở server.
// Phạm vi xoá duy nhất: game_sessions WHERE user_id IS NULL
// AND played_at < now() - 30 ngày. Hàng đã đăng nhập, profiles, bảng xếp
// hạng không đụng tới. Xoá theo lô 1.000 hàng.
// Tự động hằng ngày do pg_cron trong Supabase lo (migration 015 repo game);
// nút ở trang Phiên chơi chỉ để dọn ngay khi muốn.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/vocab-admin-server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const RETENTION_DAYS = 30;
const BATCH_SIZE = 1000;

function cutoffIso(): string {
  return new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

async function guestStats() {
  const admin = getAdminClient();
  const cutoff = cutoffIso();

  const total = await admin
    .from("game_sessions")
    .select("id", { count: "exact", head: true })
    .is("user_id", null);
  if (total.error) throw new Error(total.error.message);

  const expired = await admin
    .from("game_sessions")
    .select("id", { count: "exact", head: true })
    .is("user_id", null)
    .lt("played_at", cutoff);
  if (expired.error) throw new Error(expired.error.message);

  const oldest = await admin
    .from("game_sessions")
    .select("played_at")
    .is("user_id", null)
    .order("played_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (oldest.error) throw new Error(oldest.error.message);

  return {
    retentionDays: RETENTION_DAYS,
    guestTotal: total.count ?? 0,
    expiredCount: expired.count ?? 0,
    oldestGuestAt: (oldest.data?.played_at as string | undefined) ?? null,
  };
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    return NextResponse.json({ ok: true, ...(await guestStats()) });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Không đọc được phiên khách." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  // Chống CSRF cơ bản: chỉ nhận POST cùng origin.
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return NextResponse.json({ ok: false, error: "Origin không hợp lệ." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ ok: false, error: "Origin không hợp lệ." }, { status: 403 });
    }
  }

  try {
    const admin = getAdminClient();
    const cutoff = cutoffIso();
    let deleted = 0;
    for (;;) {
      const { data, error } = await admin
        .from("game_sessions")
        .select("id")
        .is("user_id", null)
        .lt("played_at", cutoff)
        .limit(BATCH_SIZE);
      if (error) throw new Error(error.message);
      const ids = (data ?? []).map((row) => row.id as string);
      if (ids.length === 0) break;
      const { error: deleteError } = await admin
        .from("game_sessions")
        .delete()
        .in("id", ids);
      if (deleteError) throw new Error(deleteError.message);
      deleted += ids.length;
      if (ids.length < BATCH_SIZE) break;
    }
    return NextResponse.json({ ok: true, deleted, ...(await guestStats()) });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Dọn phiên khách thất bại." },
      { status: 500 },
    );
  }
}
