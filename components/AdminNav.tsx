// Sidebar trái khu vực quản trị: logo, các mục, email admin + Đăng xuất.
// Trên mobile (<900px) sidebar thu thành ngăn kéo, mở bằng nút ☰ ở góc trái.
"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";

const NAV_ITEMS = [
  { href: "/admin", label: "Bảng điều khiển", icon: "📊", exact: true },
  { href: "/admin/nguoi-choi", label: "Người chơi", icon: "👥", exact: false },
  { href: "/admin/phien-choi", label: "Phiên chơi", icon: "🎮", exact: false },
  { href: "/admin/lich-su-hoat-dong", label: "Lịch sử hoạt động", icon: "🕘", exact: false },
  { href: "/admin/tu-vung", label: "Từ vựng", icon: "📚", exact: false },
];

export default function AdminNav({ email }: { email: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    // Về trang đăng nhập kèm cờ logout=1 để hiện toast "Đã đăng xuất."
    router.push("/dang-nhap?logout=1");
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        className="mobile-menu-btn"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Đóng menu" : "Mở menu"}
        aria-expanded={open}
      >
        {open ? "✕" : "☰"}
      </button>
      {open ? (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Đóng menu"
          onClick={() => setOpen(false)}
        />
      ) : null}
      <aside className={clsx("admin-sidebar", open && "open")} aria-label="Điều hướng quản trị">
        <Link href="/admin" className="sidebar-brand" onClick={() => setOpen(false)}>
          <span className="sidebar-brand-icon" aria-hidden="true">
            🐠
          </span>
          <span>
            Vocab Shooter
            <small>Quản trị</small>
          </span>
        </Link>
        <nav>
          <ul>
            {NAV_ITEMS.map((item) => {
              const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={clsx(active && "active")}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    <span className="sidebar-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="sidebar-user">
          <span className="sidebar-email" title={email}>
            {email}
          </span>
          <button type="button" className="btn btn-ghost sidebar-logout" onClick={handleSignOut}>
            Đăng xuất
          </button>
        </div>
      </aside>
    </>
  );
}
