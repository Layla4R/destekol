import test from "node:test";
import assert from "node:assert/strict";
import {
  empty,
  entity,
  program,
  words,
  groups,
  placeSection,
  resolvePublic,
  safeLink,
  logoVisible,
} from "../lib/memberships";
import { inspect, validate } from "../lib/membership-validation";
import { adminApiPolicy, policyAllows } from "../lib/admin-policy";

function fixture() {
  const s = empty();
  s.visible = true;
  s.title = words("عنوان");
  s.categories.push({
    id: "c",
    name: words("تصنيف"),
    tab: words(),
    visible: true,
    order: 1,
  });
  const e = entity();
  e.id = "a";
  e.category = "c";
  e.official = "Example";
  s.entities.push(e);
  return { s, e };
}
test("one home block, published groups only", () => {
  const { s, e } = fixture(),
    marker = { type: "memberships", id: "m", props: {} };
  assert.equal(groups(s).length, 0);
  e.publication = "published";
  assert.equal(placeSection([marker, marker], s).length, 1);
  assert.equal(placeSection([], s).length, 0);
  e.publication = "hidden";
  assert.equal(groups(s).length, 0);
  e.publication = "published";
  s.categories[0].visible = false;
  assert.equal(placeSection([marker], s).length, 0);
});
test("nested certificates lose access on privacy changes and do not reuse tokens", () => {
  const { s, e } = fixture();
  e.publication = "published";
  const p = program();
  p.id = "p";
  p.name = words("برنامج");
  e.programs.push(p);
  const doc = { key: "key", public: true, proof: false, token: "client" };
  p.docs.push(doc);
  validate(s, empty(), new Set(["key"]));
  const token = doc.token;
  assert.notEqual(token, "client");
  assert.equal(resolvePublic(s, token), undefined);
  p.publication = "published";
  assert.equal(resolvePublic(s, token), "key");
  const before = structuredClone(s);
  doc.public = false;
  validate(s, before, new Set());
  assert.equal(resolvePublic(s, token), undefined);
  const hidden = structuredClone(s);
  doc.public = true;
  validate(s, hidden, new Set());
  assert.notEqual(doc.token, token);
  assert.equal(resolvePublic(s, token), undefined);
});
test("private documents, restricted logos, access and URL validation", () => {
  const { s, e } = fixture();
  e.textOnly = true;
  e.publication = "published";
  e.logo = "test";
  e.showLogo = true;
  e.permission = "allowed";
  e.source = "https://example.org";
  assert(!logoVisible(e));
  e.docs.push({ proof: true, key: "key", public: true, token: "token" });
  assert.equal(resolvePublic(s, "token"), undefined);
  assert(!safeLink("javascript:alert(1)"));
  assert(!safeLink("https://user:pass@example.org"));
  assert(
    !policyAllows(
      { role: "EDITOR", isStaff: true, permissions: ["pages.edit"] },
      adminApiPolicy("/api/admin/memberships", "PUT"),
    ),
  );
});
test("reject active and disguised attachments", async () => {
  const svg = (html: string) =>
    inspect(new File([html], "logo.svg", { type: "image/svg+xml" }), true);
  await svg('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>');
  await assert.rejects(svg('<svg onload="alert(1)"></svg>'));
  await assert.rejects(svg("<svg><script/></svg>"));
  await assert.rejects(
    inspect(new File(["MZ"], "file.pdf", { type: "application/pdf" }), false),
  );
});
