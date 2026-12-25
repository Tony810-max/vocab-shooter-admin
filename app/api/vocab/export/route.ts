// GET /api/vocab/export — tải xuống toàn bộ từ vựng dưới dạng file JSON.
// Tên file có ngày (giờ VN) để dễ phân biệt các bản tải về.
import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/vocab-admin-server";
import { formatDate } from "@fatdevcon/precisekit/date";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const admin = getAdminClient();
    // Đọc theo từng trang 1000 hàng để đủ toàn bộ từ (hiện ~1414 từ).
    const all: Record<string, unknown>[] = [];
    const PAGE = 1000;
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await admin
        .from("vocabulary")
        .select("word, meaning, example, level, topic, phonetic, pos, source")
        .order("word", { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      all.push(...((data ?? []) as Record<string, unknown>[]));
      if ((data ?? []).length < PAGE) break;
    }
    // Ngày giờ VN dạng d-M-yyyy (vd 2-12-2026) như tên file trước đây.
    const day = formatDate(new Date(), "d-M-yyyy", { timeZone: "Asia/Ho_Chi_Minh" });
    const body = JSON.stringify(all, null, 2);
    return new NextResponse(body, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="vocab-shooter-tu-vung-${day}.json"`,
        // Tổng số từ thật trong file (client hiện trong thông báo; số ở
        // thanh công cụ là số theo bộ lọc nên không dùng được).
        "X-Total-Count": String(all.length),
      },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Không xuất được file JSON.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
