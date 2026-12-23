// GET/POST /api/admin/season — cài đặt hiệu ứng 4 mùa của game.
// Chỉ tài khoản quản trị; ghi bằng service_role vào site_settings
// (migration 013 ở repo game). Game đọc lại trong ~60 giây (cache ISR).
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/vocab-admin-server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type SeasonChoice = "spring" | "summer" | "autumn" | "winter" | "off";

function parseSetting(raw: unknown): { mode: "auto" | "manual"; season: SeasonChoice } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const season: SeasonChoice =
    r.season === "spring" ||
    r.season === "summer" ||
    r.season === "autumn" ||
    r.season === "winter" ||
    r.season === "off"
      ? r.season
      : "spring";
  return { mode: r.mode === "manual" ? "manual" : "auto", season };
}

function missingTable(message: string): boolean {
  return /site_settings/.test(message) && /(does not exist|not find|schema cache|42P01)/i.test(message);
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const admin = getAdminClient();
    const { data, error } = await admin
      .from("site_settings")
      .select("value, updated_at")
      .eq("key", "season")
      .maybeSingle();
    if (error) {
      if (missingTable(error.message)) {
        return NextResponse.json({
          ok: true,
          setting: { mode: "auto", season: "spring" },
          tableReady: false,
        });
      }
      throw new Error(error.message);
    }
    return NextResponse.json({
      ok: true,
      setting: parseSetting(data?.value),
      tableReady: true,
      updatedAt: data?.updated_at ?? null,
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Không đọc được cài đặt mùa." },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }
  const setting = parseSetting(body);
  try {
    const admin = getAdminClient();
    const { error } = await admin.from("site_settings").upsert(
      { key: "season", value: setting, updated_at: new Date().toISOString() },
      { onConflict: "key" },
    );
    if (error) {
      if (missingTable(error.message)) {
        return NextResponse.json(
          {
            ok: false,
            tableReady: false,
            error:
              "Chưa có bảng site_settings. Chạy migration 013_site_settings.sql (repo game) trong Supabase SQL Editor rồi lưu lại.",
          },
          { status: 409 },
        );
      }
      throw new Error(error.message);
    }
    return NextResponse.json({ ok: true, setting, tableReady: true });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "Không lưu được cài đặt mùa." },
      { status: 500 },
    );
  }
}
