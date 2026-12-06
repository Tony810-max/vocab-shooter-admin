import { Suspense } from "react";
import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import LogoutToast from "@/components/LogoutToast";
import { isAdminEmail } from "@/lib/admin";
import { getSessionUser } from "@/lib/supabase/server";

export const metadata = {
  title: "Đăng nhập quản trị — Vocab Shooter",
  description: "Đăng nhập trang quản trị Vocab Shooter.",
};

// Lỗi hiển thị sẵn khi bị đẩy về từ khu vực /admin (vd: tài khoản thường).
const ERROR_MESSAGES: Record<string, string> = {
  "not-admin": "Tài khoản này không có quyền quản trị.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const params = await searchParams;
  const user = await getSessionUser();
  // Đã đăng nhập bằng tài khoản quản trị thì vào thẳng bảng điều khiển.
  if (user?.email && isAdminEmail(user.email)) {
    redirect(params.next && params.next.startsWith("/") ? params.next : "/admin");
  }
  const initialError = params.error ? ERROR_MESSAGES[params.error] : undefined;

  return (
    <main className="login-page">
      <Suspense fallback={null}>
        <LogoutToast />
      </Suspense>
      <div className="login-wrap">
        <div className="login-brand">
          <h1>Vocab Shooter</h1>
          <p>Trang quản trị — xem người chơi, phiên chơi và từ vựng.</p>
        </div>
        <AuthForm initialError={initialError} next={params.next} />
        <p className="login-foot">
          Dành cho quản trị viên. Nếu bạn là người chơi, về trang game chính để chơi.
        </p>
      </div>
    </main>
  );
}
