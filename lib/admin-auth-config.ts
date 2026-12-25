import { base64url, EncryptJWT, jwtDecrypt, type JWTPayload } from "jose";

export const legacyAdminCookie = "destekol_admin_session";
export const entraAdminCookie = "__Host-destekol_admin_entra";
export const entraTransactionCookie = "__Host-destekol_admin_oidc";
export const entraCallbackPath = "/api/admin/auth/microsoft/callback";
export const guid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function adminAuthMode() {
    const mode = process.env.ADMIN_AUTH_MODE || "legacy";
    if (mode === "legacy" || mode === "pilot" || mode === "entra") return mode;
    return "invalid";
}

export function legacyAdminEnabled() {
    const mode = adminAuthMode();
    return mode === "legacy" || mode === "pilot";
}

export function getEntraAdminConfig(host: string | null) {
    const mode = adminAuthMode();
    if (mode !== "pilot" && mode !== "entra") return null;
    const tenantId = process.env.ADMIN_ENTRA_TENANT_ID?.toLowerCase() || "";
    const clientId = process.env.ADMIN_ENTRA_CLIENT_ID?.toLowerCase() || "";
    const origin = process.env.ADMIN_ENTRA_ORIGIN || "";
    const encodedKey = process.env.ADMIN_ENTRA_KEY || "";
    try {
        const url = new URL(origin);
        if (url.protocol !== "https:" || url.origin !== origin || url.host !== host?.toLowerCase()) return null;
        if (!guid.test(tenantId) || !guid.test(clientId) || !/^[a-zA-Z0-9_-]{43}$/.test(encodedKey)) return null;
        const key = base64url.decode(encodedKey);
        if (key.length !== 32 || base64url.encode(key) !== encodedKey) return null;
        return { tenantId, clientId, origin, key };
    } catch {
        return null;
    }
}

export type EntraAdminConfig = NonNullable<ReturnType<typeof getEntraAdminConfig>>;
type CookiePurpose = "transaction" | "session";

export function sealEntraCookie(config: EntraAdminConfig, purpose: CookiePurpose, claims: JWTPayload, expires: number) {
    return new EncryptJWT(claims)
        .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
        .setIssuer(config.tenantId)
        .setAudience(`destekol-admin-${purpose}:${config.clientId}:${config.origin}`)
        .setIssuedAt()
        .setExpirationTime(expires)
        .encrypt(config.key);
}

export async function openEntraCookie(config: EntraAdminConfig, purpose: CookiePurpose, token: string) {
    const { payload } = await jwtDecrypt(token, config.key, {
        issuer: config.tenantId,
        audience: `destekol-admin-${purpose}:${config.clientId}:${config.origin}`,
        keyManagementAlgorithms: ["dir"],
        contentEncryptionAlgorithms: ["A256GCM"],
        requiredClaims: ["exp", "iat"],
    });
    return payload;
}

export const entraCookieOptions = { httpOnly: true, secure: true, path: "/" } as const;
