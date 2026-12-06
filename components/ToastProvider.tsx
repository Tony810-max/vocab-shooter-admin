// Toast dùng chung cho khu vực quản trị: bất kỳ component client nào trong
// /admin cũng gọi useToast() để báo thành công / thất bại sau một thao tác
// (sao chép, làm mới dữ liệu, ...). Toast xếp chồng ở đầu trang, tự tắt
// sau 6 giây (theo Toast), tối đa giữ 3 cái mới nhất.
"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import Toast from "@/components/Toast";

export type ToastKind = "success" | "error" | "info";

const ToastContext = createContext<(kind: ToastKind, message: string) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const show = useCallback((kind: ToastKind, message: string) => {
    const id = ++idRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, kind, message }]);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toasts.length > 0 ? (
        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => (
            <Toast key={t.id} kind={t.kind} message={t.message} onClose={() => dismiss(t.id)} />
          ))}
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}
