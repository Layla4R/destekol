import type { Locale } from "@/lib/locales";

export const KIT_URL = "https://destekol.org/kit";
export const KIT_LOCALES = ["en", "tr", "ar"] as const satisfies readonly Locale[];
export type KitLocale = (typeof KIT_LOCALES)[number];
export const LANGUAGE_COOKIE = "NEXT_LOCALE";

export function getKitLocale(value?: string): KitLocale {
    return KIT_LOCALES.includes(value as KitLocale) ? value as KitLocale : "en";
}

export const KIT_CAMPAIGNS = ["ramadan", "winter"] as const;
export type KitCampaign = (typeof KIT_CAMPAIGNS)[number];
export type KitLinkId = "website" | "brochure" | "portfolio" | "sustainability" | "video" | "partnerships" | "contact" | KitCampaign;
export type KitFolder = {
    id: string;
    titles: Partial<Record<KitLocale, string>>;
    url: string | null;
    localizedUrls?: Partial<Record<KitLocale, string>>;
};
export type KitResource = {
    id: KitLinkId | `custom-${string}`;
    tone: "blue" | "green" | "gold";
    icon?: KitLinkId | "link";
    titles?: Partial<Record<KitLocale, string>>;
    enabled?: boolean;
    // Set a shared URL, language-specific URLs, or both. Null means coming soon.
    url: string | null;
    localizedUrls?: Partial<Record<KitLocale, string | null>>;
    campaign?: KitCampaign;
    folders?: KitFolder[];
};

export function createKitCampaign(campaign: KitCampaign): KitResource {
    return {
        id: campaign, campaign, tone: "blue", url: null,
        folders: [{ id: "gaza", titles: { ar: "غزة", tr: "Gazze", en: "Gaza" }, url: null }],
    };
}

// Only verified resources belong here. This is the default order until an admin saves a custom order.
export const KIT_RESOURCES: readonly KitResource[] = [
    { id: "website", tone: "blue", icon: "link", url: "https://destekol.org/" },
    { id: "brochure", tone: "blue", url: null },
    createKitCampaign("ramadan"),
    createKitCampaign("winter"),
    { id: "portfolio", tone: "green", url: null },
    { id: "sustainability", tone: "green", url: null },
    { id: "video", tone: "gold", url: null },
    { id: "partnerships", tone: "blue", url: null },
    { id: "contact", tone: "gold", url: null, localizedUrls: {
        en: "/en/contact", tr: "/tr/contact", ar: "/ar/contact",
    } },
];

export function getKitFolderTitle(folder: KitFolder, locale: KitLocale): string {
    return folder.titles[locale] || folder.titles.ar || folder.titles.en || folder.titles.tr || "";
}

function cleanKitDriveUrl(value: string): string {
    const clean = value.replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, "").trim();
    return /^drive\.google\.com\//i.test(clean) ? `https://${clean}` : clean;
}

export function getKitDriveUrl(value: string | null): string | null {
    if (!value) return null;
    try {
        const clean = cleanKitDriveUrl(value);
        const url = new URL(clean);
        return url.origin === "https://drive.google.com" && !url.username && !url.password && url.pathname !== "/"
            ? url.href : null;
    } catch {
        return null;
    }
}

export class KitFolderUrlError extends Error {
    constructor(public readonly fieldId: string, campaign: string, folder: string) {
        super(`${campaign} — ${folder} — أدخلي رابط Google Drive صالحًا لهذا المجلد.`);
    }
}

export function getKitFolderUrl(folder: KitFolder, locale: KitLocale): string | null {
    return getKitDriveUrl(folder.localizedUrls?.[locale] || folder.url);
}

function legacyCampaign(titles: KitFolder["titles"]): KitCampaign | undefined {
    const labels = Object.values(titles);
    if (labels.some(title => /^(?:(?:حملة\s+)?رمضان|ramadan(?:\s+campaign)?|ramazan(?:\s+kampanyası)?)(?:\s+[0-9٠-٩]{4})?$/iu.test(title))) return "ramadan";
    if (labels.some(title => /^(?:حملة\s+الشتاء|winter(?:\s+campaign)?|kış(?:\s+kampanyası)?)$/iu.test(title))) return "winter";
}

export function getKitCampaign(resource: KitResource): KitCampaign | undefined {
    return resource.campaign || KIT_CAMPAIGNS.find(campaign => campaign === resource.id);
}

export function getKitResourceUrl(resource: KitResource, locale: KitLocale): string | null {
    if (resource.enabled === false) return null;
    const url = resource.localizedUrls?.[locale] === undefined
        ? resource.url : resource.localizedUrls[locale];
    if (!url) return null;
    // Reject unsafe schemes, protocol-relative links, and malformed URLs.
    if (/^\/(?!\/)/.test(url) && !/[\\\s]/.test(url)) return url;
    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" && !parsed.username && !parsed.password ? parsed.href : null;
    } catch {
        return null;
    }
}

export const KIT_SETTINGS_ID = "destekol-kit-links";
export const KIT_MAX_RESOURCES = 40;

export function moveKitResource<T>(resources: readonly T[], index: number, offset: -1 | 1): T[] {
    const destination = index + offset;
    if (index < 0 || destination < 0 || destination >= resources.length) return [...resources];
    const reordered = [...resources];
    [reordered[index], reordered[destination]] = [reordered[destination], reordered[index]];
    return reordered;
}

export function kitResourceOpensNewTab(resource: KitResource, href: string): boolean {
    return resource.id === "contact" || href.startsWith("https://");
}

/** Validate a complete admin edit before writing anything to the CMS. */
export function parseKitResources(value: unknown): KitResource[] {
    if (!Array.isArray(value) || value.length > KIT_MAX_RESOURCES) {
        throw new Error("بيانات الروابط غير صالحة. الحد الأقصى 40 رابطًا.");
    }
    // The old visit-kit card is now the page heading. Preserve all other saved URLs.
    const rows = value.filter(row => row?.id !== "visits");
    const coreIds = KIT_RESOURCES.map(resource => resource.id);
    const ids = new Set<string>();
    function checkedUrl(raw: unknown): string | null {
        if (raw === null || raw === undefined || raw === "") return null;
        if (typeof raw !== "string" || raw.length > 2048) throw new Error("الرابط غير صالح أو طويل جدًا.");
        const url = raw.trim();
        if (!url) return null;
        if (!getKitResourceUrl({ id: "website", tone: "blue", url }, "en")) {
            throw new Error("استخدم رابط HTTPS كاملًا أو مسارًا داخل الموقع يبدأ بـ /.");
        }
        return url;
    }
    function checkedTitles(value: unknown): KitFolder["titles"] {
        if (value === undefined) return {};
        if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("بيانات اللغات غير صالحة.");
        const titles: KitFolder["titles"] = {};
        for (const language of KIT_LOCALES) {
            const title = (value as Record<string, unknown>)[language];
            if (title === undefined) continue;
            if (typeof title !== "string" || title.length > 160) throw new Error("العنوان يجب أن يكون نصًا لا يتجاوز 160 حرفًا.");
            if (title.trim()) titles[language] = title.trim();
        }
        return titles;
    }
    function checkedFolders(value: unknown, resourceId: string, campaignTitle: string): KitFolder[] {
        if (!Array.isArray(value)) throw new Error("بيانات مجلدات الحملة غير صالحة.");
        const folderIds = new Set<string>();
        return value.map(folder => {
            if (!folder || typeof folder.id !== "string" || !/^[a-z0-9-]{1,60}$/.test(folder.id) || folderIds.has(folder.id)) {
                throw new Error("معرّفات مجلدات الحملة غير صالحة.");
            }
            folderIds.add(folder.id);
            const titles = checkedTitles(folder.titles);
            if (!Object.keys(titles).length) throw new Error("أدخل اسم الدولة بلغة واحدة على الأقل.");
            const fieldId = `${resourceId}-folder-${folder.id}`;
            const folderTitle = getKitFolderTitle({ id: folder.id, titles, url: null }, "ar");
            function checkedFolderUrl(rawUrl: unknown, inputId: string) {
                const cleanUrl = typeof rawUrl === "string" ? cleanKitDriveUrl(rawUrl) : "";
                const url = getKitDriveUrl(cleanUrl);
                if ((rawUrl != null && typeof rawUrl !== "string") || cleanUrl.length > 2048 || (cleanUrl && !url)) {
                    throw new KitFolderUrlError(inputId, campaignTitle, folderTitle);
                }
                return url;
            }
            const url = checkedFolderUrl(folder.url, fieldId);
            const localizedUrls: KitFolder["localizedUrls"] = {};
            if (folder.localizedUrls !== undefined) {
                if (!folder.localizedUrls || typeof folder.localizedUrls !== "object" || Array.isArray(folder.localizedUrls)) {
                    throw new Error(`${campaignTitle} — ${folderTitle} — روابط اللغات غير صالحة.`);
                }
                for (const locale of KIT_LOCALES) {
                    const localizedUrl = checkedFolderUrl(folder.localizedUrls[locale], `${fieldId}-${locale}`);
                    if (localizedUrl) localizedUrls[locale] = localizedUrl;
                }
            }
            return { id: folder.id, titles, url, ...(Object.keys(localizedUrls).length > 0 && { localizedUrls }) };
        });
    }
    return rows.map(raw => {
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("بيانات الرابط غير صالحة.");
        const row = raw as Record<string, unknown>;
        const id = row.id;
        const coreIndex = coreIds.indexOf(id as KitResource["id"]);
        const custom = typeof id === "string" && /^custom-[a-z0-9-]{1,60}$/.test(id);
        if (typeof id !== "string" || ids.has(id) || (coreIndex < 0 && !custom)) {
            throw new Error("معرفات الروابط غير صالحة.");
        }
        ids.add(id);
        if (!["blue", "green", "gold"].includes(String(row.tone))) throw new Error("لون الرابط غير صالح.");
        if (row.enabled !== undefined && typeof row.enabled !== "boolean") throw new Error("حالة الرابط غير صالحة.");
        if (row.icon !== undefined && ![...KIT_RESOURCES.map(item => item.id), "link"].includes(row.icon as KitLinkId)) {
            throw new Error("أيقونة الرابط غير صالحة.");
        }
        const localizedUrls: Partial<Record<KitLocale, string | null>> = {};
        const titles = checkedTitles(row.titles);
        if (row.localizedUrls !== undefined && (!row.localizedUrls || typeof row.localizedUrls !== "object" || Array.isArray(row.localizedUrls))) {
            throw new Error("بيانات اللغات غير صالحة.");
        }
        for (const language of KIT_LOCALES) {
            const localized = (row.localizedUrls as Record<string, unknown> | undefined)?.[language];
            if (localized !== undefined) localizedUrls[language] = checkedUrl(localized);
        }
        if (custom && !titles.en) throw new Error("أضف عنوانًا إنجليزيًا للرابط الجديد؛ يمكن إضافة باقي اللغات أيضًا.");
        const storedCampaign = KIT_CAMPAIGNS.find(campaign => campaign === row.campaign);
        if (row.campaign !== undefined && !storedCampaign) throw new Error("نوع الحملة غير صالح.");
        const campaign = KIT_CAMPAIGNS.find(campaign => campaign === id)
            || (custom ? storedCampaign || legacyCampaign(titles) : undefined);
        if (!campaign && (storedCampaign || row.folders !== undefined)) throw new Error("أضف المجلدات إلى حملة رمضان أو الشتاء.");
        return {
            id: id as KitResource["id"], tone: row.tone as KitResource["tone"],
            icon: row.icon as KitResource["icon"], enabled: row.enabled !== false,
            url: checkedUrl(row.url), localizedUrls, titles,
            ...(campaign && { campaign, folders: row.folders === undefined
                ? createKitCampaign(campaign).folders : checkedFolders(row.folders, id,
                    titles.ar || (campaign === "ramadan" ? "حملة رمضان" : "حملة الشتاء")) }),
        };
    });
}
