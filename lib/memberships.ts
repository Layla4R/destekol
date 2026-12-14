import { LOCALES, type Locale } from "./locales";
export const words = (ar = "", en = "", tr = "", fr = "") => ({
  ar,
  en,
  tr,
  fr,
});
export type Words = ReturnType<typeof words>;
export const labels = {
  menu: words(
    "العضويات وبرامج الدعم",
    "Memberships & Support Programs",
    "Üyelikler ve Destek Programları",
    "Adhésions et programmes de soutien",
  ),
  website: words(
    "الموقع الرسمي",
    "Official Website",
    "Resmî Web Sitesi",
    "Site officiel",
  ),
  verify: words(
    "التحقق من العضوية",
    "Verify Membership",
    "Üyeliği Doğrula",
    "Vérifier l’adhésion",
  ),
  directory: words(
    "دليل الأعضاء",
    "Members Directory",
    "Üye Listesi",
    "Annuaire des membres",
  ),
  profile: words(
    "ملف الجمعية",
    "Association profile",
    "Dernek profili",
    "Profil de l’association",
  ),
  network: words(
    "الشبكة الوطنية",
    "National network",
    "Ulusal ağ",
    "Réseau national",
  ),
  info: words(
    "معلومات البرنامج",
    "Program Information",
    "Program Bilgileri",
    "Informations sur le programme",
  ),
  certificate: words(
    "عرض الشهادة",
    "View Certificate",
    "Belgeyi Görüntüle",
    "Voir le certificat",
  ),
  programs: words(
    "عرض البرامج",
    "View Programs",
    "Programları Görüntüle",
    "Voir les programmes",
  ),
  details: words("التفاصيل", "Details", "Ayrıntılar", "Détails"),
  joined: words("الانضمام", "Joined", "Katılım", "Adhésion"),
  approved: words("القبول", "Approved", "Kabul", "Acceptation"),
  until: words(
    "انتهاء العضوية أو البرنامج",
    "Valid until",
    "Geçerlilik sonu",
    "Valable jusqu’au",
  ),
  close: words("إغلاق", "Close", "Kapat", "Fermer"),
  included: words("البرامج الفرعية", "Programs", "Programlar", "Programmes"),
};
export const kinds = [
  "website",
  "verify",
  "directory",
  "profile",
  "network",
  "info",
  "extra",
] as const;
export const states = ["draft", "published", "hidden"] as const;
export type Doc = {
  key: string;
  proof: boolean;
  public: boolean;
  token: string;
};
export type Link = {
  kind: (typeof kinds)[number];
  label: Words;
  url: string;
  checked: boolean;
};
function base() {
  return {
    id: "",
    order: 0,
    name: words(),
    description: words(),
    status: words(),
    publication: "draft" as (typeof states)[number],
    docs: [] as Doc[],
    support: "",
    approved: "",
    activated: "",
    until: "",
  };
}
export function program() {
  return { ...base(), activation: words(), start: "", url: "", checked: false };
}
export function entity() {
  return {
    ...base(),
    official: "",
    abbr: "",
    category: "",
    relationship: words(),
    caption: words(),
    detail: words(),
    joined: "",
    verified: "",
    notes: "",
    registered: "",
    logo: "",
    alt: words(),
    source: "",
    permission: "pending" as "pending" | "allowed" | "blocked",
    showLogo: false,
    textOnly: false,
    links: [] as Link[],
    programs: [] as ReturnType<typeof program>[],
    updated: "",
  };
}
export type Entity = ReturnType<typeof entity>;
export type Category = {
  tab: Words;
  id: string;
  name: Words;
  order: number;
  visible: boolean;
};
export function empty() {
  return {
    title: words(),
    intro: words(),
    description: words(),
    visible: false,
    position: 0,
    categories: [] as Category[],
    entities: [] as Entity[],
  };
}
export type Section = ReturnType<typeof empty>;
export const translate = (w: Words, l: string) =>
  (LOCALES.includes(l as Locale) && w[l as Locale]) ||
  w.en ||
  w.ar ||
  LOCALES.map((k) => w[k]).find(Boolean) ||
  "";
export const ordered = <T extends { order: number }>(a: T[]) =>
  [...a].sort((a, b) => a.order - b.order);
export const logoVisible = (e: Entity) =>
  !!(
    e.logo &&
    e.showLogo &&
    e.permission === "allowed" &&
    e.source &&
    !e.textOnly
  );
export function groups(s: Section) {
  return ordered(s.categories)
    .filter((c) => c.visible)
    .map((c) => ({
      ...c,
      items: ordered(
        s.entities.filter(
          (e) => e.category === c.id && e.publication === "published",
        ),
      ),
    }))
    .filter((c) => c.items.length);
}
export function allFiles(s: Section) {
  return s.entities
    .flatMap((e) => [
      e.logo,
      ...[e, ...e.programs].flatMap((p) => p.docs.map((d) => d.key)),
    ])
    .filter(Boolean);
}
export function resolvePublic(s: Section, token: string) {
  if (!s.visible || !token) return;
  for (const c of groups(s))
    for (const e of c.items) {
      if (logoVisible(e) && e.logo === token) return e.logo;
      for (const p of [e, ...e.programs])
        if (p.publication === "published") {
          const d = p.docs.find(
            (d) => !d.proof && d.public && d.token === token,
          );
          if (d) return d.key;
        }
    }
}
export function placeSection(sections: any[], section: Section | null) {
  const marker = sections.find((x) => x.type === "memberships");
  const result = sections.filter((x) => x.type !== "memberships");
  if (
    marker &&
    section?.visible &&
    groups(section).length &&
    marker.props?.hidden !== true
  ) {
    const position = sections.indexOf(marker);
    result.splice(position, 0, {
      id: marker?.id || "membership-section",
      type: "memberships",
      props: {},
    });
  }
  return result;
}
export function safeLink(url: string) {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      u.hostname.includes(".") &&
      !/^[\d.]+$/.test(u.hostname) &&
      !u.hostname.endsWith(".localhost") &&
      !u.port
    );
  } catch {
    return false;
  }
}
