import { fileResponse, readSection } from "@/lib/membership-store";
import { resolvePublic } from "@/lib/memberships";
import { getSupabase } from "@/lib/supabase";
export const dynamic = "force-dynamic";
export async function GET(
  _: Request,
  { params }: { params: { token: string } },
) {
  try {
    const { data } = await getSupabase()
      .from("Page")
      .select("sections")
      .eq("slug", "home")
      .eq("isPublished", true)
      .maybeSingle();
    const marker = data?.sections?.find((s: any) => s.type === "memberships");
    if (marker && !marker.props?.hidden)
      return await fileResponse(
        resolvePublic((await readSection()).content, params.token),
      );
  } catch {}
  return fileResponse();
}
