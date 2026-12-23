begin;

alter table destekol."Campaign"
  add column "showPublicationDate" boolean not null default true;

drop trigger campaign_revision on destekol."Campaign";
create trigger campaign_revision before insert or update of
  "campaignStatus","fundraisingStatus","projectPlan","goalAmount","defaultAmount","coverImage",gallery,category,country,"impactDraft","publishedImpact",
  accountability,"newsIds",slug,"publishedAt",title,description,summary,"isFeatured","isZakatable","showPublicationDate"
on destekol."Campaign" for each row execute function destekol.record_campaign_revision();

notify pgrst, 'reload schema';
commit;
