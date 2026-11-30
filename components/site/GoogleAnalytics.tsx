"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { analyticsEnabled, initializeAnalytics, trackFileDownload, trackPageView, trackWebsiteLinkClick } from "@/lib/analytics";

/** Load Google measurement on public pages independently of cookie choices. */
export default function GoogleAnalytics() {
    const pathname = usePathname() || "/";
    const query = useSearchParams().toString();
    useEffect(() => {
        if (analyticsEnabled(pathname) && initializeAnalytics()) trackPageView(`${pathname}?${query}`);
    }, [pathname, query]);
    useEffect(() => {
        const download = (event: MouseEvent) => {
            if (event.type === "auxclick" && event.button !== 1) return;
            if (/^\/kit\/?$/.test(window.location.pathname)) return;
            const target = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
            if (target && !target.closest("[data-resource]")) {
                trackWebsiteLinkClick(target.href);
                trackFileDownload(target.href);
            }
        };
        document.addEventListener("click", download);
        document.addEventListener("auxclick", download);
        return () => { document.removeEventListener("click", download); document.removeEventListener("auxclick", download); };
    }, []);
    return null;
}
