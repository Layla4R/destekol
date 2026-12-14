import {
  accessErrorResponse,
  requireRoutePermission,
} from "@/lib/admin-access";
import { fileResponse, readSection, saveSection } from "@/lib/membership-store";
import { allFiles } from "@/lib/memberships";
import { InvalidMembership } from "@/lib/membership-validation";
import { getSupabase } from "@/lib/supabase";
import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
export async function GET(req: Request) {
  try {
    await requireRoutePermission(req);
    const row = await readSection();
    const q = new URL(req.url).searchParams;
    const key = q.get("file");
    if (key)
      return fileResponse(
        allFiles(row.content).includes(key) ? key : undefined,
        q.has("download"),
      );
    const { data } = await getSupabase()
      .from("Page")
      .select("id,sections")
      .eq("slug", "home")
      .maybeSingle();
    const marker = data?.sections?.find((s: any) => s.type === "memberships");
    return json({
      ...row,
      pageId: data?.id,
      placed: !!marker && !marker.props?.hidden,
    });
  } catch (e) {
    return accessErrorResponse(e);
  }
}
export async function PUT(req: Request) {
  try {
    const user = await requireRoutePermission(req);
    const origin = req.headers.get("origin");
    if (
      !origin ||
      new URL(origin).host !== req.headers.get("host") ||
      req.headers.get("x-membership-editor") !== "1"
    )
      return json({ error: "Forbidden" }, 403);
    if (Number(req.headers.get("content-length")) > 12 * 1024 * 1024)
      return json({ error: "احفظ المرفقات على دفعات أصغر" }, 413);
    const saved = await saveSection(await req.formData(), user.id);
    return saved
      ? json(saved)
      : json(
          { error: "تم تعديل القسم في جلسة أخرى. أعد التحميل قبل الحفظ." },
          409,
        );
  } catch (e) {
    if (e instanceof InvalidMembership || e instanceof SyntaxError)
      return json({ error: e.message || "بيانات غير صالحة" }, 400);
    return accessErrorResponse(e);
  }
}
