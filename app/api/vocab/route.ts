// API từ vựng (khu vực quản trị):
// - GET /api/vocab?q=&level=&topic=&page=&pageSize= — danh sách có tìm
//   kiếm/lọc/phân trang phía server (mặc định 50 hàng/trang, tối đa 100).
//   Client không bao giờ tải toàn bộ bảng để hiển thị danh sách.
// - POST /api/vocab — thêm một từ mới.
// Mọi route đều yêu cầu tài khoản quản trị (requireAdmin).
import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/vocab-admin-server";
import { validateVocabInput, VOCAB_LEVELS, VOCAB_TOPICS, type VocabRow } from "@/lib/vocab-admin";

export const dynamic = "force-dynamic";

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;
/** Chỉ lấy cột bảng hiển thị cần — nhẹ hơn select("*"). */
const LIST_COLUMNS =
  "id, word, meaning, example, level, topic, phonetic, pos, source, created_at, updated_at";

export async function GET(request: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const params = request.nextUrl.searchParams;
  const q = (params.get("q") ?? "").trim();
  const level = params.get("level") ?? "";
  const topic = params.get("topic") ?? "";
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Number.parseInt(params.get("pageSize") ?? "", 10) || DEFAULT_PAGE_SIZE),
  );

  try {
    const admin = getAdminClient();
    let query = admin.from("vocabulary").select(LIST_COLUMNS, { count: "exact" });
    if (q) {
      // Tìm theo từ hoặc nghĩa (không phân biệt hoa thường). Giá trị phải
      // đặt trong ngoặc kép: từ khoá chứa dấu phẩy/ngoặc (vd "hello, world")
      // nếu không sẽ phá cú pháp or() của PostgREST và trả lỗi 500.
      const like = `%${q.replace(/[%_\\"]/g, "\\$&")}%`;
      query = query.or(`word.ilike."${like}",meaning.ilike."${like}"`);
    }
    if ((VOCAB_LEVELS as readonly string[]).includes(level)) {
      query = query.eq("level", level);
    }
    if ((VOCAB_TOPICS as readonly string[]).includes(topic)) {
      query = query.eq("topic", topic);
    }
    const from = (page - 1) * pageSize;
    const { data, error, count } = await query
      .order("word", { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as VocabRow[];
    return NextResponse.json({
      ok: true,
      rows,
      total: count ?? 0,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil((count ?? 0) / pageSize)),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Không đọc được bảng vocabulary.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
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
      .insert({ ...checked.value, source: "admin" })
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { ok: false, error: `Từ "${checked.value.word}" đã có trong bảng.` },
          { status: 409 },
        );
      }
      throw new Error(error.message);
    }
    return NextResponse.json({ ok: true, row: data as VocabRow }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Không thêm được từ.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
