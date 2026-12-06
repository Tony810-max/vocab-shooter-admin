// Toast "Đã đăng xuất." hiện 1 lần sau khi từ khu vực /admin đăng xuất
// (?logout=1). Dọn sạch param khỏi URL để F5 không hiện lại.
"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Toast from "@/components/Toast";

export default function LogoutToast() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (searchParams.get("logout") !== "1") return;
    setShow(true);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("logout");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    // Chỉ chạy khi param logout=1 xuất hiện.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  if (!show) return null;
  return <Toast kind="success" message="Đã đăng xuất." onClose={() => setShow(false)} />;
}
