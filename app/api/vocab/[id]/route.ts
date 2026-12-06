// API một từ vựng (khu vực quản trị):
// - PUT /api/vocab/[id] — sửa từ (word trong body, đổi được cả từ gốc).
// - DELETE /api/vocab/[id] — xoá từ.
import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/vocab-admin-server";
import { validateVocabInput, type VocabRow } from "@/lib/vocab-admin";

export const dynamic = "force-dynamic";

function isUuid(v: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  if (!isUuid(id)) {
    return NextResponse.json({ ok: false, error: "ID từ không hợp lệ." }, { status: 400 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Dữ liệu gửi lên không phải JSON." },
      { status: 400 },
    );
  }
  const checked = validateVocabInput(body);
  if (!checked.ok) {
    return NextResponse.json({ ok: false, error: checked.error }, { status: 400 });
  }
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("vocabulary")
      .update({ ...checked.value, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { ok: false, error: `Từ "${checked.value.word}" đã có trong bảng.` },
          { status: 409 },
        );
      }
      if (error.code === "PGRST116") {
        return NextResponse.json({ ok: false, error: "Không tìm thấy từ này." }, { status: 404 });
      }
      throw new Error(error.message);
    }
    return NextResponse.json({ ok: true, row: data as VocabRow });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Không sửa được từ.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  if (!isUuid(id)) {
    return NextResponse.json({ ok: false, error: "ID từ không hợp lệ." }, { status: 400 });
  }
  try {
    const admin = getAdminClient();
    const { error } = await admin.from("vocabulary").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Không xoá được từ.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
