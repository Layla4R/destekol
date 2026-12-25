import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { entraCallbackPath, guid, openEntraCookie, sealEntraCookie, type EntraAdminConfig } from "./admin-auth-config";

const microsoft = "https://login.microsoftonline.com";
const transactionSeconds = 300;
const sessionSeconds = 3600;
const keysByTenant = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

export function mappedAdminId(objectId: string): string | undefined {
    if (!guid.test(objectId)) return;
    try {
        const entries: unknown = JSON.parse(process.env.ADMIN_ENTRA_USER_MAP || "{}");
        if (!entries || typeof entries !== "object" || Array.isArray(entries)) return;
        const users = new Map<string, string>();
        const ids = new Set<string>();
        for (const [oid, id] of Object.entries(entries)) {
            if (!guid.test(oid) || users.has(oid.toLowerCase()) || typeof id !== "string" ||
                !id || id.trim() !== id || id.length > 200 || ids.has(id.toLowerCase())) return;
            users.set(oid.toLowerCase(), id);
            ids.add(id.toLowerCase());
        }
        return users.get(objectId.toLowerCase());
    } catch {
        return;
    }
}

export async function startEntraAdminLogin(config: EntraAdminConfig) {
    const verifier = randomBytes(32).toString("base64url");
    const nonce = randomBytes(32).toString("base64url");
    const state = randomBytes(32).toString("base64url");
    const url = new URL(`${microsoft}/${config.tenantId}/oauth2/v2.0/authorize`);
    url.search = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: config.origin + entraCallbackPath,
        response_type: "code",
        response_mode: "form_post",
        scope: "openid profile",
        prompt: "select_account",
        code_challenge_method: "S256",
        code_challenge: createHash("sha256").update(verifier).digest("base64url"),
        nonce,
        state,
    }).toString();
    const transaction = await sealEntraCookie(config, "transaction", { verifier, state, nonce },
        Math.floor(Date.now() / 1000) + transactionSeconds);
    return { url, transaction, maxAge: transactionSeconds };
}

export async function finishEntraAdminLogin(config: EntraAdminConfig, body: URLSearchParams, transaction: string) {
    const code = body.get("code");
    if (body.has("error") || !code || body.getAll("code").length !== 1 || body.getAll("state").length !== 1) {
        throw new Error("Invalid Entra callback");
    }
    const { verifier, state, nonce } = await openEntraCookie(config, "transaction", transaction);
    if (typeof verifier !== "string" || typeof nonce !== "string" || typeof state !== "string" || state !== body.get("state")) {
        throw new Error("Invalid Entra transaction");
    }
    const clientSecret = process.env.ADMIN_ENTRA_CLIENT_SECRET;
    if (!clientSecret) throw new Error("Missing Entra client secret");
    const response = await fetch(`${microsoft}/${config.tenantId}/oauth2/v2.0/token`, {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
        body: new URLSearchParams({
            client_id: config.clientId,
            client_secret: clientSecret,
            grant_type: "authorization_code",
            redirect_uri: config.origin + entraCallbackPath,
            code,
            code_verifier: verifier,
        }),
    });
    if (!response.ok) throw new Error("Entra token exchange failed");
    const { id_token: idToken } = await response.json();
    if (typeof idToken !== "string") throw new Error("Missing Entra ID token");

    let keys = keysByTenant.get(config.tenantId);
    if (!keys) {
        keys = createRemoteJWKSet(new URL(`${microsoft}/${config.tenantId}/discovery/v2.0/keys`));
        keysByTenant.set(config.tenantId, keys);
    }
    const { payload } = await jwtVerify(idToken, keys, {
        issuer: `${microsoft}/${config.tenantId}/v2.0`,
        audience: config.clientId,
        algorithms: ["RS256"],
        requiredClaims: ["exp", "iat", "sub", "tid", "oid", "nonce", "acct"],
        maxTokenAge: "5m",
        clockTolerance: 5,
    });
    if (payload.aud !== config.clientId || payload.tid !== config.tenantId || payload.nonce !== nonce ||
        !payload.sub || (payload.acct !== 0 && payload.acct !== "0") || typeof payload.oid !== "string" ||
        !guid.test(payload.oid) || typeof payload.exp !== "number" || payload.exp <= Date.now() / 1000) {
        throw new Error("Invalid Entra identity");
    }
    return {
        objectId: payload.oid.toLowerCase(),
        expires: Math.min(payload.exp, Math.floor(Date.now() / 1000) + sessionSeconds),
    };
}
