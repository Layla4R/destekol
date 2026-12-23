import { requireRoutePermission, accessErrorResponse } from "@/lib/admin-access";
import { LOCALES, type Locale } from "@/lib/locales";
import { getSupabase } from "@/lib/supabase";
import { revalidatePath } from "next/cache";
import { NextRequest,NextResponse } from "next/server";
function refreshCampaigns(locale: Locale) {
    for (const path of ["", "/campaigns", "/donate"])
        revalidatePath("/" + locale + path);
    revalidatePath("/[locale]/campaigns/[slug]", "page");
    revalidatePath("/[locale]/news/[slug]", "page");
}
export async function GET(req: NextRequest) {
    try {
        await requireRoutePermission(req);
    }
    catch(error) { return accessErrorResponse(error); }
    const url = new URL(req.url);
    const campaignId = url.searchParams.get("campaignId");
    const locale = url.searchParams.get("locale");
    if (!campaignId || !LOCALES.includes(locale as Locale))
        return NextResponse.json({ error: "Missing params" }, { status: 400 });
    const supabase = getSupabase();
    const { data, error } = await supabase.from("CampaignTranslation").select("campaignId, locale, title, summary, description").eq("campaignId", campaignId).eq("locale", locale).maybeSingle();
    if (error) return NextResponse.json({ error: "Could not load translation" }, { status: 500 });
    return NextResponse.json({ translation: data || null });
}
export async function POST(req: NextRequest) {
    try {
        await requireRoutePermission(req);
    }
    catch(error) { return accessErrorResponse(error); }
    const { campaignId, locale, title, summary, description } = await req.json().catch(() => null) ?? {};
    if (typeof campaignId !== "string" || !campaignId || !LOCALES.includes(locale) ||
        typeof title !== "string" || !title.trim() || [summary, description].some(value => value != null && typeof value !== "string"))
        return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    const supabase = getSupabase();
    const { data, error } = await supabase.from("CampaignTranslation").upsert({ campaignId, locale, title: title.trim(), summary: summary?.trim() || "", description: description?.trim() || "",
        updatedAt: new Date().toISOString() }, { onConflict: "campaignId,locale" }).select("campaignId, locale, title, summary, description").single();
    if (error)
        return NextResponse.json({ error: "Could not save translation" }, { status: 500 });
    refreshCampaigns(locale);
    return NextResponse.json({ translation: data });
}
export async function DELETE(req: NextRequest) {
    try {
        await requireRoutePermission(req);
    }
    catch(error) { return accessErrorResponse(error); }
    const { campaignId, locale } = await req.json().catch(() => null) ?? {};
    const supabase = getSupabase();
    if (typeof campaignId !== "string" || !campaignId || !LOCALES.includes(locale))
        return NextResponse.json({ error: "Invalid translation" }, { status: 400 });
    const { error } = await supabase.from("CampaignTranslation").delete().eq("campaignId", campaignId).eq("locale", locale);
    if (error) return NextResponse.json({ error: "Could not delete translation" }, { status: 500 });
    refreshCampaigns(locale);
    return NextResponse.json({ ok: true });
}
