// URL gốc của trang quản trị — dùng cho metadata.
// Deploy trên Vercel nên mặc định là domain Vercel của project.
// Khi dùng domain/subdomain riêng, set NEXT_PUBLIC_SITE_URL bằng domain đó
// trong Vercel → Settings → Environment Variables.
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://vocab-shooter-admin.vercel.app";
