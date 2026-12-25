import { adminAuthMode, entraAdminCookie, getEntraAdminConfig } from "@/lib/admin-auth-config";
import { clearAdminSession } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
export async function POST(req: NextRequest) {
    if (adminAuthMode() !== "legacy" && req.cookies.has(entraAdminCookie)) {
        const config = getEntraAdminConfig(req.headers.get("host"));
        if (!config || req.headers.get("origin") !== config.origin) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: { "Cache-Control": "no-store" } });
        }
    }
    clearAdminSession();
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
