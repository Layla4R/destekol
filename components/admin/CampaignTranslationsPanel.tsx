"use client";

import Icon from "@/components/icons";
import { adminFetch } from "@/lib/admin-fetch";
import { translateCampaign } from "@/lib/auto-translate";
import { LOCALES, LOCALE_DIR, LOCALE_NAMES, type Locale } from "@/lib/locales";
import { useEffect, useState } from "react";

interface Props {
    campaignId: string;
    baseTitle: string;
    baseSummary: string | null;
    baseDescription: string | null;
}
type Content = { title: string; summary: string; description: string };
type Draft = { form: Content; saved: boolean; dirty: boolean };
const endpoint = "/api/admin/campaigns/translations";

function fromRecord(record: Content | null): Draft {
    return {
        form: { title: record?.title ?? "", summary: record?.summary ?? "", description: record?.description ?? "" },
        saved: !!record, dirty: false,
    };
}

export default function CampaignTranslationsPanel({ campaignId, baseTitle, baseSummary, baseDescription }: Props) {
    const [locale, setLocale] = useState<Locale>(/[\u0621-\u064A]/.test(baseTitle) ? "en" : "ar");
    const [drafts, setDrafts] = useState<Partial<Record<Locale, Draft>>>({});
    const [action, setAction] = useState<"translate" | "save" | "delete" | null>(null);
    const [failed, setFailed] = useState(false);
    const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
    const draft = drafts[locale];
    const dirty = Object.values(drafts).some(item => item?.dirty);
    const busy = action !== null;
    const target = LOCALE_NAMES[locale];

    useEffect(() => {
        if (draft || failed) return;
        const controller = new AbortController();
        async function load() {
            try {
                const params = new URLSearchParams({ campaignId, locale });
                const res = await adminFetch(endpoint + "?" + params, { signal: controller.signal, cache: "no-store" });
                if (!res.ok) throw new Error();
                const result = await res.json();
                if (!controller.signal.aborted)
                    setDrafts(prev => ({ ...prev, [locale]: fromRecord(result.translation) }));
            } catch {
                if (!controller.signal.aborted) setFailed(true);
            }
        }
        void load();
        return () => controller.abort();
    }, [campaignId, locale, draft, failed]);

    useEffect(() => {
        if (!dirty) return;
        function warn(event: BeforeUnloadEvent) {
            event.preventDefault();
            event.returnValue = "";
        }
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty]);

    function change(form: Content) {
        if (!draft) return;
        setMessage(null);
        setDrafts(prev => ({ ...prev, [locale]: { ...draft, form, dirty: true } }));
    }

    async function autoTranslate() {
        if (!draft || busy) return;
        if ((draft.saved || draft.dirty) && !confirm("Replace the current " + target + " fields with a new preview? Your saved translation will stay live until you save.")) return;
        setMessage(null);
        setAction("translate");
        try {
            const [title, summary, description] = await translateCampaign([baseTitle, baseSummary ?? "", baseDescription ?? ""], locale);
            change({ title, summary, description });
            setMessage({ text: "Preview ready. Review the text, then click Save Translation." });
        } catch (error) {
            setMessage({ error: true, text: error instanceof Error ? error.message : "Translation failed. Please retry." });
        } finally {
            setAction(null);
        }
    }

    async function persist(remove = false) {
        if (!draft || busy) return;
        if (remove && !confirm("Delete the saved " + target + " translation and discard its draft? Visitors will see the original.")) return;
        if (!remove && (!draft.dirty || !draft.form.title.trim())) return;
        setAction(remove ? "delete" : "save");
        setMessage(null);
        try {
            const res = await adminFetch(endpoint, {
                method: remove ? "DELETE" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ campaignId, locale, ...(remove ? {} : draft.form) }),
            });
            const result = await res.json();
            if (!res.ok || !(remove ? result.ok : result.translation)) throw new Error();
            setDrafts(prev => ({ ...prev, [locale]: fromRecord(remove ? null : result.translation) }));
            setMessage({ text: remove ? "Translation deleted." : "Translation saved." });
        } catch {
            setMessage({ error: true, text: "Could not " + (remove ? "delete" : "save") + " this translation. Your edits are still here." });
        } finally {
            setAction(null);
        }
    }

    const input = "mt-1 block w-full rounded-xl border border-line bg-white py-2.5 px-3.5 text-sm font-normal text-ink focus:outline-none focus:ring-2 focus:ring-brand/30";
    const label = "block text-xs font-bold text-muted";
    return (
        <fieldset className="min-w-0 rounded-2xl border border-line bg-white p-5 sm:p-6" disabled={busy}
            onKeyDown={e => {
                if ((e.ctrlKey || e.metaKey) && e.key === "s") {
                    e.preventDefault();
                    void persist();
                }
            }}>
            <h2 className="font-display font-bold text-ink flex items-center gap-2">
                <Icon name="globe" size={18} className="text-brand"/> Content Translations
            </h2>
            <p className="mt-1 text-xs text-muted">Auto Translate detects the language of the saved campaign. Save changes to the original first.</p>
            <p className="mt-1 text-xs text-muted" dir="rtl" lang="ar">اختر لغة الترجمة ثم اضغط على الترجمة التلقائية. راجع النص واحفظ كل لغة على حدة.</p>
            <div className="my-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Translation language">
                    {LOCALES.map(code => (
                        <button key={code} type="button" aria-pressed={locale === code} lang={code}
                            onClick={() => { setMessage(null); setFailed(false); setLocale(code); }}
                            className={"rounded-xl border px-4 py-2 text-sm font-bold " + (locale === code ? "bg-brand border-brand text-white" : "border-line text-muted hover:text-brand")}>
                            {LOCALE_NAMES[code]}{drafts[code]?.dirty && <span aria-label="unsaved"> •</span>}
                        </button>
                    ))}
                </div>
                <button type="button" disabled={!draft || busy} onClick={autoTranslate}
                    className="rounded-xl bg-indigo-50 border border-indigo-200 px-4 py-2 text-sm font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60">
                    {action === "translate" ? "Translating…" : "Auto Translate · ترجمة تلقائية"}
                </button>
            </div>
            {failed ? <p role="alert" className="text-sm text-red-700">Could not load translation. <button type="button" className="underline" onClick={() => setFailed(false)}>Retry</button></p>
                : !draft ? <p role="status" className="text-sm text-muted">Loading…</p> : (
                <div className="space-y-4">
                    <div aria-live="polite" className="text-xs text-muted">
                        <strong>{target}</strong> · {draft.dirty ? "Unsaved changes" : draft.saved ? "Saved translation" : "Visitors see the original campaign text."}
                        {message && <p dir="auto" className={"mt-2 rounded-lg p-3 text-sm " + (message.error ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800")}>{message.text}</p>}
                    </div>
                    <label className={label}>TITLE *
                        <input required dir={LOCALE_DIR[locale]} lang={locale} className={input} value={draft.form.title} onChange={e => change({ ...draft.form, title: e.target.value })}/>
                    </label>
                    <label className={label}>SHORT SUMMARY
                        <textarea rows={2} dir={LOCALE_DIR[locale]} lang={locale} className={input} value={draft.form.summary} onChange={e => change({ ...draft.form, summary: e.target.value })}/>
                    </label>
                    <label className={label}>FULL DESCRIPTION
                        <textarea rows={8} dir={LOCALE_DIR[locale]} lang={locale} className={input} value={draft.form.description} onChange={e => change({ ...draft.form, description: e.target.value })}/>
                    </label>
                    <div className="flex flex-wrap items-center gap-4">
                        <button type="button" disabled={busy || !draft.dirty || !draft.form.title.trim()} onClick={() => persist()}
                            className="rounded-xl bg-brand text-white px-5 py-2.5 text-sm font-bold disabled:opacity-50">
                            {action === "save" ? "Saving…" : "Save Translation · حفظ الترجمة"}
                        </button>
                        {draft.saved && <button type="button" className="text-xs text-red-700" onClick={() => persist(true)}>Delete Translation</button>}
                    </div>
                </div>
            )}
        </fieldset>
    );
}
