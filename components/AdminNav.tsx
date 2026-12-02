// Thanh điều hướng khu vực quản trị: các mục + email admin + Đăng xuất.
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";

const NAV_ITEMS = [
  { href: "/admin", label: "Bảng điều khiển", exact: true },
  { href: "/admin/nguoi-choi", label: "Người chơi", exact: false },
  { href: "/admin/phien-choi", label: "Phiên chơi", exact: false },
  { href: "/admin/tu-vung", label: "Từ vựng", exact: false },
];

export default function AdminNav({ email }: { email: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/dang-nhap");
    router.refresh();
  }

  return (
    <header className="admin-nav">
      <div className="admin-nav-inner">
        <Link href="/admin" className="admin-brand">
          Vocab Shooter <span>Quản trị</span>
        </Link>
        <nav aria-label="Điều hướng quản trị">
          <ul>
            {NAV_ITEMS.map((item) => {
              const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={clsx(active && "active")}
                    aria-current={active ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="admin-user">
          <span className="admin-email">{email}</span>
          <button type="button" className="btn btn-ghost" onClick={handleSignOut}>
            Đăng xuất
          </button>
        </div>
      </div>
    </header>
  );
}
