// Supabase client cho trình duyệt (dùng trong Client Components).
// Chỉ dùng anon key — mọi thao tác đều bị giới hạn bởi RLS.
// KHÔNG dùng service_role key ở đây (và không ở đâu trong app ngoài
// lib/supabase/admin.ts, chỉ chạy ở phía server).
import { createBrowserClient } from "@supabase/ssr";

export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder";

/** Đã cấu hình Supabase thật hay vẫn đang dùng placeholder? */
export function isSupabaseConfigured(): boolean {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  return (
    url.startsWith("https://") &&
    !url.includes("placeholder") &&
    key.length > 10 &&
    key !== "placeholder"
  );
}

export function createClient() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
