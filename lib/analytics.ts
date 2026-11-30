import type { CookieConsent } from "@/lib/cookie-consent";
import type { KitLinkId, KitLocale, KitResource } from "@/lib/kit-config";

export const GA_MEASUREMENT_ID = "G-KREW1XWX0X";
export const GOOGLE_ADS_ID = "AW-18526660893";
export const GOOGLE_ADS_PAGEVIEW_LABEL = "uHVuCPC3k7wdEJ3SmYJF";
// Verified in Google Ads for the manually coded, server-confirmed contact action.
export const GOOGLE_ADS_CONTACT_LABEL = "gDjFCKP4osIdEJ3SmYJF";

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id", "gclid"];
const KIT_ANALYTICS_NAMES: Record<KitLinkId, string> = {
    website: "official_website", brochure: "brochure", portfolio: "portfolio",
    sustainability: "sustainability_report", video: "promotional_video",
    partnerships: "partnership", contact: "contact",
};

const SAVED_KIT_ANALYTICS_NAMES: Record<string, string> = {
    brochure: "official_website",
    "custom-e52da41f-1a6a-4472-9227-d1389735cae0": "brochure",
};

type AnalyticsRuntime = {
    consent: CookieConsent | null;
    configured: boolean;
    granted: boolean;
    debug: boolean;
    lastRoute: string | null;
    previousLocation: string | null;
    adsConversionFiredForRoute: string | null;
    sentContactReferences: Set<string>;
};

type AnalyticsWindow = Window & {
    dataLayer?: unknown[];
    gtag?: (command: string, ...parameters: unknown[]) => void;
    __destekolGA4?: AnalyticsRuntime;
    [key: `ga-disable-${string}`]: boolean;
};

export function isAnalyticsPage(pathname: string): boolean {
    let path;
    try { path = decodeURIComponent(pathname); } catch { return false; }
    if (/@|[\r\n]/.test(path)) return false;
    return !/^\/(?:admin|api|_next)(?:\/|$)/.test(path)
        && !/\/(?:account|login|register|forgot-password|reset-password|verify-email|unsubscribe)(?:\/|$)/.test(path)
        && !/\/(?:contact\/track|donate\/(?:success|cancel))(?:\/|$)/.test(path);
}

/** Public pages send signals immediately; private pages stay excluded. */
export function analyticsEnabled(pathname: string): boolean {
    return isAnalyticsPage(pathname);
}

function analyticsStorageGranted(
    pathname: string,
    consent: CookieConsent | null
): boolean {
    return analyticsEnabled(pathname) && consent?.analytics === true;
}

function adsStorageGranted(pathname: string, consent: CookieConsent | null): boolean {
    return analyticsEnabled(pathname) && consent?.marketing === true;
}

/** Keep campaign attribution (UTMs & gclid), removing tokens, donor IDs, searches and fragments. */
export function analyticsLocation(raw: string): string | null {
    try {
        const url = new URL(raw);
        if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || !isAnalyticsPage(url.pathname)) return null;
        const clean = new URL(url.origin + url.pathname);
        for (const name of UTM_KEYS) {
            const value = url.searchParams.get(name);
            if (value && value.length <= 100 && /^[\p{L}\p{N} _.,~\-]+$/u.test(value)) clean.searchParams.set(name, value);
        }
        return clean.href;
    } catch { return null; }
}

export function analyticsLink(raw: string): string | null {
    if (!raw) return null;
    try {
        const url = new URL(raw, typeof window === "undefined" ? "https://destekol.org" : window.location.origin);
        const safe = analyticsLocation(url.href);
        return safe ? new URL(safe).origin + new URL(safe).pathname : null;
    } catch { return null; }
}

function runtime(): { browser: AnalyticsWindow; state: AnalyticsRuntime } | null {
    if (typeof window === "undefined") return null;
    const browser = window as unknown as AnalyticsWindow;
    browser.__destekolGA4 ||= {
        consent: null,
        configured: false,
        granted: false,
        debug: false,
        lastRoute: null,
        previousLocation: null,
        adsConversionFiredForRoute: null,
        sentContactReferences: new Set<string>(),
    };
    return { browser, state: browser.__destekolGA4 };
}

function ensureGtagScriptLoaded(browser: AnalyticsWindow) {
    if (typeof document === "undefined") return;
    if (document.querySelector(`script[src*="googletagmanager.com/gtag/js"]`)) return;
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
    document.head.appendChild(script);
}

export function syncAnalyticsConsent(consent: CookieConsent | null) {
    const current = runtime();
    if (!current) return;
    const { browser, state } = current;
    state.consent = consent;
    const granted = analyticsStorageGranted(browser.location.pathname, consent);
    const adsGranted = adsStorageGranted(browser.location.pathname, consent);
    browser[`ga-disable-${GA_MEASUREMENT_ID}`] = !granted;
    browser[`ga-disable-${GOOGLE_ADS_ID}`] = !adsGranted;

    if (state.configured) {
        browser.gtag?.("consent", "update", {
            analytics_storage: granted ? "granted" : "denied",
            ad_storage: adsGranted ? "granted" : "denied",
            ad_user_data: adsGranted ? "granted" : "denied",
            ad_personalization: "denied",
        });
        state.granted = granted;
    }
}

export function initializeAnalytics(): boolean {
    const current = runtime();
    if (!current || !analyticsEnabled(current.browser.location.pathname)) return false;
    const { browser, state } = current;
    const granted = analyticsStorageGranted(browser.location.pathname, state.consent);
    const adsGranted = adsStorageGranted(browser.location.pathname, state.consent);
    if (!granted && !adsGranted) return false;
    browser[`ga-disable-${GA_MEASUREMENT_ID}`] = !granted;
    browser[`ga-disable-${GOOGLE_ADS_ID}`] = !adsGranted;

    if (state.configured) {
        if (state.granted !== granted) {
            browser.gtag?.("consent", "update", {
                analytics_storage: granted ? "granted" : "denied",
                ad_storage: adsGranted ? "granted" : "denied",
                ad_user_data: adsGranted ? "granted" : "denied",
                ad_personalization: "denied",
            });
        }
        state.granted = granted;
        return true;
    }

    browser.dataLayer ||= [];
    browser.gtag ||= function () { browser.dataLayer!.push(arguments); };
    state.debug = new URLSearchParams(browser.location.search).get("ga_debug") === "1";

    browser.gtag("consent", "default", {
        analytics_storage: "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
    });

    browser.gtag("consent", "update", {
        analytics_storage: granted ? "granted" : "denied",
        ad_storage: adsGranted ? "granted" : "denied",
        ad_user_data: adsGranted ? "granted" : "denied",
        ad_personalization: "denied",
    });

    browser.gtag("js", new Date());

    // تهيئة Google Analytics 4
    if (granted) browser.gtag("config", GA_MEASUREMENT_ID, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: analyticsLocation(browser.location.href),
        page_referrer: analyticsLink(browser.document.referrer) || "",
        ...(state.debug ? { debug_mode: true } : {}),
    });

    // تهيئة Google Ads لربط الزيارات بالحملة الإعلانية
    if (adsGranted) browser.gtag("config", GOOGLE_ADS_ID, {
        allow_enhanced_conversions: false,
    });

    ensureGtagScriptLoaded(browser);

    state.configured = true;
    state.granted = granted;
    return true;
}

/** إطلاق حدث التحويل الخاص بإعلانات جوجل عند فتح صفحة الهبوط */
export function trackGoogleAdsPageViewConversion(routeKey: string) {
    const current = runtime();
    if (!current || !adsStorageGranted(current.browser.location.pathname, current.state.consent)
        || !initializeAnalytics()) return;
    const { browser, state } = current;

    let decodedPath = "";
    try { decodedPath = decodeURIComponent(browser.location.pathname); } catch { return; }

    // التحقق من أن الزائر في صفحة الحملة الإعلانية المستهدفة
    const isCampaignLandingPage = /\/Discover_Destek Ol\/?$/i.test(decodedPath);
    if (!isCampaignLandingPage || state.adsConversionFiredForRoute === routeKey) return;

    browser.gtag?.("event", "conversion", {
        send_to: `${GOOGLE_ADS_ID}/${GOOGLE_ADS_PAGEVIEW_LABEL}`,
        value: 1.0,
        currency: "USD",
    });

    state.adsConversionFiredForRoute = routeKey;
}

export function trackAnalyticsEvent(name: string, parameters: Record<string, string | number | boolean>, onComplete?: () => void): boolean {
    const current = runtime();
    if (!current || !analyticsStorageGranted(current.browser.location.pathname, current.state.consent)
        || !current.state.configured) return false;
    const payload = {
        ...parameters, send_to: GA_MEASUREMENT_ID,
        page_location: analyticsLocation(current.browser.location.href),
        ...(onComplete ? { event_callback: onComplete, event_timeout: 800 } : {}),
        ...(current.state.debug ? { debug_mode: true } : {}),
    };
    current.browser.gtag?.("event", name, payload);
    if (current.state.debug && process.env.NODE_ENV === "development") console.debug("[Destekol GA4]", name, JSON.stringify(payload));
    return true;
}

/** A lead exists only after /api/contact confirms a durable message. Never send its reference or contact details. */
export function trackContactFormSuccess(reference: string, locale: string): boolean {
    const current = runtime();
    if (!current || !reference || current.state.sentContactReferences.has(reference)
        || !initializeAnalytics()) return false;
    const { browser, state } = current;
    const analyticsSent = trackAnalyticsEvent("generate_lead", {
        lead_source: "contact_form", site_language: locale.toUpperCase(),
    });
    const adsSent = adsStorageGranted(browser.location.pathname, state.consent);
    if (adsSent) browser.gtag?.("event", "conversion", {
        send_to: `${GOOGLE_ADS_ID}/${GOOGLE_ADS_CONTACT_LABEL}`,
    });
    if (analyticsSent || adsSent) state.sentContactReferences.add(reference);
    return analyticsSent || adsSent;
}

export function trackPageView(routeKey: string) {
    const current = runtime();
    if (!current || !initializeAnalytics() || current.state.lastRoute === routeKey) return;
    const location = analyticsLocation(current.browser.location.href);
    if (!location) return;
    const parameters = {
        page_title: current.browser.document.title,
        page_location: location,
        page_referrer: current.state.previousLocation || analyticsLink(current.browser.document.referrer) || "",
        site_language: (current.browser.location.pathname.match(/^\/(ar|en|tr|fr)(?:\/|$)/)?.[1]
            || current.browser.document.documentElement.lang).toUpperCase(),
    };
    current.browser.gtag?.("set", parameters);
    trackAnalyticsEvent("page_view", parameters);

    // تسجيل تحويل Google Ads إذا كانت الصفحة هي صفحة الحملة
    trackGoogleAdsPageViewConversion(routeKey);

    current.state.lastRoute = routeKey;
    current.state.previousLocation = analyticsLink(location);
}

export function trackLanguageSelection(previous: string, selected: string, source: "kit" | "site_header") {
    if (previous === selected) return;
    trackAnalyticsEvent("language_select", {
        previous_language: previous.toUpperCase(), selected_language: selected.toUpperCase(), selection_location: source,
        ...(source === "kit" ? { kit_language: selected.toLowerCase() } : {}),
    });
}

export function trackFileDownload(href: string, parameters: Record<string, string | number> = {}) {
    const url = analyticsLink(href);
    if (!url) return;
    let pathname;
    try { pathname = decodeURIComponent(new URL(url).pathname); } catch { return; }
    const extension = pathname.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
    if (!extension || !["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "zip"].includes(extension)) return;
    trackAnalyticsEvent("file_download", { ...parameters, link_url: url, file_name: pathname.split("/").pop() || "", file_extension: extension });
}

/** Record public navigation without collecting link labels or arbitrary query values. */
export function trackWebsiteLinkClick(href: string) {
    const current = runtime();
    const url = analyticsLink(href);
    if (!current || !url) return;
    trackAnalyticsEvent("site_link_click", {
        link_url: url,
        link_type: new URL(url).origin === current.browser.location.origin ? "internal" : "outbound",
        site_language: (current.browser.location.pathname.match(/^\/(ar|en|tr|fr)(?:\/|$)/)?.[1]
            || current.browser.document.documentElement.lang).toUpperCase(),
    });
}

export function trackKitResourceClick(resource: KitResource, href: string, locale: KitLocale, onComplete?: () => void): boolean {
    if ((resource.id as string) === "visits") return false;
    const linkUrl = analyticsLink(href);
    if (!linkUrl) return false;
    const parameters = {
        kit_link_name: SAVED_KIT_ANALYTICS_NAMES[resource.id]
            || KIT_ANALYTICS_NAMES[resource.id as KitLinkId] || resource.id,
        kit_language: locale,
        link_id: resource.id, site_language: locale.toUpperCase(), link_url: linkUrl,
    };
    const queued = trackAnalyticsEvent("kit_link_click", parameters, onComplete);
    trackFileDownload(href, { link_id: resource.id, site_language: locale.toUpperCase(), kit_link_name: parameters.kit_link_name, kit_language: locale });
    if (resource.id === "video") trackAnalyticsEvent("promotional_video_click", parameters);
    return queued;
}
