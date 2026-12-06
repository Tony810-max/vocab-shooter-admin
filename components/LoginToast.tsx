// Toast "Đăng nhập thành công!" hiện 1 lần sau khi từ /dang-nhap chuyển sang
// khu vực /admin (?login=success). Dọn sạch param khỏi URL để F5 không hiện lại.
"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Toast from "@/components/Toast";

export default function LoginToast() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (searchParams.get("login") !== "success") return;
    setShow(true);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("login");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    // Chỉ chạy khi param login=success xuất hiện.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  if (!show) return null;
  return <Toast kind="success" message="Đăng nhập thành công!" onClose={() => setShow(false)} />;
}
