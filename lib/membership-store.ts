import { getSupabase } from "./supabase";
import { empty, allFiles, words, type Section } from "./memberships";
import { inspect, validate, InvalidMembership } from "./membership-validation";

const table = () => getSupabase().from("membership_section");
const bucket = () => getSupabase().storage.from("destekol-memberships");
export async function readSection(): Promise<{
  revision: number;
  content: Section;
}> {
  const { data, error } = await table()
    .select("revision,content")
    .eq("id", "home")
    .maybeSingle();
  if (error) throw error;
  if (!data) return { revision: 0, content: empty() };
  // Existing documents predate compact labels.
  const content: Section = data.content;
  content.intro ??= words();
  for (const c of content.categories) c.tab ??= words();
  for (const e of content.entities) e.caption ??= words();
  return { revision: data.revision, content };
}
export async function saveSection(form: FormData, user: string) {
  const old = await readSection();
  if (Number(form.get("revision")) !== old.revision) return null;
  const content: Section = JSON.parse(String(form.get("content")));
  const uploads = new Map<string, Awaited<ReturnType<typeof inspect>>>();
  const incoming = Array.from(form.entries()).filter(
    ([, v]) => typeof v !== "string",
  );
  if (!Array.isArray(content?.entities)) throw new InvalidMembership();
  for (const [id, file] of incoming) {
    if (!/^new-[a-f0-9-]{36}$/.test(id) || typeof file === "string")
      throw new InvalidMembership();
    uploads.set(
      id,
      await inspect(
        file,
        content.entities.some((e) => e?.logo === id),
      ),
    );
  }
  validate(content, old.content, new Set(uploads.keys()));
  for (const e of content.entities) {
    e.logo = uploads.get(e.logo)?.key || e.logo;
    for (const p of [e, ...e.programs])
      for (const d of p.docs) d.key = uploads.get(d.key)?.key || d.key;
  }
  const added: string[] = [];
  const values = {
    content,
    updated_by: user,
    updated_at: new Date().toISOString(),
    revision: old.revision + 1,
  };
  for (const file of uploads.values()) {
    const { error } = await bucket().upload(file.key, file.bytes, {
      contentType: file.type,
      upsert: false,
    });
    if (error) {
      if (added.length) await bucket().remove(added);
      throw error;
    }
    added.push(file.key);
  }
  const query = old.revision
    ? table().update(values).eq("id", "home").eq("revision", old.revision)
    : table().insert({ id: "home", ...values });
  const { data, error } = await query.select("revision").maybeSingle();
  if (!data || error) {
    // Only remove after a definite conflict. A lost network response can follow a committed write.
    if ((!error || error.code === "23505") && added.length)
      await bucket().remove(added);
    if (error && error.code !== "23505") throw error;
    return null;
  }
  const keep = new Set(allFiles(content));
  const obsolete = allFiles(old.content).filter((key) => !keep.has(key));
  const cleanupFailed =
    obsolete.length > 0 && !!(await bucket().remove(obsolete)).error;
  return { content, revision: values.revision, cleanupFailed };
}
export async function fileResponse(key?: string, attachment = false) {
  const headers = {
    "Cache-Control": "private, no-store, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": key?.endsWith(".pdf")
      ? "default-src 'none'; object-src 'self'; frame-ancestors 'self'"
      : "default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy": "same-origin",
  };
  if (key && /^[a-f0-9-]{36}\.(pdf|png|jpe?g|webp|svg)$/.test(key)) {
    const { data } = await bucket().download(key);
    if (data)
      return new Response(data, {
        headers: {
          ...headers,
          "Content-Type": data.type,
          "Content-Disposition":
            (attachment ? "attachment" : "inline") + '; filename="' + key + '"',
        },
      });
  }
  return new Response(null, { status: 404, headers });
}
