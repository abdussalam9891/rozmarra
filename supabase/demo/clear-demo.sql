-- =============================================================================
-- Remove the data added by seed-demo.sql, and nothing else.
--   npx supabase db query --remote --yes -f supabase/demo/clear-demo.sql
--
-- seed-demo.sql inserts everything in one transaction, so all its bills share
-- one created_at. Bills typed in the app are saved one at a time, so no real
-- moment has 100+ bills. This deletes only those batches (bill_items go with
-- them via ON DELETE CASCADE). It is a hard delete: there is no undo.
-- =============================================================================
begin;

with batches as (
  select space_id, created_at
  from public.bills
  group by space_id, created_at
  having count(*) >= 100
),
gone as (
  delete from public.bills b
  using batches x
  where b.space_id = x.space_id and b.created_at = x.created_at
  returning b.id
)
select count(*) as demo_bills_deleted from gone;

commit;
