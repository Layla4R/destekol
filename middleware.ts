import { getSessionSecret } from "./lib/session-secret";
import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { siteForHost, isSiteSession, type SiteId } from "./lib/tenant";
import { getKitLocale, LANGUAGE_COOKIE } from "./lib/kit-config";
import { adminAuthMode, entraAdminCookie, getEntraAdminConfig, legacyAdminCookie, legacyAdminEnabled, openEntraCookie } from "./lib/admin-auth-config";
const LOCALES = ["ar", "en", "fr", "tr"];
async function verifyAdminToken(req: NextRequest, site: SiteId, host: string): Promise<boolean> {
    try {
        const entraToken = req.cookies.get(entraAdminCookie)?.value;
        const mode = adminAuthMode();
        if ((mode === "pilot" || mode === "entra") && entraToken) {
            const config = getEntraAdminConfig(host);
            if (!config) return false;
            const payload = await openEntraCookie(config, "session", entraToken);
            return typeof payload.sub === "string" && typeof payload.oid === "string";
        }
        if (!legacyAdminEnabled()) return false;
        const bearer = req.headers.get("authorization");
        const token = req.cookies.get(legacyAdminCookie)?.value || (bearer?.startsWith("Bearer ") ? bearer.slice(7) : null);
        if (!token) return false;
        const { payload } = await jwtVerify(token, getSessionSecret(), { algorithms: ["HS256"], requiredClaims: ["exp"] });
        return isSiteSession(payload, site) && ["ADMIN", "EDITOR", "VIEWER", "FINANCE", "COMPLAINTS"].includes(payload.role as string);
    }
    catch {
        return false;
    }
}
export async function middleware(req: NextRequest) {
    const { pathname } = req.nextUrl;
    const host = req.headers.get("host") || "";
    // ── تحديد اللغة الافتراضية حسب الدومين ─────────────────────
    let site;
    try {
        site = siteForHost(host, undefined);
    }
    catch {
        return new NextResponse("Site host not configured", { status: 421 });
    }
    const defaultLocale = "tr";
    const requestHeaders = new Headers(req.headers);
    const locale = pathname === "/kit" ? getKitLocale(req.cookies.get(LANGUAGE_COOKIE)?.value)
        : LOCALES.find(l => pathname === `/${l}` || pathname.startsWith(`/${l}/`))
        || (pathname.startsWith("/admin") ? "ar" : defaultLocale);
    requestHeaders.set("x-app-locale", locale);
    // Always overwrite client-supplied values with the actual route.
    requestHeaders.set("x-admin-path", pathname);
    // ── 1. Admin route protection ──────────────────────────────
    if (pathname.startsWith("/admin") && !["/admin/login", "/admin/accept-invite"].includes(pathname)) {
        if (!(await verifyAdminToken(req, site.id, host))) {
            const loginUrl = req.nextUrl.clone();
            loginUrl.pathname = "/admin/login";
            loginUrl.searchParams.set("next", pathname);
            return NextResponse.redirect(loginUrl);
        }
        return NextResponse.next({ request: { headers: requestHeaders } });
    }
    // The OIDC form POST is cross-site and protected by its own state and transaction cookie.
    if (pathname.startsWith("/api/admin/") && pathname !== "/api/admin/auth/microsoft/callback" &&
        !["GET", "HEAD", "OPTIONS"].includes(req.method) && adminAuthMode() !== "legacy" &&
        req.cookies.has(entraAdminCookie)) {
        const config = getEntraAdminConfig(host);
        if (!config || req.headers.get("origin") !== config.origin) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: { "Cache-Control": "no-store" } });
        }
    }
    // ── 2. Skip API, static, _next ──────────────────────────────
    if (pathname.startsWith("/api") ||
        pathname === "/kit" ||
        pathname.startsWith("/_next") ||
        pathname.startsWith("/admin") ||
        pathname.includes(".")) {
        return NextResponse.next({ request: { headers: requestHeaders } });
    }
    // ── 3. i18n — Check if path already has a locale prefix ─────
    const hasLocale = LOCALES.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
    if (hasLocale)
        return NextResponse.next({ request: { headers: requestHeaders } });
    // ── 4. Unprefixed URLs -> Rewrite internally to domain default locale ──
    const url = req.nextUrl.clone();
    url.pathname = `/${defaultLocale}${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url, { request: { headers: requestHeaders } });
}
export const config = {
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico|brand/|icons/).*)",
    ],
};
