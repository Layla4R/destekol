import { entraCookieOptions, entraTransactionCookie, getEntraAdminConfig } from "@/lib/admin-auth-config";
import { startEntraAdminLogin } from "@/lib/admin-entra";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    const config = getEntraAdminConfig(req.headers.get("host"));
    if (config && req.headers.get("origin") === config.origin && process.env.ADMIN_ENTRA_CLIENT_SECRET) {
        const { url, transaction, maxAge } = await startEntraAdminLogin(config);
        const response = NextResponse.redirect(url, { status: 303, headers: { "Cache-Control": "no-store" } });
        response.cookies.set(entraTransactionCookie, transaction, { ...entraCookieOptions, sameSite: "none", maxAge });
        return response;
    }
    return new NextResponse(null, {
        status: 303,
        headers: { Location: "/admin/login?microsoft=unavailable", "Cache-Control": "no-store" },
    });
}
