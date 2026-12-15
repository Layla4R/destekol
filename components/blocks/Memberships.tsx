import { MembershipItem, MembershipSlider } from "./MembershipWall";
import Image from "next/image";
import {
  groups,
  labels,
  logoVisible,
  ordered,
  safeLink,
  translate,
  type Section,
  type Words,
  type Doc,
} from "@/lib/memberships";
export default function Memberships({
  section,
  locale,
  dict = {},
  preview,
}: {
  section: Section;
  locale: string;
  dict?: Record<string, string>;
  preview?: (key: string) => string;
}) {
  const categories = groups(section);
  if (!section.visible || !categories.length) return null;
  const t = (value: Words) => translate(value, locale);
  const label = (key: keyof typeof labels) =>
    dict["memberships." + key] || t(labels[key]);
  const file = (key: string, token = key) =>
    preview
      ? preview(key)
      : "/api/membership-files/" + encodeURIComponent(token);
  const action =
    "inline-block rounded-lg bg-beige px-3 py-2 text-sm font-semibold text-brand hover:underline";
  const certificates = (docs: Doc[]) =>
    docs
      .filter((d) => !d.proof && d.public && d.key && (preview || d.token))
      .map((d, i, all) => (
        <a
          key={d.key}
          href={file(d.key, d.token)}
          target="_blank"
          rel="noopener noreferrer"
          className={action}
        >
          {label("certificate")} {all.length > 1 ? i + 1 : null}
        </a>
      ));

  const introduction = t(section.intro) || t(section.description);
  return (
    <section
      id="memberships"
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className="scroll-mt-28 bg-white px-3 py-8 sm:px-7 sm:py-10"
    >
      <header className="mx-auto max-w-3xl text-center">
        <h2 className="text-xl font-bold leading-relaxed text-brand sm:text-2xl lg:text-[1.7rem]">
          {t(section.title)}
        </h2>
        {introduction && (
          <p className="mt-2 text-sm leading-7 opacity-75 sm:text-base">
            {introduction}
          </p>
        )}
      </header>
      <MembershipSlider>
        {categories.flatMap(({ items }) =>
          items.map((e) => {
            const programs = ordered(
              e.programs.filter((p) => p.publication === "published"),
            );
            const name = t(e.name) || e.official;
            const logo = logoVisible(e) ? (
              <Image
                unoptimized
                width={220}
                height={94}
                loading="lazy"
                src={file(e.logo)}
                alt={t(e.alt) || e.official}
                className="h-full w-full object-contain"
              />
            ) : null;
            const caption = t(e.caption) || t(e.relationship) || t(e.status);
            return (
              <MembershipItem
                key={e.id}
                name={e.official}
                close={label("close")}
                trigger={
                  <>
                    <span className="flex h-20 w-full max-w-[13rem] items-center justify-center sm:h-24 xl:px-2">
                      {logo || (
                        <bdi className="text-base font-bold leading-snug text-brand sm:text-lg">
                          {e.official}
                        </bdi>
                      )}
                    </span>
                    {logo && (
                      <bdi className="mt-3 line-clamp-2 w-full break-words text-xs font-semibold leading-5 sm:text-sm sm:leading-5">
                        <span className="md:hidden">{e.abbr || e.official}</span>
                        <span className="hidden md:inline">{e.official}</span>
                      </bdi>
                    )}
                    {caption && (
                      <span className="mt-1 line-clamp-2 w-full break-words text-xs leading-5 opacity-75 sm:text-[13px]">
                        {caption}
                      </span>
                    )}
                  </>
                }
              >
                <div className="text-center">
                  {logo && (
                    <div className="mx-auto mb-4 h-20 w-52 max-w-full">
                      {logo}
                    </div>
                  )}
                  <h4 className="text-xl font-bold text-brand">
                    {name} {e.abbr && <bdi>({e.abbr})</bdi>}
                  </h4>
                  {e.official !== name && (
                    <bdi className="text-sm">{e.official}</bdi>
                  )}
                </div>
                <p className="text-sm font-semibold leading-6">
                  {[t(e.relationship), t(e.status)].filter(Boolean).join(" · ")}
                </p>
                {[t(e.description), t(e.detail)]
                  .filter(Boolean)
                  .map((text, i) => (
                    <p
                      key={i}
                      className="whitespace-pre-line text-sm leading-7"
                    >
                      {text}
                    </p>
                  ))}
                <div className="flex flex-wrap gap-3 text-xs">
                  {(["joined", "approved", "until"] as const).map(
                    (k) =>
                      e[k] && (
                        <span key={k}>
                          {label(k)} ·{" "}
                          <time dir="ltr" dateTime={e[k]}>
                            {e[k]}
                          </time>
                        </span>
                      ),
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {e.links
                    .filter((l) => l.checked && safeLink(l.url))
                    .map((l, i) => (
                      <a
                        className={action}
                        key={i}
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {t(l.label) ||
                          (l.kind === "extra" ? label("info") : label(l.kind))}
                      </a>
                    ))}
                  {certificates(e.docs)}
                </div>
                {programs.length > 0 && (
                  <div className="space-y-3 text-sm leading-6">
                    <h5 className="font-semibold text-brand">
                      {label("included")}
                    </h5>
                    {programs.map((p) => (
                      <div key={p.id} className="border-t pt-3">
                        <bdi className="font-semibold">{t(p.name)}</bdi>
                        <p>
                          {[t(p.status), t(p.activation)]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        <p>{t(p.description)}</p>
                        {p.checked && safeLink(p.url) && (
                          <a
                            className={action}
                            href={p.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {label("info")}
                          </a>
                        )}
                        {certificates(p.docs)}
                      </div>
                    ))}
                  </div>
                )}
              </MembershipItem>
            );
          })
        )}
      </MembershipSlider>
    </section>
  );
}
