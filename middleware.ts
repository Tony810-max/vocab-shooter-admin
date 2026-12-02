// Middleware: làm mới session Supabase trên mọi request (pattern chuẩn của
// @supabase/ssr) để cookie auth không hết hạn giữa chừng.
//
// Ngoài ra bảo vệ khu vực /admin: chưa đăng nhập thì chuyển sang /dang-nhap
// (kèm ?next=<đường dẫn> để đăng nhập xong quay lại). Các trang /admin cũng
// tự kiểm tra lại quyền quản trị ở phía server (xem app/admin/layout.tsx),
// đây chỉ là lớp bảo vệ ngoài.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder",
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getUser() xác thực session với Supabase Auth; lỗi mạng / chưa cấu hình
  // thì coi như chưa đăng nhập (không throw).
  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    user = null;
  }

  if (!user && request.nextUrl.pathname.startsWith("/admin")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dang-nhap";
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    // Mọi route trừ file tĩnh (ảnh, _next/*, favicon...).
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
