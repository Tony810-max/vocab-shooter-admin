// Supabase client cho Server Components / Route Handlers.
// Dùng cookies của Next.js để đọc + làm mới session.
// Không throw khi biến môi trường thiếu: dùng placeholder để build không vỡ
// (mọi lần gọi getUser() lúc đó sẽ trả về user null sau khi fetch lỗi).
// KHÔNG dùng service_role key — mọi truy vấn đều chạy với quyền của user
// đang đăng nhập và bị giới hạn bởi RLS.
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // setAll được gọi từ Server Component: không set được cookie ở đó,
          // middleware sẽ lo làm mới session (xem middleware.ts).
        }
      },
    },
  });
}

/**
 * Lấy user đang đăng nhập (đã xác thực qua Supabase Auth).
 * Trả về null khi chưa đăng nhập HOẶC khi Supabase chưa cấu hình / lỗi mạng
 * (vd: lúc build với env placeholder) — không bao giờ throw.
 */
export async function getSessionUser() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user;
  } catch {
    return null;
  }
}
