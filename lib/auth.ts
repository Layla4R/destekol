import { SignJWT,jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { getRequestSite } from "./request-site";
import { getSessionSecret } from "./session-secret";
import { getSupabase } from "./supabase";
import { isSiteSession } from "./tenant";
import { adminAuthMode, entraAdminCookie, entraCookieOptions, entraTransactionCookie, getEntraAdminConfig, legacyAdminCookie, legacyAdminEnabled, openEntraCookie } from "./admin-auth-config";
import { mappedAdminId } from "./admin-entra";

const adminRoles = ["ADMIN", "EDITOR", "VIEWER", "FINANCE", "COMPLAINTS"];

export async function getEligibleAdmin(field: "id" | "email", value: string) {
    const { data: user, error } = await getSupabase().from("User")
        .select("id, email, role, isStaff, permissions, accessExpiresAt").eq(field, value).maybeSingle();
    if (error || !user || !(user.role === "ADMIN" || user.isStaff === true) || !adminRoles.includes(user.role)) return null;
    if (user.accessExpiresAt && !(Date.parse(user.accessExpiresAt) > Date.now())) return null;
    return { id: user.id as string, email: user.email as string, role: user.role as string, isStaff: user.isStaff === true, permissions: Array.isArray(user.permissions) ? user.permissions as string[] : [], site: getRequestSite().id };
}

export async function createAdminSession(email: string, role = "ADMIN"): Promise<string> {
    const token = await new SignJWT({ email, role, site: getRequestSite().id })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("7d")
        .sign(getSessionSecret());
    const isProd = process.env.NODE_ENV === "production";
    const jar = cookies();
    jar.set(entraAdminCookie, "", { ...entraCookieOptions, sameSite: "lax", maxAge: 0 });
    jar.set(legacyAdminCookie, token, {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "strict" : "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
    });
    return token;
}
export function clearAdminSession() {
    const jar = cookies();
    jar.delete(legacyAdminCookie);
    jar.set(entraAdminCookie, "", { ...entraCookieOptions, sameSite: "lax", maxAge: 0 });
    jar.set(entraTransactionCookie, "", { ...entraCookieOptions, sameSite: "none", maxAge: 0 });
}
export async function getAdminSession(req?: {
    method?: string;
    headers: {
        get: (k: string) => string | null;
    };
}) {
    try {
        const jar = cookies();
        const entraToken = jar.get(entraAdminCookie)?.value;
        const mode = adminAuthMode();
        if ((mode === "pilot" || mode === "entra") && entraToken) {
            const requestHeaders = headers();
            const config = getEntraAdminConfig(requestHeaders.get("host"));
            if (!config) return null;
            const origin = requestHeaders.get("origin");
            const mutation = req?.method && !["GET", "HEAD", "OPTIONS"].includes(req.method);
            if ((origin !== null || mutation) && origin !== config.origin) return null;
            const { sub, oid } = await openEntraCookie(config, "session", entraToken);
            if (typeof sub !== "string" || typeof oid !== "string" || mappedAdminId(oid) !== sub) return null;
            return await getEligibleAdmin("id", sub);
        }
        if (!legacyAdminEnabled()) return null;
        const bearer = req?.headers.get("authorization");
        const token = jar.get(legacyAdminCookie)?.value || (bearer?.startsWith("Bearer ") ? bearer.slice(7) : null);
        if (!token) return null;
        const { payload } = await jwtVerify(token, getSessionSecret(), { algorithms: ["HS256"], requiredClaims: ["exp"] });
        if (!isSiteSession(payload, getRequestSite().id) || typeof payload.email !== "string")
            return null;
        return await getEligibleAdmin("email", payload.email);
    }
    catch {
        return null;
    }
}
export async function requireAdmin(req?: {
    headers: {
        get: (k: string) => string | null;
    };
}) {
    const route = headers().get("x-admin-path");
    if (!req && route?.startsWith("/admin") && !["/admin/login","/admin/accept-invite"].includes(route)) return (await import("./admin-access")).requirePagePermission(route);
    const session = await getAdminSession(req);
    // Allow ADMIN role OR any authenticated session (staff with EDITOR/VIEWER checked separately via permissions)
    if (!session || !["ADMIN", "EDITOR", "VIEWER", "FINANCE", "COMPLAINTS"].includes(session.role)) {
        throw new Error("UNAUTHORIZED");
    }
    return session;
}
export async function requireSuperAdmin(req?: {
    headers: {
        get: (k: string) => string | null;
    };
}) {
    const session = await getAdminSession(req);
    if (!session || session.role !== "ADMIN" || session.isStaff) {
        throw new Error("UNAUTHORIZED");
    }
    return session;
}
