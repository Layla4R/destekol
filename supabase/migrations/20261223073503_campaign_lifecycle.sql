begin;
alter table destekol."Campaign"
  alter column "authorName" drop default,
  alter column "authorRole" drop default,
  alter column "publishedAt" drop default,
  alter column "isActive" set default false,
  add column "campaignStatus" text,
  add column "fundraisingStatus" text,
  add column "accountability" jsonb not null default '{}',
  add column "impactDraft" jsonb,
  add column "publishedImpact" jsonb,
  add column "newsIds" text[] not null default '{}',
  add column "revision" integer not null default 1,
  add column "editedBy" text;

-- Preserve hidden records and original timestamps. Unapproved plans are not evidence of completion.
update destekol."Campaign" set
  "campaignStatus" = case
    when not "isActive" then 'DRAFT'
    when "projectPlan" @> '{"approved":true,"state":"COMPLETED"}' then 'COMPLETED'
    when "projectPlan" @> '{"approved":true,"state":"IMPLEMENTATION"}' then 'IN_PROGRESS'
    else 'ACTIVE' end,
  "fundraisingStatus" = case when "isActive" and not ("projectPlan" @> '{"approved":true}' and
    coalesce("projectPlan"->>'state','') in ('COMPLETED','PAUSED','PRELAUNCH')) then 'OPEN' else 'CLOSED' end;
update destekol."Campaign" set "isActive" = ("fundraisingStatus" = 'OPEN');

alter table destekol."Campaign"
  alter column "campaignStatus" set not null,
  alter column "campaignStatus" set default 'DRAFT',
  alter column "fundraisingStatus" set not null,
  alter column "fundraisingStatus" set default 'CLOSED',
  add constraint campaign_lifecycle check (
    "campaignStatus" in ('DRAFT','ACTIVE','IN_PROGRESS','COMPLETED','CANCELLED')
    and "fundraisingStatus" in ('OPEN','CLOSED')
    and ("fundraisingStatus" = 'CLOSED' or "campaignStatus" in ('ACTIVE','IN_PROGRESS'))
    and "isActive" = ("fundraisingStatus" = 'OPEN')),
  add constraint campaign_impact_objects check (jsonb_typeof("impactDraft")='object' and jsonb_typeof("publishedImpact")='object');
create index campaign_news_lookup on destekol."Campaign" using gin ("newsIds");

-- Editorial revisions exclude payment counters. The existing permissions audit is independent.
create table destekol."CampaignRevision" (
  "campaignId" text not null, revision integer not null, "actorId" text,
  "savedAt" timestamptz not null default now(), snapshot jsonb not null,
  primary key ("campaignId",revision)
);
alter table destekol."CampaignRevision" enable row level security;
revoke all on destekol."CampaignRevision" from public, anon, authenticated;
grant select,insert on destekol."CampaignRevision" to service_role;
-- Snapshot the pre-edit state without inventing an approval or an earlier revision date.
insert into destekol."CampaignRevision" ("campaignId",revision,snapshot)
  select c.id,c.revision,to_jsonb(c)-'raisedAmount'-'donorCount' from destekol."Campaign" c;

create function destekol.record_campaign_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op='UPDATE' then
    if new.slug <> old.slug then raise exception 'Campaign URLs are permanent'; end if;
    if old."publishedAt" is not null then new."publishedAt" := old."publishedAt"; end if;
    new.revision := old.revision + 1;
  end if;
  new."isActive" := new."fundraisingStatus"='OPEN';
  if new."publishedAt" is null and new."campaignStatus" in ('ACTIVE','IN_PROGRESS','COMPLETED') then
    new."publishedAt" := now();
  end if;
  insert into destekol."CampaignRevision" ("campaignId",revision,"actorId",snapshot)
    values (new.id,new.revision,new."editedBy",to_jsonb(new)-'raisedAmount'-'donorCount');
  return new;
end $$;
create trigger campaign_revision before insert or update of
  "campaignStatus","fundraisingStatus","projectPlan","goalAmount","defaultAmount","coverImage",gallery,category,country,"impactDraft","publishedImpact",
  accountability,"newsIds",slug,"publishedAt",title,description,summary,"isFeatured","isZakatable"
on destekol."Campaign" for each row execute function destekol.record_campaign_revision();

-- Changes in the two existing child editors affect the public page's modification date.
create function destekol.touch_campaign_content() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  update destekol."Campaign" set "updatedAt"=now() at time zone 'UTC'
    where id=case when tg_op='DELETE' then old."campaignId" else new."campaignId" end;
  return null;
end $$;
create trigger campaign_translation_changed after insert or update or delete on destekol."CampaignTranslation"
  for each row execute function destekol.touch_campaign_content();
create trigger campaign_update_changed after insert or update or delete on destekol."CampaignUpdate"
  for each row execute function destekol.touch_campaign_content();

-- Older articles have no reliable modification timestamp. Only record future edits.
alter table destekol."NewsPost" add column if not exists "updatedAt" timestamptz;
create function destekol.record_news_change() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old."publishedAt" is not null then
    new."publishedAt" := old."publishedAt";
  elsif new."isPublished" and not old."isPublished" and new."publishedAt" is null then
    new."publishedAt" := now() at time zone 'UTC';
  end if;
  if new is distinct from old then new."updatedAt" := now(); end if;
  return new;
end $$;
create trigger news_content_changed before update on destekol."NewsPost"
  for each row execute function destekol.record_news_change();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('destekol-impact','destekol-impact',false,52428800,
  array['image/jpeg','image/png','image/webp','video/mp4','video/webm','application/pdf']);
notify pgrst, 'reload schema';
commit;
