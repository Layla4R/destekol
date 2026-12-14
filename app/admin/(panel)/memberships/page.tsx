"use client";
import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import { adminFetch } from "@/lib/admin-fetch";
import { LOCALES, LOCALE_NAMES, type Locale } from "@/lib/locales";
import {
  allFiles,
  entity,
  program,
  kinds,
  labels,
  ordered,
  states,
  translate,
  words,
  type Entity,
  type Words,
  type Section,
} from "@/lib/memberships";
import Memberships from "@/components/blocks/Memberships";
const api = "/api/admin/memberships";
const box = "rounded-xl border bg-white p-4 shadow-sm space-y-4";
const input =
  "w-full min-w-0 rounded-lg border bg-white p-2 text-sm text-gray-900";
const button =
  "rounded-lg border bg-white px-3 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50 disabled:opacity-50";
const primary =
  "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const grid = "grid gap-3 md:grid-cols-2 xl:grid-cols-3";
const publication = { draft: "مسودة", hidden: "مخفي", published: "منشور" };
const uuid = () => crypto.randomUUID();
const remove = <T,>(list: T[], item: T, refresh: () => void) => {
  if (confirm("تأكيد الحذف؟ يسري عند حفظ التعديلات.")) {
    list.splice(list.indexOf(item), 1);
    refresh();
  }
};
type Row = {
  revision: number;
  content: Section;
  pageId?: string;
  placed: boolean;
};
export default function MembershipAdmin() {
  const [row, setRow] = useState<Row>();
  const [locale, setLocale] = useState<Locale>("ar");
  const [edit, setEdit] = useState("");
  const [preview, setPreview] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [state, setState] = useState("");
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("جارٍ التحميل…");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const files = useRef(new Map<string, { file: File; url: string }>());
  function release() {
    files.current.forEach((x) => URL.revokeObjectURL(x.url));
    files.current.clear();
  }
  useEffect(() => {
    let live = true;
    adminFetch(api)
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (live) {
          setRow(data);
          setMessage("");
        }
      })
      .catch(() => {
        if (live)
          setMessage(
            "تعذر تحميل القسم. تحقق من الصلاحية وتجهيز قاعدة البيانات.",
          );
      });
    return () => {
      live = false;
      release();
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  if (!row) return <p className="p-6">{message}</p>;
  const s = structuredClone(row.content);
  const t = (w: Words) => translate(w, locale);
  const changed = () => {
    setRow({ ...row, content: s });
    setDirty(true);
    setMessage("");
  };
  const attach = (file: File) => {
    const key = "new-" + uuid();
    files.current.set(key, { file, url: URL.createObjectURL(file) });
    return key;
  };
  const url = (key: string) =>
    files.current.get(key)?.url || api + "?file=" + encodeURIComponent(key);
  async function save() {
    if (!row) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.set("content", JSON.stringify(s));
      form.set("revision", String(row.revision));
      for (const k of allFiles(s)) {
        const f = files.current.get(k);
        if (f) form.set(k, f.file);
      }
      const r = await adminFetch(api, {
        method: "PUT",
        headers: { "X-Membership-Editor": "1" },
        body: form,
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      release();
      setRow({ ...row, ...data });
      setDirty(false);
      setMessage(
        data.cleanupFailed
          ? "تم الحفظ وإلغاء الوصول. تعذر تنظيف ملف قديم من التخزين."
          : "تم الحفظ",
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "تعذر الحفظ");
    } finally {
      setBusy(false);
    }
  }
  function field<T extends object>(
    obj: T,
    k: keyof T,
    label: string,
    type = "text",
  ) {
    const value = String(obj[k] ?? "");
    const change = (v: string) => {
      Object.assign(obj, { [k]: type === "number" ? Number(v) : v });
      changed();
    };
    return (
      <label className="block text-xs font-semibold text-gray-600">
        {label}
        {type === "area" ? (
          <textarea
            className={input}
            rows={3}
            dir="auto"
            value={value}
            onChange={(e) => change(e.target.value)}
          />
        ) : (
          <input
            className={input}
            min={type === "number" ? 0 : undefined}
            dir="auto"
            type={type}
            value={value}
            onChange={(e) => change(e.target.value)}
          />
        )}
      </label>
    );
  }
  const tr = (w: Words, label: string, area = false) =>
    field(
      w,
      locale,
      label + " · " + locale.toUpperCase(),
      area ? "area" : "text",
    );
  const toggle = (
    label: string,
    checked: boolean,
    set: (v: boolean) => void,
  ) => (
    <label className="inline-flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => {
          set(e.target.checked);
          changed();
        }}
      />
      {label}
    </label>
  );
  const select = (
    label: string,
    value: string,
    options: string[][],
    set: (value: string) => void,
  ) => (
    <label className="block text-xs font-semibold">
      {label}
      <select
        className={input}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
  const upload = (
    label: string,
    image: boolean,
    put: (keys: string[]) => void,
    multiple = false,
  ) => (
    <label className="block text-xs">
      {label}
      <input
        type="file"
        className={input}
        accept={image ? ".png,.jpg,.jpeg,.svg,.webp" : ".pdf"}
        multiple={multiple}
        onChange={(ev) => {
          const list = Array.from(ev.target.files || []);
          ev.target.value = "";
          if (!list.length) return;
          if (
            !image &&
            list.some(
              (f) => f.type !== "application/pdf" || !/\.pdf$/i.test(f.name),
            )
          ) {
            alert("اختر ملف PDF فقط");
            return;
          }
          if (list.some((f) => f.size > (image ? 2 : 4) * 1024 * 1024)) {
            alert("تجاوز الحجم المسموح");
            return;
          }
          put(list.map(attach));
          changed();
        }}
      />
    </label>
  );
  const categories = ordered(s.categories).map((c) => [c.id, t(c.name) || "—"]);
  const publications = states.map((k) => [k, publication[k]]);
  function common(p: Entity | ReturnType<typeof program>) {
    return (
      <>
        <div className={grid}>
          {tr(p.name, "الاسم")}
          {tr(p.status, "حالة القبول أو التحقق")}
          {field(p, "order", "الترتيب", "number")}
          {select("النشر", p.publication, publications, (v) => {
            p.publication = v as Entity["publication"];
            changed();
          })}
          {field(p, "approved", "القبول", "date")}
          {field(p, "activated", "التفعيل", "date")}
          {field(p, "until", "الانتهاء", "date")}
        </div>
        {tr(p.description, "الوصف المختصر", true)}
        {field(p, "support", "الدعم والمنح والخصومات · داخلي", "area")}
        <details className="space-y-3">
          <summary className="cursor-pointer font-semibold">
            الشهادات والإثباتات ({p.docs.length})
          </summary>
          <p className="text-xs">
            PDF ثابت حتى 4MB للملف. لا ترفع بيانات حسابات أو هويات. الإثباتات
            خاصة دائمًا.
          </p>
          {p.docs.map((d) => (
            <div className={box} key={d.key}>
              <div className="flex flex-wrap items-center gap-3">
                {d.proof
                  ? "إثبات داخلي"
                  : toggle("شهادة عامة", d.public, (v) => (d.public = v))}
                <a
                  className={button}
                  href={url(d.key)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  معاينة PDF
                </a>
                <a
                  className={button}
                  download="document.pdf"
                  href={
                    url(d.key) + (files.current.has(d.key) ? "" : "&download=1")
                  }
                >
                  تنزيل
                </a>
                <button
                  className={button}
                  onClick={() => remove(p.docs, d, changed)}
                >
                  حذف الملف
                </button>
              </div>
              {upload("استبدال الملف", false, ([k]) => {
                d.key = k;
                d.public = false;
                d.token = "";
              })}
            </div>
          ))}
          {["شهادة PDF", "إثبات داخلي"].map((title, i) => (
            <div key={title}>
              {upload(
                "إضافة " + title,
                false,
                (keys) =>
                  keys.forEach((key) =>
                    p.docs.push({ key, proof: !!i, public: false, token: "" }),
                  ),
                true,
              )}
            </div>
          ))}
        </details>
      </>
    );
  }
  const active = s.entities.find((e) => e.id === edit);
  const filtered = ordered(s.entities).filter(
    (e) =>
      (!category || category === e.category) &&
      (!state || state === e.publication) &&
      (!status || status === t(e.status)) &&
      [e.official, e.abbr, ...Object.values(e.name)]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const shown = s.entities.find((e) => e.id === preview);
  const open = (id: string) => {
    setEdit(id);
    setPreview("");
    requestAnimationFrame(() =>
      document.getElementById("member-editor")?.scrollIntoView(),
    );
  };
  const show = (id: string) => {
    setPreview(id);
    requestAnimationFrame(() =>
      document.getElementById("member-preview")?.scrollIntoView(),
    );
  };
  return (
    <div className="p-4 md:p-7 space-y-5 text-gray-900" dir="rtl">
      <header className={box}>
        <h1 className="text-2xl font-bold">{t(labels.menu)}</h1>
        <a
          href={row.pageId ? "/admin/pages/" + row.pageId : "/admin/pages"}
          className="text-sm text-indigo-600 underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          {row.placed
            ? "تغيير موضع القسم في الصفحة الرئيسية"
            : "أضف قسم العضويات أو أظهره في محرّر الصفحة الرئيسية ثم احفظ الصفحة"}{" "}
          ↗
        </a>
      </header>
      <div className="sticky top-0 z-10 flex flex-wrap gap-2 items-center bg-white p-3 border rounded-xl">
        {LOCALES.map((l) => (
          <button
            key={l}
            className={locale === l ? primary : button}
            onClick={() => {
              setLocale(l);
              setStatus("");
            }}
          >
            {LOCALE_NAMES[l]}
          </button>
        ))}
        <button disabled={busy} className={button} onClick={() => show("all")}>
          معاينة القسم
        </button>
        <button disabled={busy} className={primary} onClick={save}>
          {busy ? "جارٍ الحفظ…" : row.revision ? "حفظ التعديلات" : "إنشاء القسم"}
        </button>
        <span role="status" className="text-sm">
          {message || (dirty ? "تغييرات غير محفوظة" : "")}
        </span>
      </div>
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <details className={box} open={!row.revision || undefined}>
          <summary className="font-bold cursor-pointer">
            إعدادات القسم والتصنيفات ({s.categories.length})
          </summary>
          {toggle("تفعيل القسم", s.visible, (v) => (s.visible = v))}
          {tr(s.title, "العنوان")}
          {tr(s.intro, "السطر المختصر تحت العنوان")}
          {tr(s.description, "الوصف التعريفي", true)}
          {s.categories.map((c) => (
            <div key={c.id} className={grid}>
              {tr(c.name, "اسم التصنيف")}
              {tr(c.tab, "عنوان التبويب المختصر")}
              {field(c, "order", "الترتيب", "number")}
              <div className="flex gap-2">
                {toggle("ظاهر", c.visible, (v) => (c.visible = v))}
                <button
                  className={button}
                  onClick={() =>
                    s.entities.some((e) => e.category === c.id)
                      ? alert("انقل الجهات إلى تصنيف آخر أولاً")
                      : remove(s.categories, c, changed)
                  }
                >
                  حذف التصنيف
                </button>
              </div>
            </div>
          ))}
          <button
            className={button}
            onClick={() => {
              s.categories.push({
                tab: words(),
                id: uuid(),
                name: words(),
                order: s.categories.length + 1,
                visible: true,
              });
              changed();
            }}
          >
            إضافة تصنيف
          </button>
        </details>
        <section className={box}>
          <div className="flex flex-wrap gap-2 items-end">
            <label className="text-xs">
              البحث
              <input
                className={input}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {select(
              "التصنيف",
              category,
              [["", "الكل"], ...categories],
              setCategory,
            )}
            {select(
              "حالة النشر",
              state,
              [["", "الكل"], ...publications],
              setState,
            )}
            {select(
              "حالة العلاقة",
              status,
              [
                ["", "الكل"],
                ...Array.from(
                  new Set(s.entities.map((e) => t(e.status)).filter(Boolean)),
                ).map((x) => [x, x]),
              ],
              setStatus,
            )}
            <button
              className={primary}
              disabled={!categories.length}
              onClick={() => {
                const id = uuid();
                s.entities.push({
                  ...entity(),
                  id,
                  category: category || categories[0][0],
                  order: s.entities.length + 1,
                });
                changed();
                open(id);
              }}
            >
              إضافة جهة
            </button>
          </div>
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-sm text-start whitespace-nowrap">
              <thead>
                <tr>
                  {[
                    "الجهة",
                    "الاختصار",
                    "التصنيف",
                    "العلاقة",
                    "الحالة",
                    "البرامج",
                    "الانضمام أو القبول",
                    "الانتهاء",
                    "النشر",
                    "الشهادة",
                    "الترتيب",
                    "آخر تعديل",
                    "الإجراءات",
                  ].map((h) => (
                    <th className="p-2 text-start" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr key={e.id} className="border-t">
                    <td className="py-3 px-2 sticky right-0 bg-white">
                      {e.logo && (
                        <Image
                          unoptimized
                          width={40}
                          height={32}
                          className="inline w-10 h-8 object-contain"
                          src={url(e.logo)}
                          alt=""
                        />
                      )}
                      <button
                        className="text-indigo-600"
                        onClick={() => open(e.id)}
                      >
                        {e.official || "جهة جديدة"}
                      </button>
                    </td>
                    {[
                      e.abbr,
                      categories.find(([id]) => id === e.category)?.[1],
                      t(e.relationship),
                      t(e.status),
                      e.programs.map((p) => t(p.name)).join("، "),
                      e.joined || e.approved,
                      e.until,
                      publication[e.publication],
                      e.docs.some((d) => !d.proof) ? "متوفرة" : "—",
                      e.order,
                      e.updated.slice(0, 10),
                    ].map((v, i) => (
                      <td className="p-2" key={i}>
                        {v ?? "—"}
                      </td>
                    ))}
                    <td>
                      <button className={button} onClick={() => open(e.id)}>
                        تعديل
                      </button>
                      <button className={button} onClick={() => show(e.id)}>
                        معاينة
                      </button>
                      <button
                        className={button}
                        onClick={() => {
                          e.publication =
                            e.publication === "published"
                              ? "hidden"
                              : "published";
                          changed();
                        }}
                      >
                        {e.publication === "published" ? "إخفاء" : "نشر"}
                      </button>
                      <button
                        className={button}
                        onClick={() => remove(s.entities, e, changed)}
                      >
                        حذف
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        {active && (
          <section id="member-editor" className={box + " scroll-mt-32"}>
            <div className="flex flex-wrap gap-2 items-center">
              <h2 className="font-bold">{active.official || "جهة جديدة"}</h2>
              <button className={button} onClick={() => show(active.id)}>
                معاينة البطاقة
              </button>
              <button className={button} onClick={() => setEdit("")}>
                طي النموذج
              </button>
            </div>
            <div className={grid}>
              {field(active, "official", "الاسم الرسمي")}
              {field(active, "abbr", "الاختصار")}
              {select("تصنيف الجهة", active.category, categories, (v) => {
                active.category = v;
                changed();
              })}
              {tr(active.relationship, "نوع العلاقة")}
              {tr(active.caption, "سطر العلاقة تحت الشعار")}
              {field(active, "joined", "الانضمام", "date")}
              {field(active, "verified", "التحقق", "date")}
            </div>
            {common(active)}
            {tr(active.detail, "التفاصيل", true)}
            <details className="space-y-3">
              <summary className="cursor-pointer font-semibold">
                الشعار والإذن
              </summary>
              {active.textOnly ? (
                <p>عرض نصي فقط وفق سياسة البرنامج</p>
              ) : (
                <>
                  {active.logo && (
                    <div>
                      <Image
                        unoptimized
                        width={128}
                        height={80}
                        className="w-32 h-20 object-contain"
                        src={url(active.logo)}
                        alt={t(active.alt)}
                      />
                      <button
                        className={button}
                        onClick={() => {
                          active.logo = "";
                          active.showLogo = false;
                          changed();
                        }}
                      >
                        حذف الشعار
                      </button>
                    </div>
                  )}
                  {upload(
                    "رفع أو استبدال الشعار · PNG، JPG، WebP، SVG بسيط حتى 2MB",
                    true,
                    ([key]) => {
                      active.logo = key;
                      active.showLogo = false;
                      active.permission = "pending";
                    },
                  )}
                  <div className={grid}>
                    {tr(active.alt, "النص البديل")}
                    {field(active, "source", "رابط مصدر الشعار الرسمي", "url")}
                    {select(
                      "إذن الاستخدام",
                      active.permission,
                      [
                        ["pending", "بانتظار التحقق"],
                        ["allowed", "مسموح"],
                        ["blocked", "ممنوع"],
                      ],
                      (v) => {
                        active.permission = v as Entity["permission"];
                        if (v !== "allowed") active.showLogo = false;
                        changed();
                      },
                    )}
                  </div>
                  {toggle(
                    "عرض الشعار بعد التحقق من الإذن",
                    active.showLogo,
                    (v) => (active.showLogo = v),
                  )}
                </>
              )}
            </details>
            <details className="space-y-3">
              <summary className="cursor-pointer font-semibold">
                الروابط ({active.links.length})
              </summary>
              {active.links.map((link, i) => (
                <div key={i} className={grid}>
                  {select(
                    "نوع الرابط",
                    link.kind,
                    kinds.map((k) => [
                      k,
                      k === "extra" ? "إضافي" : t(labels[k]),
                    ]),
                    (v) => {
                      link.kind = v as typeof link.kind;
                      changed();
                    },
                  )}
                  <label className="text-xs">
                    الرابط
                    <input
                      type="url"
                      dir="ltr"
                      className={input}
                      value={link.url}
                      onChange={(ev) => {
                        link.url = ev.target.value;
                        link.checked = false;
                        changed();
                      }}
                    />
                  </label>
                  {tr(link.label, "اسم الزر")}
                  {toggle(
                    "تحققت من الرابط وأوافق على عرضه",
                    link.checked,
                    (v) => (link.checked = v),
                  )}
                  <button
                    className={button}
                    onClick={() => remove(active.links, link, changed)}
                  >
                    حذف الرابط
                  </button>
                </div>
              ))}
              <button
                className={button}
                onClick={() => {
                  active.links.push({
                    kind: active.links.length ? "extra" : "website",
                    url: "",
                    checked: false,
                    label: words(),
                  });
                  changed();
                }}
              >
                إضافة رابط
              </button>
            </details>
            <details className="space-y-3">
              <summary className="cursor-pointer font-semibold">
                البرامج الفرعية ({active.programs.length})
              </summary>
              {active.programs.map((p) => (
                <details key={p.id} className={box}>
                  <summary className="cursor-pointer">
                    {t(p.name) || "برنامج جديد"} · {publication[p.publication]}
                  </summary>
                  {common(p)}
                  <div className={grid}>
                    {tr(p.activation, "حالة التفعيل")}
                    {field(p, "start", "بداية البرنامج", "date")}
                    <label className="text-xs">
                      رابط البرنامج
                      <input
                        type="url"
                        dir="ltr"
                        className={input}
                        value={p.url}
                        onChange={(ev) => {
                          p.url = ev.target.value;
                          p.checked = false;
                          changed();
                        }}
                      />
                    </label>
                    {toggle(
                      "تحققت من رابط البرنامج",
                      p.checked,
                      (v) => (p.checked = v),
                    )}
                  </div>
                  <button
                    className={button}
                    onClick={() => remove(active.programs, p, changed)}
                  >
                    حذف البرنامج
                  </button>
                </details>
              ))}
              <button
                className={button}
                onClick={() => {
                  active.programs.push({
                    ...program(),
                    id: uuid(),
                    order: active.programs.length + 1,
                  });
                  changed();
                }}
              >
                إضافة برنامج فرعي
              </button>
            </details>
            {field(active, "registered", "اسم الجمعية المسجل · داخلي")}
            {field(active, "notes", "الملاحظات وإثبات القبول · داخلي", "area")}
          </section>
        )}
      </fieldset>
      {preview && (
        <div id="member-preview" className={box + " scroll-mt-32"}>
          <button className={button} onClick={() => setPreview("")}>
            إغلاق المعاينة
          </button>
          <Memberships
            preview={url}
            locale={locale}
            section={{
              ...s,
              visible: true,
              ...(shown
                ? {
                    categories: s.categories.map((c) => ({
                      ...c,
                      visible: true,
                    })),
                    entities: [{ ...shown, publication: "published" }],
                  }
                : {}),
            }}
          />
        </div>
      )}
    </div>
  );
}
