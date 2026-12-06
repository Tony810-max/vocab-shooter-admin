// Form đăng nhập quản trị: email + mật khẩu.
//
// Luồng: đăng nhập bằng Supabase Auth (browser client) → gọi route
// /api/admin-check để kiểm tra email có trong danh sách ADMIN_EMAILS không
// (kiểm tra ở phía server). Nếu không phải admin thì đăng xuất ngay và báo
// lỗi — tài khoản thường không bao giờ thấy được nội dung trang quản trị.
//
// Khi mount, form đăng xuất mọi session còn sót (vd: tài khoản thường vừa bị
// trang /admin đẩy về) để form luôn ở trạng thái sạch.
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import Toast from "@/components/Toast";

function translateAuthError(message: string): string {
  if (message.includes("Invalid login credentials")) {
    return "Email hoặc mật khẩu không đúng. Vui lòng thử lại.";
  }
  if (message.includes("Email not confirmed")) {
    return "Tài khoản chưa xác nhận email. Kiểm tra hộp thư rồi bấm link xác nhận.";
  }
  if (message.toLowerCase().includes("fetch") || message.toLowerCase().includes("network")) {
    return "Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.";
  }
  return "Đăng nhập thất bại. Vui lòng thử lại.";
}

export default function AuthForm({ initialError, next }: { initialError?: string; next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(initialError ?? "");
  const [busy, setBusy] = useState(false);
  // Toast hiển thị cùng nội dung với lỗi inline (tự tắt sau 6s); lỗi do bị
  // đẩy về từ /admin (initialError) cũng hiện toast ngay khi mở trang.
  const [toast, setToast] = useState<{ kind: "success" | "error"; message: string } | null>(
    initialError ? { kind: "error", message: initialError } : null,
  );

  // Mọi lỗi đăng nhập đều hiện cả 2 chỗ: dòng lỗi trong form (cố định) và
  // toast ở đầu trang (nổi bật, tự tắt).
  function fail(message: string) {
    setError(message);
    setToast({ kind: "error", message });
  }

  // Dọn session còn sót của lần đăng nhập trước (vd: tài khoản thường).
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.signOut().catch(() => {
      // Không có session thì signOut cũng không sao.
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setToast(null);
    if (!email.trim() || !password) {
      fail("Vui lòng nhập email và mật khẩu.");
      return;
    }
    // Chưa cấu hình Supabase trong bản deploy (biến môi trường chưa set ở
    // Vercel) thì signIn sẽ chỉ fail với lỗi fetch khó hiểu — báo rõ luôn để
    // người quản trị biết phải set env rồi deploy lại, thay vì báo lỗi mạng.
    if (!isSupabaseConfigured()) {
      fail(
        "Trang quản trị chưa cấu hình Supabase. Cần set NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY trong Vercel rồi deploy lại.",
      );
      return;
    }
    setBusy(true);
    const supabase = createClient();
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        fail(translateAuthError(signInError.message));
        return;
      }
      // Kiểm tra quyền quản trị ở phía server (ADMIN_EMAILS).
      const res = await fetch("/api/admin-check");
      const check = (await res.json()) as { ok: boolean; error?: string };
      if (!check.ok) {
        await supabase.auth.signOut();
        if (check.error === "not-configured") {
          fail("Chưa cấu hình danh sách quản trị (ADMIN_EMAILS).");
        } else {
          fail("Tài khoản này không có quyền quản trị.");
        }
        return;
      }
      // Đăng nhập thành công: sang trang quản trị kèm cờ login=success để
      // LoginToast hiện toast xanh "Đăng nhập thành công!".
      const target = next && next.startsWith("/") ? next : "/admin";
      const sep = target.includes("?") ? "&" : "?";
      router.push(`${target}${sep}login=success`);
      router.refresh();
    } catch {
      fail("Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-card" onSubmit={handleSubmit}>
      {toast ? (
        <Toast kind={toast.kind} message={toast.message} onClose={() => setToast(null)} />
      ) : null}
      <h2>Đăng nhập quản trị</h2>
      <p className="auth-sub">Chỉ tài khoản trong danh sách quản trị mới vào được.</p>

      {error ? (
        <p className="auth-error" role="alert">
          {error}
        </p>
      ) : null}

      <label className="auth-field">
        Email
        <input
          type="email"
          autoComplete="email"
          placeholder="admin@vidu.vn"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={busy}
        />
      </label>

      <label className="auth-field">
        Mật khẩu
        <span className="password-wrap">
          <input
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={busy}
          />
          <button
            type="button"
            className="password-toggle"
            onClick={() => setShowPassword((v) => !v)}
            disabled={busy}
            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          >
            {showPassword ? "Ẩn" : "Hiện"}
          </button>
        </span>
      </label>

      <button type="submit" className="btn btn-coral btn-big" disabled={busy}>
        {busy ? "Đang đăng nhập…" : "Đăng nhập"}
      </button>
    </form>
  );
}
