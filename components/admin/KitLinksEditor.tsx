"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, Folder, Plus, Save, Trash2, Link as LinkIcon } from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";
import { useToast } from "@/components/admin/Toast";
import { KIT_CAMPAIGNS, KIT_LOCALES, KIT_MAX_RESOURCES, KitFolderUrlError, createKitCampaign, getKitCampaign, getKitFolderTitle, getKitFolderUrl, getKitResourceUrl, moveKitResource, parseKitResources, type KitFolder, type KitLinkId, type KitLocale, type KitResource } from "@/lib/kit-config";
import { KIT_COPY } from "@/lib/kit-copy";
import { LOCALE_NAMES } from "@/lib/locales";

const fieldClass = "w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:bg-dashbg disabled:text-muted";
const iconLabels: Record<KitLinkId | "link", string> = {
    website: "الموقع الرسمي", brochure: "مستند", portfolio: "مجلد", sustainability: "ورقة نبات",
    video: "فيديو", partnerships: "شراكة", contact: "بريد", link: "رابط",
    ramadan: "هلال رمضان", winter: "ثلج",
};

export default function KitLinksEditor({ canEdit }: { canEdit: boolean }) {
    const [resources, setResources] = useState<KitResource[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [errorField, setErrorField] = useState("");
    const [dirty, setDirty] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [previewLocale, setPreviewLocale] = useState<KitLocale>("ar");
    const { toast } = useToast();
    const errorRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (errorField) document.getElementById(errorField)?.focus();
        else if (error) errorRef.current?.focus();
    }, [error, errorField]);

    async function load() {
        setLoading(true);
        setError("");
        try {
            const response = await adminFetch("/api/admin/kit");
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "تعذر تحميل الروابط.");
            setResources(parseKitResources(data.resources));
            setLoaded(true);
            setDirty(false);
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : "تعذر الاتصال. أعد المحاولة.");
        } finally { setLoading(false); }
    }
    useEffect(() => { void load(); }, []);
    useEffect(() => {
        if (!dirty) return;
        const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
        window.addEventListener("beforeunload", beforeUnload);
        return () => window.removeEventListener("beforeunload", beforeUnload);
    }, [dirty]);

    function update(id: KitResource["id"], values: Partial<KitResource>) {
        setResources(previous => previous.map(resource => resource.id === id ? { ...resource, ...values } : resource));
        setDirty(true);
        setError("");
        setErrorField("");
    }
    function move(index: number, offset: -1 | 1) {
        setResources(previous => moveKitResource(previous, index, offset));
        setDirty(true);
        setError("");
    }
    async function save() {
        setError("");
        setErrorField("");
        let validated;
        try { validated = parseKitResources(resources); }
        catch (failure) {
            if (failure instanceof KitFolderUrlError) setErrorField(failure.fieldId);
            setError(failure instanceof Error ? failure.message : "تحقق من الروابط.");
            return;
        }
        setSaving(true);
        try {
            const response = await adminFetch("/api/admin/kit", { method: "PATCH", body: JSON.stringify({ resources: validated }) });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "تعذر حفظ الروابط.");
            setResources(parseKitResources(data.resources));
            setDirty(false);
            toast("تم حفظ الروابط. التعديلات متاحة الآن على صفحة /kit.");
        } catch (failure) {
            setError(failure instanceof Error ? failure.message : "تعذر الاتصال. لم يتم تأكيد الحفظ.");
        } finally { setSaving(false); }
    }
    function addLink() {
        setError("");
        setResources(previous => [...previous, {
            id: `custom-${crypto.randomUUID()}`, tone: "blue", icon: "link", url: null,
            enabled: true, titles: { en: "New link", tr: "Yeni bağlantı", ar: "رابط جديد" },
        }]);
        setDirty(true);
    }

    return <div className="p-4 md:p-8" dir="rtl">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
                <h1 className="text-2xl font-bold text-ink">إدارة روابط صفحة Kit</h1>
                <p className="mt-2 text-sm text-muted">عدّل الروابط وأضف مجلدات الدول لحملتي رمضان والشتاء.</p>
            </div>
            <a href="/kit" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-brand">
                فتح الصفحة <ArrowUpRight size={17} />
            </a>
        </div>
        {!canEdit && <p className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">صلاحيتك تسمح بالعرض فقط. تعديل الروابط يحتاج إلى صلاحية تعديل الصفحات.</p>}
        {error && <div ref={errorRef} tabIndex={-1} className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
            {error} {!loaded && <button type="button" onClick={() => void load()} className="mx-2 underline">إعادة المحاولة</button>}
        </div>}
        {loading ? <p role="status" className="py-12 text-center text-muted">جارٍ تحميل الروابط…</p> : loaded && <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4">
                <p className="text-sm text-muted">الرابط الفارغ أو المعطّل يظهر «قريبًا». الرابط الخاص باللغة له الأولوية على الرابط العام.</p>
                <span className={`text-xs font-semibold ${dirty ? "text-amber-700" : "text-green-700"}`} role="status">{dirty ? "تعديلات غير محفوظة" : "لا توجد تعديلات غير محفوظة"}</span>
            </div>
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
                <form onSubmit={event => { event.preventDefault(); void save(); }} className="min-w-0 space-y-4">
                    <fieldset disabled={!canEdit || saving} className="min-w-0 space-y-4">
                        {resources.map((resource, index) => {
                            const fixed = !resource.id.startsWith("custom-");
                            const campaign = getKitCampaign(resource);
                            const heading = resource.titles?.ar || KIT_COPY.ar.links[resource.id as KitLinkId] || resource.titles?.en;
                            return <article key={resource.id} className="rounded-2xl border border-line bg-white p-4 md:p-5" data-kit-editor={resource.id}>
                                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                    <h2 className="flex items-center gap-3 text-base font-bold text-ink"><span className="grid h-8 w-8 place-items-center rounded-full bg-brand/10 text-sm text-brand">{index + 1}</span>{heading}</h2>
                                    <div className="flex items-center gap-4">
                                        <label className="flex items-center gap-2 text-xs font-medium text-muted"><input type="checkbox" checked={resource.enabled !== false} onChange={event => update(resource.id, { enabled: event.target.checked })} className="h-4 w-4 accent-teal-700" />تفعيل الرابط</label>
                                        <div className="flex items-center gap-1">
                                            <button type="button" aria-label={`رفع ${heading}`} title="نقل الرابط للأعلى" disabled={index === 0} onClick={() => move(index, -1)} className="grid h-9 w-9 place-items-center rounded-lg text-brand hover:bg-brand/10 disabled:cursor-not-allowed disabled:opacity-35"><ArrowUp size={17} /></button>
                                            <button type="button" aria-label={`خفض ${heading}`} title="نقل الرابط للأسفل" disabled={index === resources.length - 1} onClick={() => move(index, 1)} className="grid h-9 w-9 place-items-center rounded-lg text-brand hover:bg-brand/10 disabled:cursor-not-allowed disabled:opacity-35"><ArrowDown size={17} /></button>
                                            <button type="button" aria-label={`حذف ${heading}`} title="حذف الرابط" onClick={() => { setResources(previous => previous.filter(item => item.id !== resource.id)); setDirty(true); setError(""); }} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-red-600 hover:bg-red-50"><Trash2 size={16} />حذف</button>
                                        </div>
                                    </div>
                                </div>
                                <label className="mb-1.5 block text-xs font-semibold text-muted" htmlFor={`${resource.id}-url`}>الرابط العام لجميع اللغات</label>
                                <input id={`${resource.id}-url`} value={resource.url || ""} onChange={event => update(resource.id, { url: event.target.value || null })} placeholder="https://… أو /kit/documents/file.pdf" dir="ltr" autoComplete="off" inputMode="url" maxLength={2048} className={fieldClass} />
                                <details className="mt-4" open={!fixed || undefined}>
                                    <summary className="cursor-pointer text-sm font-semibold text-brand">عناوين وروابط اللغات</summary>
                                    <div className="mt-4 grid gap-4 md:grid-cols-3">
                                        {KIT_LOCALES.map(language => <div key={language} className="min-w-0 space-y-2 rounded-xl bg-dashbg p-3">
                                            <p className="text-xs font-bold text-ink">{LOCALE_NAMES[language]}</p>
                                            <label className="block text-xs text-muted" htmlFor={`${resource.id}-${language}-title`}>عنوان الزر</label>
                                            <input id={`${resource.id}-${language}-title`} lang={language} dir={language === "ar" ? "rtl" : "ltr"} maxLength={160}
                                                value={resource.titles?.[language] || ""} placeholder={fixed ? KIT_COPY[language].links[resource.id as KitLinkId] : "عنوان الرابط"}
                                                onChange={event => update(resource.id, { titles: { ...resource.titles, [language]: event.target.value } })} className={fieldClass} />
                                            <label className="block text-xs text-muted" htmlFor={`${resource.id}-${language}-url`}>رابط خاص بهذه اللغة</label>
                                            <input id={`${resource.id}-${language}-url`} dir="ltr" inputMode="url" autoComplete="off" maxLength={2048}
                                                value={resource.localizedUrls?.[language] || ""} placeholder="اتركه فارغًا لاستخدام الرابط العام"
                                                onChange={event => {
                                                    const localizedUrls = { ...resource.localizedUrls };
                                                    if (event.target.value.trim()) localizedUrls[language] = event.target.value;
                                                    else delete localizedUrls[language];
                                                    update(resource.id, { localizedUrls });
                                                }} className={fieldClass} />
                                        </div>)}
                                    </div>
                                </details>
                                {campaign && <CampaignFoldersEditor resourceId={resource.id} folders={resource.folders || []} errorField={error ? errorField : ""}
                                    onChange={folders => update(resource.id, { folders })} />}
                                {!fixed && <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                    <label className="text-xs text-muted">الأيقونة<select value={resource.icon || "link"} onChange={event => update(resource.id, { icon: event.target.value as KitResource["icon"] })} className={`${fieldClass} mt-2`}>{Object.entries(iconLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                                    <label className="text-xs text-muted">اللون<select value={resource.tone} onChange={event => update(resource.id, { tone: event.target.value as KitResource["tone"] })} className={`${fieldClass} mt-2`}><option value="blue">أزرق</option><option value="green">أخضر</option><option value="gold">ذهبي</option></select></label>
                                </div>}
                            </article>;
                        })}
                        {resources.length === 0 && <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">لا توجد روابط. أضف رابطًا جديدًا، أو احفظ لإزالة جميع الروابط من الصفحة.</p>}
                        {KIT_CAMPAIGNS.filter(campaign => !resources.some(resource => getKitCampaign(resource) === campaign)).map(campaign =>
                            <button key={campaign} type="button" disabled={resources.length >= KIT_MAX_RESOURCES}
                                onClick={() => {
                                    setResources(previous => [...previous, createKitCampaign(campaign)]);
                                    setDirty(true);
                                    setError("");
                                }} className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-brand disabled:opacity-50">
                                <Plus size={17} />إضافة {KIT_COPY.ar.links[campaign]}
                            </button>
                        )}
                        <button type="button" onClick={addLink} disabled={resources.length >= KIT_MAX_RESOURCES} className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand/30 bg-brand/5 p-4 text-sm font-bold text-brand disabled:opacity-50"><Plus size={18} />إضافة رابط جديد</button>
                    </fieldset>
                    <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-lg">
                        <p className="text-xs text-muted">احفظ التعديلات لتظهر على الصفحة العامة.</p>
                        <button type="submit" disabled={!canEdit || saving || !dirty} className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white disabled:opacity-50"><Save size={17} />{saving ? "جارٍ الحفظ…" : "حفظ الروابط"}</button>
                    </div>
                </form>
                <aside className="self-start rounded-2xl border border-line bg-white p-4 xl:sticky xl:top-4">
                    <h2 className="mb-3 text-sm font-bold text-ink">معاينة الروابط قبل الحفظ</h2>
                    <div className="mb-4 flex rounded-xl bg-dashbg p-1" dir="ltr">{KIT_LOCALES.map(language => <button key={language} type="button" onClick={() => setPreviewLocale(language)} aria-pressed={previewLocale === language} className={`min-h-9 flex-1 rounded-lg px-1 text-xs font-semibold ${previewLocale === language ? "bg-brand text-white" : "text-muted"}`}>{LOCALE_NAMES[language]}</button>)}</div>
                    <div className="space-y-2" dir={previewLocale === "ar" ? "rtl" : "ltr"}>{resources.map(resource => {
                        const title = resource.titles?.[previewLocale] || resource.titles?.en || KIT_COPY[previewLocale].links[resource.id as KitLinkId];
                        const url = getKitResourceUrl(resource, previewLocale);
                        if (getKitCampaign(resource) && resource.enabled !== false) {
                            return <details key={resource.id} className="rounded-xl border border-line px-3 py-2.5 text-sm text-ink">
                                <summary className="cursor-pointer font-semibold">{title}</summary>
                                <ul className="mt-2 grid grid-cols-2 gap-2">
                                    {resource.folders?.map(folder => <li key={folder.id} className="flex min-w-0 items-center gap-2 rounded-lg bg-dashbg p-2">
                                        <Folder size={15} className={getKitFolderUrl(folder, previewLocale) ? "shrink-0 text-amber-600" : "shrink-0 text-muted"} />
                                        <span className="break-all">{getKitFolderTitle(folder, previewLocale) || "مجلد جديد"}</span>
                                    </li>)}
                                </ul>
                            </details>;
                        }
                        return <div key={resource.id} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2.5 text-sm text-ink"><LinkIcon size={15} className="shrink-0 text-brand" /><span className="min-w-0 flex-1 break-words">{title}</span><span className={`text-[10px] ${url ? "text-green-700" : "text-muted"}`}>{url ? "مفعّل" : KIT_COPY[previewLocale].comingSoon}</span></div>;
                    })}</div>
                    <p className="mt-4 text-xs leading-relaxed text-muted">المعاينة تشمل التعديلات غير المحفوظة. الرابط العام: <span dir="ltr" className="inline-block">destekol.org/kit</span></p>
                </aside>
            </div>
        </>}
    </div>;
}

function CampaignFoldersEditor({ resourceId, folders, errorField, onChange }: {
    resourceId: string;
    folders: KitFolder[];
    errorField: string;
    onChange: (folders: KitFolder[]) => void;
}) {
    function update(index: number, changes: Partial<KitFolder>) {
        onChange(folders.map((folder, position) => position === index ? { ...folder, ...changes } : folder));
    }

    return <section className="mt-5 space-y-3 border-t border-line pt-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-ink"><Folder size={18} />مجلدات الدول</h3>
        <p className="text-xs text-muted">أدخلي اسم الدولة بلغة واحدة على الأقل. أضيفي رابط Drive لكل لغة، أو استخدمي الرابط المشترك للغات التي تتركينها فارغة.</p>
        {folders.map((folder, index) => {
            const heading = getKitFolderTitle(folder, "ar") || "مجلد جديد";
            const urlField = `${resourceId}-folder-${folder.id}`;
            return <div key={folder.id} className="space-y-3 rounded-xl border border-line bg-dashbg p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="break-all text-sm font-semibold text-ink">{heading}</h4>
                    <div className="flex items-center gap-2">
                        <button type="button" aria-label={`رفع مجلد ${heading}`} disabled={index === 0}
                            onClick={() => onChange(moveKitResource(folders, index, -1))} className="rounded-lg p-2 text-brand hover:bg-white disabled:opacity-35"><ArrowUp size={17} /></button>
                        <button type="button" aria-label={`خفض مجلد ${heading}`} disabled={index === folders.length - 1}
                            onClick={() => onChange(moveKitResource(folders, index, 1))} className="rounded-lg p-2 text-brand hover:bg-white disabled:opacity-35"><ArrowDown size={17} /></button>
                        <button type="button" aria-label={`حذف مجلد ${heading}`} onClick={() => onChange(folders.filter(item => item.id !== folder.id))}
                            className="inline-flex items-center gap-1 rounded-lg p-2 text-xs font-semibold text-red-600 hover:bg-white"><Trash2 size={16} />حذف</button>
                    </div>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                    {[...KIT_LOCALES].reverse().map(language => <div key={language} className="min-w-0 space-y-3">
                        <label className="block space-y-1 text-xs text-muted">
                            <span>اسم الدولة · {LOCALE_NAMES[language]}</span>
                            <input dir={language === "ar" ? "rtl" : "ltr"} lang={language} value={folder.titles[language] || ""} maxLength={160}
                                onChange={event => update(index, { titles: { ...folder.titles, [language]: event.target.value } })} className={fieldClass} />
                        </label>
                        <FolderUrlField id={`${urlField}-${language}`} label={`رابط Google Drive · ${LOCALE_NAMES[language]}`}
                            value={folder.localizedUrls?.[language] || ""} invalid={errorField === `${urlField}-${language}`}
                            onChange={value => update(index, { localizedUrls: { ...folder.localizedUrls, [language]: value } })} />
                    </div>)}
                </div>
                <FolderUrlField id={urlField} label="رابط Google Drive المشترك (اختياري)" value={folder.url || ""}
                    invalid={errorField === urlField} onChange={value => update(index, { url: value || null })} />
            </div>;
        })}
        <button type="button" onClick={() => onChange([...folders, { id: crypto.randomUUID(), titles: {}, url: null }])}
            className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-semibold text-brand hover:bg-dashbg">
            <Plus size={16} />إضافة مجلد دولة
        </button>
    </section>;
}

function FolderUrlField({ id, label, value, invalid, onChange }: {
    id: string;
    label: string;
    value: string;
    invalid: boolean;
    onChange: (value: string) => void;
}) {
    return <div>
        <label className="block space-y-1 text-xs text-muted" htmlFor={id}>
            <span>{label}</span>
            <input id={id} dir="ltr" inputMode="url" value={value} maxLength={2048}
                aria-invalid={invalid || undefined} aria-describedby={invalid ? `${id}-error` : undefined}
                placeholder="https://drive.google.com/drive/folders/…" onChange={event => onChange(event.target.value)} className={fieldClass} />
        </label>
        {invalid && <p id={`${id}-error`} className="mt-1 text-xs text-red-700">ألصقي رابط Google Drive صالحًا في هذه الخانة.</p>}
    </div>;
}
