// POST /api/admin/players/[id]/action — quản trị một người chơi:
// ban / unban / rename / hide-name / reset-password / wipe-scores / delete.
// Chỉ admin (requireAdmin). Mọi hành động phá huỷ đều được popup phía
// client hỏi kỹ; server kiểm tra lại: không ban/xoá chính mình, không
// ban/xoá tài khoản admin khác, xoá user phải gõ đúng email xác nhận.
//
// Ban dùng cơ chế Supabase Auth (ban_duration): user bị ban không đăng
// nhập được và không refresh được session — chặn thật ở tầng Auth,
// không cần migration, game không cần sửa.
import { NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/admin";
import { getAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/vocab-admin-server";

export const dynamic = "force-dynamic";

const BAN_DURATIONS: Record<string, string> = {
  "24h": "24h",
  "7d": "168h",
  "30d": "720h",
  permanent: "876000h", // ~100 năm = vĩnh viễn
};

function fail(error: string, status = 400) {
  return NextResponse.json({ ok: false, error }, { status });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail("Dữ liệu không hợp lệ.");
  }
  const b = body as Record<string, unknown>;
  const action = typeof b.action === "string" ? b.action : "";

  const admin = getAdminClient();
  const { data: target, error: targetError } = await admin.auth.admin.getUserById(id);
  if (targetError || !target?.user) return fail("Không tìm thấy người chơi này.", 404);
  const targetEmail = target.user.email ?? "";

  const me = await getSessionUser();
  const destructive = ["ban", "delete", "wipe-scores"].includes(action);
  if (destructive && me?.id === id) {
    return fail("Không thể tự ban/xoá chính tài khoản quản trị của mình.");
  }
  if ((action === "ban" || action === "delete") && isAdminEmail(targetEmail)) {
    return fail("Không thể ban/xoá tài khoản quản trị khác.");
  }

  try {
    switch (action) {
      case "ban": {
        const duration = BAN_DURATIONS[String(b.duration ?? "")];
        if (!duration) return fail("Chưa chọn thời hạn ban.");
        const { error } = await admin.auth.admin.updateUserById(id, {
          ban_duration: duration,
        });
        if (error) return fail(`Ban thất bại: ${error.message}`, 500);
        return NextResponse.json({ ok: true, message: `Đã ban ${targetEmail}.` });
      }
      case "unban": {
        const { error } = await admin.auth.admin.updateUserById(id, {
          ban_duration: "none",
        });
        if (error) return fail(`Gỡ ban thất bại: ${error.message}`, 500);
        return NextResponse.json({ ok: true, message: `Đã gỡ ban cho ${targetEmail}.` });
      }
      case "rename": {
        const name = typeof b.displayName === "string" ? b.displayName.trim() : "";
        if (name.length < 1 || name.length > 40) {
          return fail("Tên hiển thị phải từ 1–40 ký tự.");
        }
        const { error } = await admin
          .from("profiles")
          .update({ display_name: name })
          .eq("id", id);
        if (error) return fail(`Đổi tên thất bại: ${error.message}`, 500);
        await admin.from("leaderboard").update({ display_name: name }).eq("user_id", id);
        return NextResponse.json({ ok: true, message: `Đã đổi tên thành “${name}”.` });
      }
      case "hide-name": {
        const hide = b.hide === true;
        const { error } = await admin
          .from("profiles")
          .update({ hide_name: hide })
          .eq("id", id);
        if (error) return fail(`Cập nhật thất bại: ${error.message}`, 500);
        await admin.from("leaderboard").update({ hide_name: hide }).eq("user_id", id);
        return NextResponse.json({
          ok: true,
          message: hide ? "Đã ẩn tên trên bảng xếp hạng." : "Đã hiện lại tên.",
        });
      }
      case "reset-password": {
        if (!targetEmail) return fail("Tài khoản này không có email.");
        const { error } = await admin.auth.resetPasswordForEmail(targetEmail);
        if (error) return fail(`Gửi email thất bại: ${error.message}`, 500);
        return NextResponse.json({
          ok: true,
          message: `Đã gửi email đặt lại mật khẩu tới ${targetEmail}.`,
        });
      }
      case "wipe-scores": {
        // Xoá lịch sử + điểm, giữ tài khoản. Không khôi phục được.
        if (String(b.confirmEmail ?? "").trim().toLowerCase() !== targetEmail.toLowerCase()) {
          return fail("Email xác nhận không khớp. Chưa xoá gì cả.");
        }
        for (const [table, column] of [
          ["game_sessions", "user_id"],
          ["leaderboard", "user_id"],
          ["user_streaks", "user_id"],
        ] as const) {
          const { error } = await admin.from(table).delete().eq(column, id);
          if (error && !/does not exist|Could not find the table/i.test(error.message)) {
            return fail(`Xoá ${table} thất bại: ${error.message}`, 500);
          }
        }
        return NextResponse.json({
          ok: true,
          message: `Đã xoá toàn bộ điểm và lịch sử của ${targetEmail} (tài khoản vẫn còn).`,
        });
      }
      case "delete": {
        // Xoá sạch banh: dữ liệu trước, tài khoản Auth cuối. Không khôi phục.
        if (String(b.confirmEmail ?? "").trim().toLowerCase() !== targetEmail.toLowerCase()) {
          return fail("Email xác nhận không khớp. Chưa xoá gì cả.");
        }
        for (const [table, column] of [
          ["game_sessions", "user_id"],
          ["leaderboard", "user_id"],
          ["user_streaks", "user_id"],
          ["profiles", "id"],
        ] as const) {
          const { error } = await admin.from(table).delete().eq(column, id);
          if (error && !/does not exist|Could not find the table/i.test(error.message)) {
            return fail(
              `Xoá ${table} thất bại: ${error.message}. Tài khoản chưa bị xoá hết — kiểm tra lại.`,
              500,
            );
          }
        }
        const { error } = await admin.auth.admin.deleteUser(id);
        if (error) return fail(`Xoá tài khoản thất bại: ${error.message}`, 500);
        return NextResponse.json({
          ok: true,
          message: `Đã xoá sạch tài khoản ${targetEmail} khỏi hệ thống.`,
        });
      }
      default:
        return fail("Hành động không hợp lệ.");
    }
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Lỗi không xác định.", 500);
  }
}
