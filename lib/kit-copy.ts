import type { KitLinkId, KitLocale } from "@/lib/kit-config";

type KitCopy = {
    title: string;
    pageHeading: string;
    description: string;
    heroTitle: string;
    heroSubtitle: string;
    organization: string;
    tagline: string;
    languageLabel: string;
    linksLabel: string;
    comingSoon: string;
    newTab: string;
    footer: string;
    noLinks: string;
    noFolders: string;
    campaignDrive: string;
    links: Record<KitLinkId, string>;
};

export const KIT_COPY: Record<KitLocale, KitCopy> = {
    en: {
        title: "Marketing Kit for Visits | Destekol",
        pageHeading: "Making a Lasting Impact",
        description: "Destekol’s official marketing, humanitarian project and partnership materials. One permanent link in English, Turkish and Arabic.",
        heroTitle: "Making a Lasting Impact",
        heroSubtitle: "Humanitarian Action\nfor a More Sustainable World",
        organization: "Non-Profit NGO | Humanitarian & Development",
        tagline: "Making a Lasting Impact",
        languageLabel: "Choose your language",
        linksLabel: "Marketing and partnership resources",
        comingSoon: "Coming soon",
        newTab: "opens in a new tab",
        footer: "One fixed link for all languages",
        noLinks: "Resources will be added here soon.",
        noFolders: "Country folders will be added here soon.",
        campaignDrive: "Campaign folder on Google Drive",
        links: {
            website: "Official Website",
            brochure: "Organization Brochure",
            ramadan: "Ramadan 2027 Campaign",
            winter: "Winter Campaign",
            portfolio: "Programs & Projects Portfolio",
            sustainability: "Sustainability Report",
            video: "Promotional Video",
            partnerships: "Partnership Opportunities",
            contact: "Contact Us",
        },
    },
    tr: {
        title: "Kurumsal Ziyaretler İçin Tanıtım Kiti | Destekol",
        pageHeading: "Hayata Kalıcı Bir Etki",
        description: "Destekol’un resmî tanıtım, insani yardım projeleri ve iş birliği materyalleri. İngilizce, Türkçe ve Arapça için tek kalıcı bağlantı.",
        heroTitle: "Hayata Kalıcı Bir Etki",
        heroSubtitle: "Daha Sürdürülebilir Bir Dünya\nİçin İnsani Yardım",
        organization: "Kâr Amacı Gütmeyen STK | İnsani Yardım ve Kalkınma",
        tagline: "Hayata Kalıcı Bir Etki",
        languageLabel: "Dilinizi seçin",
        linksLabel: "Tanıtım ve iş birliği kaynakları",
        comingSoon: "Yakında",
        newTab: "yeni sekmede açılır",
        footer: "Tüm diller için tek kalıcı bağlantı",
        noLinks: "Kaynaklar yakında buraya eklenecek.",
        noFolders: "Ülke klasörleri yakında eklenecek.",
        campaignDrive: "Google Drive kampanya klasörü",
        links: {
            website: "Resmî Web Sitesi",
            brochure: "Kurumsal Tanıtım Broşürü",
            ramadan: "2027 Ramazan Kampanyası",
            winter: "Kış Kampanyası",
            portfolio: "Program ve Proje Portföyü",
            sustainability: "Sürdürülebilirlik Raporu",
            video: "Tanıtım Videosu",
            partnerships: "İş Birliği Fırsatları",
            contact: "Bize Ulaşın",
        },
    },
    ar: {
        title: "حقيبة التسويق للزيارات | Destekol",
        pageHeading: "أثرٌ للحياة",
        description: "المواد الرسمية للتعريف بدستك أول ومشاريعها الإنسانية وفرص الشراكة. رابط دائم واحد بالإنجليزية والتركية والعربية.",
        heroTitle: "أثرٌ للحياة",
        heroSubtitle: "عمل إنساني\nمن أجل عالم أكثر استدامة",
        organization: "منظمة غير ربحية للعمل الإنساني والتنمية",
        tagline: "أثرٌ للحياة",
        languageLabel: "اختر لغتك",
        linksLabel: "مواد التعريف والتسويق والشراكة",
        comingSoon: "قريبًا",
        newTab: "يفتح في علامة تبويب جديدة",
        footer: "رابط ثابت واحد لجميع اللغات",
        noLinks: "ستُضاف الروابط هنا قريبًا.",
        noFolders: "ستُضاف مجلدات الدول هنا قريبًا.",
        campaignDrive: "مجلد الحملة على Google Drive",
        links: {
            website: "الموقع الرسمي",
            brochure: "الكتيّب التعريفي بالمنظمة",
            ramadan: "حملة رمضان 2027",
            winter: "حملة الشتاء",
            portfolio: "ملف البرامج والمشاريع",
            sustainability: "تقرير الاستدامة",
            video: "الفيديو التعريفي",
            partnerships: "فرص الشراكة",
            contact: "تواصل معنا",
        },
    },
};
