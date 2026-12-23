import { requireRoutePermission, accessErrorResponse } from "@/lib/admin-access";
import { translateCampaignBatch } from "@/lib/campaign-translation";
import { LOCALES } from "@/lib/locales";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 30;

export async function POST(req: NextRequest) {
    try {
        await requireRoutePermission(req);
    } catch (error) { return accessErrorResponse(error); }

    const { sections, targetLang } = await req.json().catch(() => null) ?? {};
    if (!LOCALES.includes(targetLang) || !Array.isArray(sections) || !sections.length || sections.length > 6 ||
        sections.some(s => typeof s !== "string" || !s.trim() || s.length > 700)) {
        return NextResponse.json({ error: "Invalid campaign translation request." }, { status: 400 });
    }
    try {
        return NextResponse.json({ sections: await translateCampaignBatch(sections, targetLang, req.signal) });
    } catch {
        return NextResponse.json({ error: "تعذّرت الترجمة التلقائية. بقي النص كما هو. أعد المحاولة أو أدخل الترجمة يدوياً." }, { status: 502 });
    }
}
