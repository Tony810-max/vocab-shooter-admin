import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";

// Font tiếng Việt (next/font, display:swap): tải ở build-time, không <link> ngoài.
const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "700", "800"],
  display: "swap",
});

// Trang quản trị KHÔNG được index: robots noindex + nofollow toàn site.
export const metadata: Metadata = {
  metadataBase: new URL("https://vocab-shooter-admin.vercel.app"),
  title: {
    default: "Vocab Shooter — Quản trị",
    template: "%s | Vocab Shooter — Quản trị",
  },
  description: "Trang quản trị Vocab Shooter: xem người chơi, phiên chơi và từ vựng.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className={beVietnamPro.className}>{children}</body>
    </html>
  );
}
