// Layout khu vực /admin: bảo vệ ở phía server + sidebar trái + toast dùng chung.
//
// - Chưa đăng nhập → về /dang-nhap (middleware đã chặn ở ngoài, đây là lớp
//   kiểm tra thứ hai).
// - Đã đăng nhập nhưng email không nằm trong ADMIN_EMAILS → về /dang-nhap
//   kèm lỗi (tài khoản thường không bao giờ thấy được nội dung admin).
import { Suspense } from "react";
import { redirect } from "next/navigation";
import AdminNav from "@/components/AdminNav";
import LoginToast from "@/components/LoginToast";
import QueryProvider from "@/components/QueryProvider";
import ToastProvider from "@/components/ToastProvider";
import { isAdminEmail } from "@/lib/admin";
import { getSessionUser } from "@/lib/supabase/server";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/dang-nhap?next=/admin");
  }
  if (!user.email || !isAdminEmail(user.email)) {
    redirect("/dang-nhap?error=not-admin");
  }
  return (
    <div className="admin-shell">
      <QueryProvider>
        <ToastProvider>
          <Suspense fallback={null}>
            <LoginToast />
          </Suspense>
          <AdminNav email={user.email} />
          <main className="admin-main">
            <div className="admin-content">{children}</div>
          </main>
        </ToastProvider>
      </QueryProvider>
    </div>
  );
}
