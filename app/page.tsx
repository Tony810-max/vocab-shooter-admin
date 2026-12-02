// Trang gốc: admin đã đăng nhập thì vào bảng điều khiển, còn lại về trang
// đăng nhập. (Không có trang chủ công khai — đây là trang quản trị.)
import { redirect } from "next/navigation";
import { isAdminEmail } from "@/lib/admin";
import { getSessionUser } from "@/lib/supabase/server";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user?.email && isAdminEmail(user.email)) {
    redirect("/admin");
  }
  redirect("/dang-nhap");
}
