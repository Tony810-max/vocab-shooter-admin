// Lịch sử hoạt động khách đã đăng nhập (bảng user_activity, migration 016).
import { getAdminClient } from "@/lib/supabase/admin";

export interface ActivityRow {
  id: number; user_id: string; user_email: string | null;
  display_name: string | null; action: string; detail: string | null;
  created_at: string;
}
export interface ActivityPage {
  rows: ActivityRow[]; total: number; page: number; pageSize: number;
  migrationNeeded: boolean;
}

export async function getActivityPage(opts: {
  page: number; q?: string; action?: string; days?: number;
}): Promise<ActivityPage> {
  const pageSize = 30;
  const page = Math.max(1, opts.page);
  const client = getAdminClient();
  let query = client.from("user_activity")
    .select("id,user_id,user_email,display_name,action,detail,created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (opts.action) query = query.eq("action", opts.action);
  if (opts.days && opts.days > 0)
    query = query.gte("created_at", new Date(Date.now() - opts.days * 864e5).toISOString());
  if (opts.q) {
    const q = opts.q.replace(/[%_,()]/g, " ").trim();
    if (q) query = query.or(`user_email.ilike.%${q}%,display_name.ilike.%${q}%,detail.ilike.%${q}%`);
  }
  const { data, error, count } = await query;
  if (error) {
    const msg = `${error.code ?? ""} ${error.message ?? ""}`;
    if (/PGRST205|42P01|Could not find the table|does not exist/.test(msg))
      return { rows: [], total: 0, page, pageSize, migrationNeeded: true };
    throw new Error(msg);
  }
  return { rows: (data ?? []) as ActivityRow[], total: count ?? 0, page, pageSize, migrationNeeded: false };
}
