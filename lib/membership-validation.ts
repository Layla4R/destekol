import {
  empty,
  entity,
  program,
  kinds,
  states,
  words,
  translate,
  safeLink,
  type Section,
  allFiles,
} from "./memberships";

export class InvalidMembership extends Error {}
function check(ok: unknown, msg = "بيانات غير صالحة") {
  if (!ok) throw new InvalidMembership(msg);
}
const examples: Record<string, unknown> = {
  categories: { id: "", name: words(), tab: words(), order: 0, visible: true },
  entities: entity(),
  programs: program(),
  docs: { key: "", public: false, proof: false, token: "" },
  links: { url: "", checked: false, kind: "", label: words() },
};
// Only accept fields supported by this editor, including each localized string.
function shape(value: any, model: any, key = "") {
  if (Array.isArray(model)) {
    check(Array.isArray(value));
    for (const row of value) shape(row, examples[key]);
  } else if (typeof model === "object") {
    check(
      value &&
        typeof value === "object" &&
        Object.keys(value).length === Object.keys(model).length,
    );
    for (const k of Object.keys(model)) shape(value[k], model[k], k);
  } else {
    check(typeof value === typeof model);
    if (typeof value === "number")
      check(Number.isSafeInteger(value) && value >= 0);
    if (typeof value === "string") {
      check(value.length <= 12000 && !value.includes("\0"));
      if (
        [
          "joined",
          "start",
          "approved",
          "activated",
          "verified",
          "until",
        ].includes(key) &&
        value
      )
        check(
          /^\d{4}-\d\d-\d\d$/.test(value) &&
            Number.isFinite(Date.parse(value)) &&
            new Date(value).toISOString().startsWith(value),
          "تاريخ غير صالح",
        );
      if (["url", "source"].includes(key) && value)
        check(safeLink(value), "استخدم رابط HTTPS صالحاً");
    }
  }
}
export function validate(s: Section, old: Section, uploads: Set<string>) {
  shape(s, empty());
  const ids = new Set<string>();
  function unique(id: string) {
    check(/^[a-zA-Z0-9_-]{1,80}$/.test(id) && !ids.has(id));
    ids.add(id);
  }
  if (s.visible) check(translate(s.title, "ar").trim(), "أدخل عنوان القسم");
  for (const c of s.categories) {
    unique(c.id);
    check(translate(c.name, "ar").trim(), "أدخل اسم التصنيف");
  }
  for (const e of s.entities) {
    const prev = old.entities.find((row) => row.id === e.id);
    check(
      e.official.trim() && s.categories.some((c) => c.id === e.category),
      "أدخل الاسم الرسمي وحدد التصنيف",
    );
    check(["pending", "allowed", "blocked"].includes(e.permission));
    e.textOnly = prev?.textOnly || false;
    if (e.textOnly) {
      e.showLogo = false;
      e.permission = "blocked";
      check(!e.logo);
    }
    if (e.showLogo)
      check(
        e.logo && e.permission === "allowed" && e.source,
        "أضف الشعار ومصدره وإذن الاستخدام أولاً",
      );
    if (e.logo && e.logo !== prev?.logo) check(uploads.has(e.logo));
    for (const link of e.links) {
      check(kinds.includes(link.kind) && link.url, "رابط ناقص");
      if (link.kind === "extra")
        check(translate(link.label, "ar").trim(), "أدخل عنوان الرابط الإضافي");
    }
    for (const p of [e, ...e.programs]) {
      unique(p.id);
      check(states.includes(p.publication));
      if (p !== e) check(translate(p.name, "ar").trim(), "أدخل اسم البرنامج");
      const previous = [prev, ...(prev?.programs || [])].find(
        (item) => item?.id === p.id,
      );
      for (const doc of p.docs) {
        const was = previous?.docs.find((d) => d.key === doc.key);
        check(uploads.has(doc.key) || (was && was.proof === doc.proof));
        if (doc.proof) doc.public = false;
        doc.token = doc.public ? was?.token || crypto.randomUUID() : "";
      }
    }
    e.updated = prev?.updated || "";
    if (JSON.stringify(e) !== JSON.stringify(prev))
      e.updated = new Date().toISOString();
  }
  const files = allFiles(s);
  check(
    files.length === new Set(files).size &&
      [...uploads].every((k) => files.includes(k)),
  );
}
export async function inspect(file: File, logo: boolean) {
  check(
    file.size > 0 && file.size <= (logo ? 2 : 4) * 1024 * 1024,
    "الحجم الأقصى 2MB للشعار و4MB للمستند",
  );
  const bytes = Buffer.from(await file.arrayBuffer());
  const raw = bytes.toString("latin1");
  const ext = file.name.split(".").pop()?.toLowerCase();
  let valid = false;
  if (!logo && ext === "pdf" && file.type === "application/pdf") {
    const decoded = raw
      .replace(/#([a-f\d]{2})/gi, (_, hex) =>
        String.fromCharCode(parseInt(hex, 16)),
      )
      .replace(/\/OpenAction\s*\[\s*\d+\s+0\s+R\s*\/FitH\s+null\s*\]/g, "");
    valid =
      /^%PDF-\d\.\d/.test(raw) &&
      /%%EOF\s*$/.test(raw) &&
      raw.includes("startxref") &&
      /\/Type\s*\/Page\b/.test(raw) &&
      !/\/(?:JS|JavaScript|OpenAction|AA|Launch|EmbeddedFiles?|ObjStm|Encrypt|XFA|RichMedia|SubmitForm|ImportData|GoToR|URI|AcroForm|Sound|Movie)\b/i.test(
        decoded,
      );
  }
  if (logo) {
    if (ext === "png" && file.type === "image/png")
      valid =
        raw.startsWith("\x89PNG\r\n\x1a\n") &&
        raw.slice(12, 16) === "IHDR" &&
        raw.slice(-8, -4) === "IEND";
    if ((ext === "jpg" || ext === "jpeg") && file.type === "image/jpeg")
      valid = raw.startsWith("\xff\xd8\xff") && raw.endsWith("\xff\xd9");
    if (ext === "webp" && file.type === "image/webp")
      valid =
        raw.startsWith("RIFF") &&
        raw.slice(8, 15) === "WEBPVP8" &&
        bytes.readUInt32LE(4) === bytes.length - 8;
    if (ext === "svg" && file.type === "image/svg+xml") {
      const svg = bytes
        .toString("utf8")
        .trim()
        .replace(/^<\?xml[^>]*>\s*/, "");
      valid =
        /^<svg[\s>]/.test(svg) &&
        /<\/svg>$/.test(svg) &&
        !/[&\\\0]|<!|<\?|(?:href|src|style|on\w+)\s*=|url\s*\(|@(import|font)/i.test(
          svg.replace(/clip-path="url\(#[\w.-]+\)"/g, ""),
        ) &&
        !/<(?!\/?(?:svg|g|path|rect|line|circle|ellipse|polygon|polyline|title|desc|defs|linearGradient|radialGradient|stop|clipPath)(?:\s|\/?>))/.test(
          svg,
        );
    }
  }
  check(
    valid,
    "ملف غير صالح أو يحتوي على عناصر غير مدعومة. استخدم صورة أو PDF ثابتاً",
  );
  return { bytes, key: crypto.randomUUID() + "." + ext, type: file.type };
}
