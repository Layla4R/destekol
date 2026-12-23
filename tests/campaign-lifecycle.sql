-- Run on a disposable database after all campaign migrations.
begin;
do $$
declare
  item destekol."Campaign"%rowtype;
  original timestamptz;
  v_slug text := 'test-' || gen_random_uuid()::text;
  phase text;
  funding text;
begin
  insert into destekol."Campaign"(id,slug,title,summary,description,"goalAmount")
  values (v_slug,v_slug,'Test','Test','Test',1) returning * into item;
  assert item."campaignStatus"='DRAFT' and not item."isActive" and item."publishedAt" is null
    and item."showPublicationDate";
  foreach phase in array array['ACTIVE','IN_PROGRESS','COMPLETED','CANCELLED','DRAFT'] loop
    foreach funding in array array['OPEN','CLOSED'] loop
      begin
        update destekol."Campaign" set "campaignStatus"=phase,"fundraisingStatus"=funding
          where id=v_slug returning * into item;
        assert funding='CLOSED' or phase in ('ACTIVE','IN_PROGRESS');
        assert item."isActive"=(funding='OPEN');
        original := coalesce(original,item."publishedAt");
        assert item."publishedAt"=original and item.slug=v_slug;
      exception when check_violation then
        assert funding='OPEN' and phase in ('DRAFT','CANCELLED','COMPLETED');
      end;
    end loop;
  end loop;
  assert (select count(*)=8 from destekol."CampaignRevision" where "campaignId"=v_slug);
  original := item."publishedAt";
  update destekol."Campaign" set "showPublicationDate"=false where id=v_slug returning * into item;
  assert not item."showPublicationDate" and item."publishedAt"=original;
  assert exists (select 1 from storage.buckets where id='destekol-impact' and not public);
end $$;
rollback;
