import { entraAdminCookie, entraCookieOptions, entraTransactionCookie, getEntraAdminConfig, legacyAdminCookie, sealEntraCookie } from "@/lib/admin-auth-config";
import { finishEntraAdminLogin, mappedAdminId } from "@/lib/admin-entra";
import { adminLanding } from "@/lib/admin-policy";
import { getEligibleAdmin } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";

function redirect(path: string) {
    const response = new NextResponse(null, {
        status: 303,
        headers: { Location: path, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
    response.cookies.set(entraTransactionCookie, "", { ...entraCookieOptions, sameSite: "none", maxAge: 0 });
    return response;
}

export async function POST(req: NextRequest) {
    const config = getEntraAdminConfig(req.headers.get("host"));
    const transaction = req.cookies.get(entraTransactionCookie)?.value;
    const contentType = req.headers.get("content-type")?.split(";")[0].trim();
    if (!config || !transaction || contentType !== "application/x-www-form-urlencoded") {
        return redirect("/admin/login?microsoft=failed");
    }
    try {
        const { objectId, expires } = await finishEntraAdminLogin(config, new URLSearchParams(await req.text()), transaction);
        const id = mappedAdminId(objectId);
        const user = id ? await getEligibleAdmin("id", id) : null;
        if (!user) return redirect("/admin/login?microsoft=denied");
        const session = await sealEntraCookie(config, "session", { sub: user.id, oid: objectId }, expires);
        const response = redirect(adminLanding(user));
        response.cookies.set(legacyAdminCookie, "", { path: "/", maxAge: 0 });
        response.cookies.set(entraAdminCookie, session, {
            ...entraCookieOptions, sameSite: "lax", expires: new Date(expires * 1000),
        });
        return response;
    } catch {
        return redirect("/admin/login?microsoft=failed");
    }
}
