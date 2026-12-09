-- =============================================================================
-- DEMO DATA: about 6 months of realistic household spending for one home, so
-- History, Insights (month vs last month, fixed vs variable, top items, per
-- member) and Export have something to show.
--
-- NOT a migration and NOT supabase/seed.sql: it is run by hand, once.
--   npx supabase db query --remote --yes -f supabase/demo/seed-demo.sql
-- Undo with supabase/demo/clear-demo.sql.
--
-- Change v_home_name below to seed a different home. Uses the global
-- categories and starter items only. Deterministic (setseed), so re-running
-- after a clear gives the same data. Every row it inserts shares one
-- created_at (the transaction time), which is how clear-demo.sql finds them.
-- =============================================================================
begin;

-- ---------------------------------------------------------------- helpers ----
create function pg_temp.rnd(lo int, hi int) returns int
language sql volatile as $$ select lo + floor(random() * (hi - lo + 1))::int $$;

-- A rupee amount rounded to a multiple of `step` rupees, in paise.
create function pg_temp.rs(lo int, hi int, step int default 10) returns bigint
language sql volatile as $$ select (round(pg_temp.rnd(lo, hi)::numeric / step) * step * 100)::bigint $$;

create function pg_temp.cat(p_name text) returns uuid
language sql stable as $$ select id from public.categories where space_id is null and name = p_name $$;

create function pg_temp.bill(
  p_space uuid, p_user uuid, p_day date, p_cat text, p_total bigint, p_mode text, p_note text default null
) returns uuid language sql volatile as $$
  insert into public.bills (space_id, added_by, spent_on, category_id, total_paise, payment_mode, note)
  values (p_space, p_user, p_day, pg_temp.cat(p_cat), p_total, p_mode, p_note)
  returning id
$$;

create function pg_temp.line(p_bill uuid, p_item text, p_qty numeric, p_price bigint) returns void
language sql volatile as $$
  insert into public.bill_items (bill_id, item_id, qty, unit, price_paise)
  select p_bill, i.id, p_qty, i.default_unit, p_price
  from public.items i where i.space_id is null and i.name = p_item
$$;

-- ------------------------------------------------------------------ data ----
do $seed$
declare
  v_home_name constant text := 'abdus family';
  v_space   uuid;
  v_owner   uuid;
  v_other   uuid;
  v_today   date := (now() at time zone 'Asia/Kolkata')::date;
  v_start   date;
  d         date;
  v_dow     int;
  v_dom     int;
  v_mon     int;
  v_who     uuid;
  v_bill    uuid;
  v_sum     bigint;
  v_price   bigint;
  v_next_petrol date;
  v_next_gas    date;
  v_veg     text[] := array['Onion','Potato','Tomato','Green chilli','Ginger','Garlic','Lemon','Coriander','Banana','Apple'];
  v_kirana  text[] := array['Atta','Rice','Dal','Sugar / Chini','Salt','Cooking oil','Tea patti','Masala','Besan','Poha','Maggi','Namkeen','Biscuits','Soap','Detergent','Shampoo','Toothpaste','Dishwash'];
  v_small   text[] := array['Bread','Eggs','Maggi','Biscuits','Namkeen','Water can'];
  v_food    text[] := array['Swiggy','Zomato','Haldiram''s','Domino''s','Biryani ghar pe','Chaat, market'];
  v_item    text;
  n         int;
begin
  perform setseed(0.4217);

  select id into v_space from public.spaces where name = v_home_name;
  if v_space is null then
    raise exception 'No home named "%"', v_home_name;
  end if;
  select user_id into v_owner from public.space_members where space_id = v_space and role = 'owner' limit 1;
  select user_id into v_other from public.space_members
    where space_id = v_space and user_id <> v_owner order by joined_at limit 1;
  v_other := coalesce(v_other, v_owner);

  -- 6 full months before this one, plus this month so far.
  v_start := (date_trunc('month', v_today) - interval '6 months')::date;
  v_next_petrol := v_start + 3;
  v_next_gas    := v_start + 12;

  for d in select generate_series(v_start, v_today, interval '1 day')::date loop
    v_dow := extract(isodow from d);  -- 1 Mon .. 7 Sun
    v_dom := extract(day from d);
    v_mon := extract(month from d);

    -- ---------------- fixed: rent, school fee, bills ----------------
    if v_dom = 1 then
      perform pg_temp.bill(v_space, v_owner, d, 'Rent / EMI', 1500000, 'upi', 'Ghar ka kiraya');
    end if;
    if v_dom = 5 then
      perform pg_temp.bill(v_space, v_owner, d, 'Education', 320000, 'upi', 'School fee');
    end if;
    if v_dom = 10 then
      -- Bijli: high in the AC months, low in winter.
      v_price := case when v_mon in (6, 7, 8) then pg_temp.rs(2600, 3400)
                      when v_mon in (9, 10)   then pg_temp.rs(1700, 2300)
                      else pg_temp.rs(1100, 1500) end;
      perform pg_temp.bill(v_space, v_owner, d, 'Bills (Bijli, Phone, Net)', v_price, 'upi', 'Bijli ka bill');
    end if;
    if v_dom = 12 then
      perform pg_temp.bill(v_space, v_other, d, 'Bills (Bijli, Phone, Net)', 34900, 'upi', 'Jio recharge');
    end if;
    if v_dom = 15 then
      perform pg_temp.bill(v_space, v_owner, d, 'Bills (Bijli, Phone, Net)', 70600, 'card', 'Broadband');
    end if;
    if v_dom = 3 then
      v_bill := pg_temp.bill(v_space, v_owner, d, 'Bills (Bijli, Phone, Net)', 30000, 'cash', 'Akhbaar wala');
      perform pg_temp.line(v_bill, 'Newspaper', 1, 30000);
    end if;
    if d >= v_next_gas then
      v_bill := pg_temp.bill(v_space, v_other, d, 'Bills (Bijli, Phone, Net)', 90300, 'cash', null);
      perform pg_temp.line(v_bill, 'Gas cylinder', 1, 90300);
      v_next_gas := d + pg_temp.rnd(38, 48);
    end if;

    -- ---------------- milk, nearly every morning ----------------
    if random() < 0.88 then
      v_who := case when random() < 0.55 then v_other else v_owner end;
      v_sum := 6800;
      v_bill := pg_temp.bill(v_space, v_who, d, 'Doodh & Dairy', v_sum, 'cash', null);
      perform pg_temp.line(v_bill, 'Milk packet', 2, 6800);
      if random() < 0.18 then
        perform pg_temp.line(v_bill, 'Curd', 1, 3500);
        v_sum := v_sum + 3500;
      end if;
      if random() < 0.10 then
        perform pg_temp.line(v_bill, 'Paneer', 1, 9000);
        v_sum := v_sum + 9000;
      end if;
      update public.bills set total_paise = v_sum where id = v_bill;
    end if;

    -- ---------------- sabzi, about every other day ----------------
    if random() < 0.5 then
      v_who := case when random() < 0.6 then v_other else v_owner end;
      n := pg_temp.rnd(2, 5);
      -- A few recent entries where the price was forgotten.
      if d > v_today - 40 and random() < 0.07 then
        v_bill := pg_temp.bill(v_space, v_who, d, 'Sabzi & Fruits', null, 'cash', 'Price yaad nahi');
        perform pg_temp.line(v_bill, v_veg[pg_temp.rnd(1, 4)], 1, null);
      else
        v_bill := pg_temp.bill(v_space, v_who, d, 'Sabzi & Fruits', 100, 'cash', null);
        v_sum := 0;
        foreach v_item in array (select array_agg(x) from (select x from unnest(v_veg) x order by random() limit n) s) loop
          v_price := pg_temp.rs(15, 90, 5);
          perform pg_temp.line(v_bill, v_item, 1, v_price);
          v_sum := v_sum + v_price;
        end loop;
        update public.bills set total_paise = v_sum, payment_mode = case when random() < 0.6 then 'upi' else 'cash' end
          where id = v_bill;
      end if;
    end if;

    -- ---------------- weekly kirana run on Sunday ----------------
    if v_dow = 7 then
      v_bill := pg_temp.bill(v_space, v_owner, d, 'Ration / Groceries', 100, 'upi',
        case when random() < 0.5 then 'Kirana store' else 'DMart' end);
      v_sum := 0;
      n := pg_temp.rnd(4, 8);
      foreach v_item in array (select array_agg(x) from (select x from unnest(v_kirana) x order by random() limit n) s) loop
        -- Some lines are itemised without a price, like a real hand-written bill.
        if random() < 0.25 then
          perform pg_temp.line(v_bill, v_item, 1, null);
        else
          v_price := pg_temp.rs(40, 450, 5);
          perform pg_temp.line(v_bill, v_item, 1, v_price);
          v_sum := v_sum + v_price;
        end if;
      end loop;
      v_sum := v_sum + pg_temp.rs(200, 900);  -- the bits nobody listed
      update public.bills set total_paise = v_sum where id = v_bill;
    end if;

    -- small top-ups: bread, eggs, maggi
    if random() < 0.22 then
      v_item := v_small[pg_temp.rnd(1, array_length(v_small, 1))];
      v_price := pg_temp.rs(30, 120, 5);
      v_bill := pg_temp.bill(v_space, case when random() < 0.5 then v_other else v_owner end, d,
        'Ration / Groceries', v_price, 'cash', null);
      perform pg_temp.line(v_bill, v_item, 1, v_price);
    end if;

    -- chicken on some Sundays
    if v_dow = 7 and random() < 0.5 then
      v_price := pg_temp.rs(260, 420);
      v_bill := pg_temp.bill(v_space, v_owner, d, 'Ration / Groceries', v_price, 'cash', null);
      perform pg_temp.line(v_bill, 'Chicken', 1, v_price);
    end if;

    -- ---------------- eating out, mostly weekends ----------------
    if (v_dow in (5, 6) and random() < 0.6) or random() < 0.06 then
      perform pg_temp.bill(v_space, case when random() < 0.5 then v_other else v_owner end, d,
        'Bahar Khana / Delivery', pg_temp.rs(180, 950), 'upi', v_food[pg_temp.rnd(1, array_length(v_food, 1))]);
    end if;

    -- ---------------- petrol ----------------
    if d >= v_next_petrol then
      perform pg_temp.bill(v_space, v_owner, d, 'Travel / Petrol', pg_temp.rs(400, 900, 50), 'upi', 'Bike petrol');
      v_next_petrol := d + pg_temp.rnd(5, 8);
    end if;
    if random() < 0.05 then
      perform pg_temp.bill(v_space, v_other, d, 'Travel / Petrol', pg_temp.rs(60, 250), 'cash', 'Auto');
    end if;

    -- ---------------- health ----------------
    if random() < 0.06 then
      perform pg_temp.bill(v_space, case when random() < 0.5 then v_other else v_owner end, d,
        'Health', pg_temp.rs(90, 650), 'cash', 'Medical store');
    end if;
    if v_dom = 18 and v_mon in (7, 9, 11) then
      perform pg_temp.bill(v_space, v_owner, d, 'Health', 70000, 'upi', 'Doctor fees');
    end if;

    -- ---------------- shopping, with a Diwali spike in October ----------------
    if random() < 0.04 then
      perform pg_temp.bill(v_space, v_other, d, 'Shopping', pg_temp.rs(300, 1800), 'card', null);
    end if;
    if v_mon = 10 and v_dom in (14, 17, 19) then
      perform pg_temp.bill(v_space, case when v_dom = 17 then v_other else v_owner end, d, 'Shopping',
        pg_temp.rs(2500, 6500, 50), 'card',
        case v_dom when 14 then 'Diwali kapde' when 17 then 'Diwali saaf-safai' else 'Diyas, lights, mithai' end);
    end if;

    -- ---------------- other ----------------
    if random() < 0.04 then
      perform pg_temp.bill(v_space, case when random() < 0.5 then v_other else v_owner end, d,
        'Other', pg_temp.rs(50, 400), 'cash',
        (array['Dhobi','Darzi','Mandir','Gift','Courier'])[pg_temp.rnd(1, 5)]);
    end if;
  end loop;
end
$seed$;

-- What was added, per month.
select to_char(date_trunc('month', spent_on), 'YYYY-MM') as month,
       count(*) as bills,
       sum(total_paise) / 100 as rupees
from public.bills
where created_at = now()
group by 1 order by 1;

commit;
