# Vocab Shooter — Quản trị

Trang quản trị cho game **Vocab Shooter** (repo game chính: `vocab-shooter`).
Xem tổng quan người chơi, danh sách người chơi, lịch sử phiên chơi và từ vựng
— tất cả đều đọc từ cùng project Supabase của game chính.

> Đây là repo riêng, tách khỏi repo game. Deploy riêng trên Vercel ở domain /
> subdomain riêng (vd: `vocab-shooter-admin.vercel.app`).

## Có gì trong trang quản trị

| Trang                      | Nội dung                                                                                                                                 |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `/admin` (Bảng điều khiển) | Tổng số người chơi, tổng số ván, tổng từ bắt đúng, độ chính xác trung bình; top 10 người chơi theo điểm cao nhất; 20 phiên chơi gần nhất |
| `/admin/nguoi-choi`        | Tất cả người chơi (tên, email, số ván, điểm cao nhất, tổng từ đúng) + ô tìm kiếm theo tên/email                                          |
| `/admin/phien-choi`        | Lịch sử phiên chơi, mới nhất trước, phân trang 20 phiên/trang (`?page=`)                                                                 |
| `/admin/tu-vung`           | Bảng chỉ đọc 120 từ vựng A1–B2, nhóm theo level, có ô tìm kiếm                                                                           |
| `/dang-nhap`               | Đăng nhập quản trị bằng email + mật khẩu (Supabase Auth)                                                                                 |

Trang gốc `/` tự chuyển: đã đăng nhập bằng tài khoản quản trị thì vào
`/admin`, còn lại về `/dang-nhap`.

## Chạy local / Run locally

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # build production (server mode)
```

Kiểm tra chất lượng (đều phải pass trước khi deploy):

```bash
npx tsc --noEmit        # TypeScript strict
npm run lint            # ESLint (next/core-web-vitals + next/typescript)
npx prettier --check .  # Prettier
```

## Cài đặt (làm 1 lần)

1. **Dùng cùng project Supabase với game chính.** Nếu game chính đã chạy
   migration `001_auth_progress.sql` (bảng `profiles` + `game_sessions`) thì
   trang quản trị dùng luôn, không cần chạy thêm gì.
2. **Đặt biến môi trường** (local: tạo file `.env.local` từ `.env.example`;
   Vercel: Settings → Environment Variables):
   - `NEXT_PUBLIC_SUPABASE_URL` — Project URL (Dashboard → Project Settings → API)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — anon public key (cùng chỗ trên)
   - `SUPABASE_SERVICE_ROLE_KEY` — service_role key (cùng chỗ trên).
     **Chỉ ở phía server, không bao giờ dùng trong code trình duyệt.**
   - `ADMIN_EMAILS` — email được quyền quản trị, cách nhau bằng dấu phẩy,
     vd: `ADMIN_EMAILS=admin@vidu.vn,quanly@vidu.vn`.
     Tài khoản đăng nhập bằng Supabase Auth phải có email nằm trong danh sách
     này, nếu không sẽ bị đăng xuất ngay với thông báo không có quyền quản trị.
     Để trống thì không ai đăng nhập được.
   - `NEXT_PUBLIC_SITE_URL` — domain deploy (mặc định `https://vocab-shooter-admin.vercel.app`).
3. **Tạo tài khoản quản trị:** vào Supabase Dashboard → Authentication → Users →
   Add user, tạo user với đúng email trong `ADMIN_EMAILS` (bật/tắt xác nhận
   email tuỳ ý; nếu bật thì tài khoản phải bấm link xác nhận trước khi đăng nhập).

## Deploy

App cần server (middleware làm mới session, service_role key ở phía server)
nên **deploy trên Vercel, không dùng static export**.

1. Tạo repo mới trên GitHub (vd: `vocab-shooter-admin`), push code lên.
2. Import repo lên [Vercel](https://vercel.com/new), framework preset **Next.js**.
3. Thêm 5 biến môi trường ở mục trên rồi deploy.

## Bảo mật — đọc kỹ

- **Service role key BYPASS toàn bộ RLS** (đọc được dữ liệu của mọi user).
  Key này chỉ sống trong biến môi trường server (`SUPABASE_SERVICE_ROLE_KEY`,
  không có tiền tố `NEXT_PUBLIC_`) và chỉ được import trong
  `lib/supabase/admin.ts` — file này chỉ dùng từ Server Components / Route
  Handlers. Không bao giờ đưa key vào code client, ảnh chụp màn hình hay chat.
- **Quyền quản trị = email trong ADMIN_EMAILS.** Kiểm tra ở phía server
  (`/api/admin-check` + `app/admin/layout.tsx`), không kiểm tra ở trình duyệt.
  Tài khoản thường đăng nhập vẫn bị chặn và đăng xuất ngay.
- **Trang quản trị không được index:** toàn site có `robots: noindex, nofollow`
  và nên deploy ở domain/subdomain riêng, không công khai link.
- **Từ vựng chỉ đọc:** trang `/admin/tu-vung` là bản sao (mirror) của
  `vocab-shooter/lib/vocab.ts` trong repo game chính. Thêm/sửa/xoá từ thì sửa
  ở repo game chính rồi copy file `lib/vocab.ts` sang đây.

## Cấu trúc project / Project structure

```
vocab-shooter-admin/
├── app/
│   ├── layout.tsx            # Be Vietnam Pro, lang vi, robots noindex toàn site
│   ├── page.tsx              # / → /admin (nếu là admin) hoặc /dang-nhap
│   ├── globals.css           # Giao diện đại dương: thẻ trắng, nút san hô
│   ├── dang-nhap/page.tsx    # Trang đăng nhập quản trị
│   ├── api/admin-check/route.ts # GET: kiểm tra email có trong ADMIN_EMAILS không
│   └── admin/
│       ├── layout.tsx        # Bảo vệ khu vực /admin + thanh điều hướng
│       ├── page.tsx          # Bảng điều khiển: thống kê + top 10 + 20 phiên mới
│       ├── nguoi-choi/page.tsx # Bảng người chơi + tìm kiếm
│       ├── phien-choi/page.tsx # Bảng phiên chơi, phân trang 20/trang
│       └── tu-vung/page.tsx  # Bảng từ vựng chỉ đọc (mirror)
├── components/
│   ├── AuthForm.tsx          # Form đăng nhập: email + mật khẩu, hiện/ẩn mật khẩu
│   ├── AdminNav.tsx          # Thanh điều hướng + email admin + Đăng xuất
│   ├── AdminError.tsx        # Thẻ trạng thái lỗi / trống
│   ├── PlayersTable.tsx      # Bảng người chơi + tìm kiếm (client)
│   └── VocabTable.tsx        # Bảng từ vựng + tìm kiếm (client)
├── lib/
│   ├── vocab.ts              # 120 từ (bản sao từ repo game chính — chỉ đọc)
│   ├── admin.ts              # Đọc + kiểm tra ADMIN_EMAILS
│   ├── admin-data.ts         # Đọc dữ liệu quản trị (service_role, server-only)
│   ├── format.ts             # Định dạng ngày giờ vi-VN
│   ├── site.ts               # SITE_URL (từ NEXT_PUBLIC_SITE_URL)
│   ├── types.ts              # Kiểu Profile / GameSession / PlayerRow / SessionRow
│   └── supabase/
│       ├── client.ts         # Supabase client cho trình duyệt (anon key)
│       ├── server.ts         # Supabase client cho server (cookies)
│       └── admin.ts          # Supabase client service_role (server-only)
├── middleware.ts             # Làm mới session + chặn khách khỏi /admin/*
├── next.config.mjs           # Không static export — cần server
├── .env.example              # Mẫu biến môi trường (toàn placeholder)
└── README.md
```

Quy ước code: TypeScript strict, ESLint + Prettier, tiếng Việt cho chuỗi hiển
thị. Không dùng Tailwind hay UI framework; không gắn analytics.

## Thư viện / Dependencies

| Thư viện                                                 | Vì sao có                                                                    |
| -------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `next`, `react`, `react-dom`                             | Core: App Router, Metadata API, server + client components                   |
| `@supabase/supabase-js`, `@supabase/ssr`                 | Auth + Postgres qua Supabase (anon key ở client, service_role ở server)      |
| `clsx`                                                   | Ghép class name có điều kiện cho gọn                                         |
| `typescript`, `@types/*` (dev)                           | Type-check strict                                                            |
| `eslint`, `eslint-config-next`, `@eslint/eslintrc` (dev) | Lint (Next 15 dùng FlatCompat vì eslint-config-next@15 chỉ có config legacy) |
| `prettier` (dev)                                         | Format code thống nhất (`npm run format`, `npx prettier --check .`)          |
