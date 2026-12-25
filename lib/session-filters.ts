// Logic bộ lọc phiên chơi thuần (không "use client"): trang máy chủ
// /admin/phien-choi gọi sessionFiltersFromParams nên phải nằm ngoài tệp
// client, nếu không Next ném lỗi runtime khi render phía máy chủ.
import type { SessionRow } from "@/lib/types";
import { vnWindowStartMs } from "@/lib/format";

export interface SessionFilters {
  mode: string; // "" = mọi chế độ
  level: string; // "" = mọi level
  who: string; // "" | "guest" | "registered"
  status: string; // "" | "finished" | "playing"
  device: string; // "" | "mobile" | "desktop"
  range: string; // "all" | "7" | "14" | "30"
  q: string; // tìm theo tên người chơi
}

export const EMPTY_SESSION_FILTERS: SessionFilters = {
  mode: "", level: "", who: "", status: "", device: "", range: "all", q: "",
};

export function sessionFiltersFromParams(params: URLSearchParams): SessionFilters {
  const pick = (key: keyof SessionFilters) =>
    params.get(key) ?? EMPTY_SESSION_FILTERS[key];
  return {
    mode: pick("mode"), level: pick("level"), who: pick("who"),
    status: pick("status"), device: pick("device"),
    range: ["7", "14", "30"].includes(pick("range")) ? pick("range") : "all",
    q: pick("q"),
  };
}

export function sessionFilterParams(f: SessionFilters): URLSearchParams {
  const params = new URLSearchParams();
  (Object.keys(EMPTY_SESSION_FILTERS) as (keyof SessionFilters)[]).forEach((k) => {
    if (f[k] !== EMPTY_SESSION_FILTERS[k]) params.set(k, f[k]);
  });
  return params;
}

export function hasSessionFilters(f: SessionFilters): boolean {
  return (Object.keys(EMPTY_SESSION_FILTERS) as (keyof SessionFilters)[]).some(
    (k) => f[k] !== EMPTY_SESSION_FILTERS[k],
  );
}

/** Phiên có khớp bộ lọc không; `ignore` = bỏ qua một chiều lọc (cross-filter). */
export function sessionMatches(
  s: SessionRow,
  f: SessionFilters,
  ignore?: keyof SessionFilters,
): boolean {
  if (ignore !== "mode" && f.mode && s.mode !== f.mode) return false;
  if (ignore !== "level" && f.level && String(s.level) !== f.level) return false;
  if (f.who === "guest" && !s.isGuest) return false;
  if (f.who === "registered" && s.isGuest) return false;
  if (f.status && (s.status ?? "finished") !== f.status) return false;
  if (f.device && s.device?.type !== f.device) return false;
  if (f.range !== "all" && +new Date(s.playedAt) < vnWindowStartMs(Number(f.range))) return false;
  if (f.q && !s.playerName.toLowerCase().includes(f.q.trim().toLowerCase())) return false;
  return true;
}

