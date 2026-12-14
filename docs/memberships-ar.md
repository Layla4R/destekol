# قسم العضويات وبرامج الدعم

## المعاينة المحلية

- [الصفحة الرئيسية](http://localhost:3002/ar#memberships) و[شاشة العضويات](http://localhost:3002/admin/memberships) و[محرّر الرئيسية](http://localhost:3002/admin/pages/52483245-98c8-4a1d-8a49-9ff91ac5d531).
- حساب المعاينة المحلي في `private/preview-login.txt` فقط. لا تستخدم بيانات الدخول الفعلية هنا. المعاينة تعمل من المشروع نفسه مع PostgreSQL محلي عبر PGlite ومحوّل محلي يحاكي مسارات Supabase المطلوبة. تُقرأ بيانات الرئيسية والقوائم والترجمات من لقطة المحتوى المنشور في private/published.json، دون استيراد حسابات المستخدمين. تحتوي الرئيسية على الواجهة والمشاريع وصندوق الخير والقصص والنشرة البريدية ثم العضويات.
- عند إيقاف المعاينة، شغّل `node private/tools/preview.mjs` من مجلد المشروع. بعد ظهور local only، افتح نافذة PowerShell ثانية من المجلد نفسه ونفّذ `. ./private/local.ps1` ثم `npm.cmd run dev -- -p 3002 -H 127.0.0.1`. ملفات المعاينة الخاصة متاحة على هذا الجهاز فقط. لا ترفع مجلد private إلى Git أو الاستضافة.
- لإضافة القسم في بيئة مجهّزة، افتح الصفحات ثم الرئيسية بالعربية واضغط Add Block ثم «العضويات وبرامج الدعم». يُضاف في النهاية ويمكن نقله وإخفاؤه. احفظ الصفحة. إدارة البيانات من رابط خصائص القسم أو القائمة الجانبية. يتطلب التحرير صلاحية memberships.manage، ويحتاج ترتيب الصفحة إلى صلاحيتها المعتادة.
- اختر لغة الإدخال، عدّل الحقول، عاين البطاقة أو القسم ثم احفظ. الترتيب تصاعدي. لا يظهر تصنيف فارغ. لا تظهر الروابط قبل تأكيد مراجعتها. المرفقات الداخلية لا تظهر للجمهور. تتطلب الشعارات مصدرًا وإذنًا وتفعيل العرض.
- يدعم الرفع صور PNG وJPG وWebP وSVG بسيط حتى 2 ميغابايت وPDF ثابت حتى 4 ميغابايت للملف. قد تُرفض ملفات PDF المعقدة أو التفاعلية وملفات SVG التي تحوي تنسيقات مضمّنة. فحص الصيغة والمحتوى لا يغني عن فحص البرمجيات الضارة.

## المحتوى المحلي

- العضويات المؤسسية الدولية تشمل Anna Lindh Foundation وGlobal Waste Cleaning Network وGlobal Alliance for Communities.
- الشبكات والمبادرات تشمل AGWA دون إثبات صفة مؤسسية وADDC بعضوية فردية ومتابعة تحديثات UN SDG Action Campaign.
- التحقق والدعم يشمل Goodstack وTechSoup Türkiye وGoogle for Nonprofits وMicrosoft Elevate for Nonprofits وOpenAI for Nonprofits وAdobe for Nonprofits وZoho for Nonprofits وAsana for Nonprofits.
- البرامج المعروضة محليًا تشمل Google Workspace وYouTube وGoogle Ad Grants وGoogle Maps Platform Credits وMicrosoft Azure وMicrosoft 365 وAdobe Express Premium. سجّلنا الحالات السابقة كما وردت دون افتراض تفعيل حالي للإعلانات والخرائط وAzure.
- المسودات هي Anthropic – Claude for Nonprofits وAdobe Acrobat Pro وAdobe Creative Cloud Pro. تحتاج إثبات القبول والتفعيل ونوع الترخيص قبل النشر.
- شهادة GWCN محفوظة داخليًا من 2026-12-01 إلى 2031-11-30. يظهر اسم الجمعية كما في الشهادة في بيانات الإدارة فقط. لا توجد شهادات أخرى مرفوعة. يلزم توفير الإثباتات الأصلية التي ترغب بأرشفتها بعد حجب البيانات الحساسة.
- عُرضت شعارات [ALF](https://alf.website/wp-content/uploads/2024/10/alf_logo_2012-1.png) و[GWCN](https://gwcnweb.org/wp-content/uploads/2020/10/GWCN-logo.png) و[GAC](https://globalallianceforcommunities.org/wp-content/uploads/2024/03/GAC_horiz-logo@2x.png) بإذن أكده المستخدم. خُزّنت شعارات AGWA وADDC وGoodstack داخل الإدارة بانتظار إذن العرض. بقية الجهات نصية. [سياسة Google](https://support.google.com/nonprofits/answer/10162421?hl=en) تمنع عرض شعار البرنامج. لا يُستعمل شعار الأمم المتحدة.
- تعذر فتح https://alf.website/ وhttps://www.techsoupturkiye.org.tr/ عند المراجعة. بقيت الروابط خارج العرض العام. فتح أدلة الأعضاء أو صفحات البرامج لا يثبت بحد ذاته حالة حساب الجمعية. لا يوجد رابط تحقق عام مباشر لـ Goodstack.

## الربط والتخزين

- أُنشئت الملفات `app/admin/(panel)/memberships/page.tsx` و`components/blocks/Memberships.tsx` و`components/blocks/MembershipWall.tsx` و`lib/memberships.ts` و`lib/membership-store.ts` و`lib/membership-validation.ts` و`tests/memberships.test.ts` و`scripts/seed-memberships.ts` وملفا المسارين أدناه والترحيل وهذا التقرير.
- عُدّلت `app/[locale]/page.tsx` و`components/admin/AdminSidebar.tsx` و`components/blocks/BlockRenderer.tsx` و`components/editor/CanvasPreview.tsx` و`components/editor/Inspector.tsx` و`components/editor/PageEditor.tsx` و`lib/blocks.ts` و`lib/admin-policy.ts` و`lib/permissions.ts`. لم تتغير ملفات الألوان أو الخطوط أو الشعار أو الهيدر أو الفوتر أو إعدادات الاستضافة.
- في `app/api/admin/memberships/route.ts` يقرأ GET القسم ومرفقاته الخاصة ويحفظ PUT المحتوى والمرفقات مع فحص النسخة والصلاحية. في `app/api/membership-files/[token]/route.ts` يتحقق GET من حالة الصفحة والقسم والتصنيف والجهة والبرنامج والمستند عند كل طلب. إلغاء العلنية يبطل رمز الشهادة. لا يمكن استرجاع نسخ سبق للزوار تنزيلها.
- الترحيل `supabase/migrations/20261214000100_membership_section.sql` ينشئ جدول `destekol.membership_section` بسجل JSONB منسجم مع الأقسام، وحاوية خاصة `destekol-memberships` مع تقييد الوصول. لا تخزن الصفحة العامة إلا موضع القسم وخيار الإخفاء. تبقى الترجمة بأربع لغات في سجل القسم، مع استخدام لغات الموقع وقاموسه للأزرار.
- مولّد الإدخال الأولي يصدر SQL دون اتصال. يتجاهل السجل الموجود ولا يستبدل تعديلات الأدمن. البيانات الداخلية في `private/membership-notes.json` خارج Git. لا يتضمن المولّد شعارات أو شهادة أو مرفقات أو تعديلات لاحقة. يتطلب النقل المعتمد لاحقًا نقل البيانات الخاصة والمرفقات بأمان وإضافة القسم من المحرّر. لم يُنفذ ترحيل أو نشر على الإنتاج.

## الفحوص

نجح البناء وفحص TypeScript وESLint المباشر للملفات الجديدة بإعداد Next Core Web Vitals محلي معزول. طلب next lint تهيئة أولية فلم نغيّر إعدادات المشروع. نجح 80 من 82 اختبارًا، منها اختبارات العضويات الأربعة. فشل اختبار SMTP في تحميل donor-email-copy واختبار صفحات السياسات في توقع رابط kvkk. لم تُعدّل هذه الأجزاء.

شملت التجربة المحلية إضافة القسم وحفظه عبر المحرّر، وإضافة تصنيف وجهة وبرنامج ومسودة عبر الإدارة، ورفع الشهادة الأصلية. شملت فحوص API النشر والتعديل والترتيب والنقل والإخفاء والاستبدال وإلغاء العلنية والحذف. أُعيد المحتوى بعد تجربة السجل المؤقت. فُحص عرض الجهات والبرامج واتجاه النص وعرض القسم عند 390 و820 و1280 و1500 بكسل عبر اللغات الأربع. أعاد الطلب دون تسجيل دخول 401 وللمشاهد 403. نجحت إعادة فتح القاعدة وتكرار الإدخال دون ازدواج، وفُحصت سياسة التخزين في قاعدة محلية. لا تشمل هذه الفحوص خدمة Supabase المستضافة أو تطابق جميع صفحات الإنتاج بصريًا.
