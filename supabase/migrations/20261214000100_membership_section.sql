begin;
-- A single versioned CMS document, independent of publicly readable page props.
create table if not exists destekol.membership_section (
 id text primary key check (id='home'),
 revision integer not null default 1,
 content jsonb not null check (jsonb_typeof(content)='object'),
 updated_at timestamptz not null default now(),
 updated_by text
);
alter table destekol.membership_section enable row level security;
revoke all on destekol.membership_section from public, anon, authenticated;
grant select, insert, update on destekol.membership_section to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('destekol-memberships','destekol-memberships',false,4194304,
 array['image/png','image/webp','image/jpeg','image/svg+xml','application/pdf'])
on conflict(id) do nothing;
do $$ begin
 if exists(select 1 from storage.buckets where id='destekol-memberships' and public) then
  raise exception 'Membership files must be private';
 end if;
 -- Also deny access if an installation already has a broad media policy.
 if to_regclass('storage.objects') is not null and not exists (
   select 1 from pg_policies where schemaname='storage' and tablename='objects'
   and policyname='destekol_membership_private'
 ) then
  create policy destekol_membership_private on storage.objects as restrictive
    for all to anon, authenticated
    using (bucket_id is distinct from 'destekol-memberships')
    with check (bucket_id is distinct from 'destekol-memberships');
 end if;
end $$;
commit;
