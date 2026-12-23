import { adminFetch } from "@/lib/admin-fetch";
import { planTranslation } from "@/lib/translation-content";
export async function autoTranslateContent<T>(source: T, targetLang: string, progress?: (done: number, total: number) => void): Promise<T> {
    return translateBatches(source, targetLang, "editor", progress);
}

export function translateCampaign(source: string[], targetLang: string) {
    return translateBatches(source, targetLang, "campaign");
}

async function translateBatches<T>(source: T, targetLang: string, mode: "campaign" | "editor", progress?: (done: number, total: number) => void): Promise<T> {
    const campaign = mode === "campaign";
    const plan = planTranslation(source, campaign ? "auto" : "ar");
    if (campaign && !plan.texts.length)
        throw new Error("There is no saved text to translate.");
    const translated: string[] = [];
    for (let start = 0; start < plan.texts.length; start += 6) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 55000);
        try {
            const response = await adminFetch(campaign ? "/api/admin/campaigns/translate" : "/api/admin/translate", {
                method: "POST", signal: controller.signal,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ sections: plan.texts.slice(start, start + 6), targetLang }),
            });
            const data = await response.json();
            if (!response.ok)
                throw new Error(data.error || "فشلت الترجمة؛ أعد المحاولة.");
            if (!Array.isArray(data.sections) || data.sections.length !== Math.min(6, plan.texts.length - start)
                || data.sections.some((v: unknown) => typeof v !== "string" || !v.trim())) {
                throw new Error("استجابة الترجمة غير مكتملة.");
            }
            translated.push(...data.sections);
            progress?.(translated.length, plan.texts.length);
        }
        finally {
            clearTimeout(timer);
        }
    }
    if (campaign && translated.every((value, i) => value.trim() === plan.texts[i]))
        throw new Error("The text is unchanged. If the original is already in this language, select another language.");
    return plan.apply(translated) as T;
}
