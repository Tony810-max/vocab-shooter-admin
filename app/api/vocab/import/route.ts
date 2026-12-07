// POST /api/vocab/import — tải lên file JSON từ vựng.
// Nhận body JSON dạng { words: [...] } hoặc mảng trực tiếp [...].
// Mỗi từ được kiểm tra; từ đã có (trùng word) thì CẬP NHẬT, từ mới thì THÊM.
// Trả về số lượng thêm / cập nhật / bỏ qua + tối đa 10 lỗi đầu tiên.
import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/vocab-admin-server";
import { validateVocabInput } from "@/lib/vocab-admin";

export const dynamic = "force-dynamic";

const CHUNK = 200;
const MAX_WORDS = 10000;

export async function POST(request: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "File gửi lên không phải JSON." },
      { status: 400 },
    );
  }
  const rawList = Array.isArray(body)
    ? body
    : typeof body === "object" &&
        body !== null &&
        Array.isArray((body as Record<string, unknown>).words)
      ? ((body as Record<string, unknown>).words as unknown[])
      : null;
  if (!rawList) {
    return NextResponse.json(
      { ok: false, error: "File JSON phải là một mảng các từ, hoặc object { words: [...] }." },
      { status: 400 },
    );
  }
  if (rawList.length === 0) {
    return NextResponse.json({ ok: false, error: "File JSON không có từ nào." }, { status: 400 });
  }
  if (rawList.length > MAX_WORDS) {
    return NextResponse.json(
      { ok: false, error: `File có ${rawList.length} từ, tối đa ${MAX_WORDS} từ mỗi lần nhập.` },
      { status: 400 },
    );
  }

  // Từ đã có trong bảng (để phân biệt thêm mới / cập nhật).
  // PostgREST mặc định chỉ trả tối đa 1000 hàng nên phải phân trang,
  // nếu không bảng trên 1000 từ sẽ đếm sai thêm mới / cập nhật.
  let existing = new Set<string>();
  try {
    const admin = getAdminClient();
    const words = new Set<string>();
    let from = 0;
    for (;;) {
      const { data, error } = await admin
        .from("vocabulary")
        .select("word")
        .range(from, from + 999);
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as { word: string }[];
      for (const r of rows) words.add(r.word.toLowerCase());
      if (rows.length < 1000) break;
      from += 1000;
    }
    existing = words;
  } catch (e) {
    const message = e instanceof Error ? e.message : "Không đọc được bảng vocabulary.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }

  const valid: Record<string, unknown>[] = [];
  const errors: string[] = [];
  const seenInFile = new Set<string>();
  for (const item of rawList) {
    const checked = validateVocabInput(item);
    if (!checked.ok) {
      if (errors.length < 10) errors.push(checked.error);
      continue;
    }
    const key = checked.value.word.toLowerCase();
    if (seenInFile.has(key)) {
      if (errors.length < 10)
        errors.push(`Từ "${checked.value.word}" lặp lại trong file, chỉ giữ lần đầu.`);
      continue;
    }
    seenInFile.add(key);
    valid.push({ ...checked.value, source: "admin" });
  }

  let added = 0;
  let updated = 0;
  try {
    const admin = getAdminClient();
    for (let i = 0; i < valid.length; i += CHUNK) {
      const chunk = valid.slice(i, i + CHUNK);
      const { error } = await admin.from("vocabulary").upsert(chunk, { onConflict: "word" });
      if (error) throw new Error(error.message);
      for (const row of chunk) {
        if (existing.has(String(row.word).toLowerCase())) updated += 1;
        else added += 1;
      }
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : "Không nhập được file JSON.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    added,
    updated,
    skipped: rawList.length - valid.length,
    errors,
  });
}
