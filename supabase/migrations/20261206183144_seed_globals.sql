-- =============================================================================
-- Global (space_id is null) default categories and starter items.
-- This is reference data every space needs, so it ships as a migration
-- (applied by `supabase db push`), not in seed.sql (local `db reset` only).
-- Global rows are read-only for clients (see RLS migration).
-- =============================================================================

insert into public.categories (space_id, name, emoji, is_fixed, sort_order) values
  (null, 'Ration / Groceries',        '🛒', false, 1),
  (null, 'Doodh & Dairy',             '🥛', false, 2),
  (null, 'Sabzi & Fruits',            '🥬', false, 3),
  (null, 'Bahar Khana / Delivery',    '🍔', false, 4),
  (null, 'Bills (Bijli, Phone, Net)', '💡', true,  5),
  (null, 'Travel / Petrol',           '⛽', false, 6),
  (null, 'Shopping',                  '🛍️', false, 7),
  (null, 'Health',                    '💊', false, 8),
  (null, 'Education',                 '📚', true,  9),
  (null, 'Rent / EMI',                '🏠', true,  10),
  (null, 'Other',                     '➕', false, 11);

insert into public.items (space_id, name, emoji, default_unit, category_id, sort_order, created_by)
select null, v.name, v.emoji, v.unit, c.id, v.sort_order, null
from (values
  ('Milk packet',   '🥛', 'packet', 'Doodh & Dairy',             1),
  ('Curd',          '🥣', 'packet', 'Doodh & Dairy',             2),
  ('Paneer',        '🧀', 'packet', 'Doodh & Dairy',             3),
  ('Butter',        '🧈', 'packet', 'Doodh & Dairy',             4),
  ('Eggs',          '🥚', 'dozen',  'Ration / Groceries',        5),
  ('Bread',         '🍞', 'packet', 'Ration / Groceries',        6),
  ('Biscuits',      '🍪', 'packet', 'Ration / Groceries',        7),
  ('Atta',          '🌾', 'kg',     'Ration / Groceries',        8),
  ('Rice',          '🍚', 'kg',     'Ration / Groceries',        9),
  ('Dal',           '🫘', 'kg',     'Ration / Groceries',        10),
  ('Sugar / Chini', '🧂', 'kg',     'Ration / Groceries',        11),
  ('Salt',          '🫙', 'packet', 'Ration / Groceries',        12),
  ('Cooking oil',   '🫒', 'l',      'Ration / Groceries',        13),
  ('Tea patti',     '☕', 'packet', 'Ration / Groceries',        14),
  ('Coffee',        '🫖', 'packet', 'Ration / Groceries',        15),
  ('Masala',        '🥘', 'packet', 'Ration / Groceries',        16),
  ('Besan',         '🫓', 'kg',     'Ration / Groceries',        17),
  ('Poha',          '🍛', 'kg',     'Ration / Groceries',        18),
  ('Maggi',         '🍜', 'packet', 'Ration / Groceries',        19),
  ('Namkeen',       '🥨', 'packet', 'Ration / Groceries',        20),
  ('Banana',        '🍌', 'dozen',  'Sabzi & Fruits',            21),
  ('Apple',         '🍎', 'kg',     'Sabzi & Fruits',            22),
  ('Onion',         '🧅', 'kg',     'Sabzi & Fruits',            23),
  ('Potato',        '🥔', 'kg',     'Sabzi & Fruits',            24),
  ('Tomato',        '🍅', 'kg',     'Sabzi & Fruits',            25),
  ('Green chilli',  '🌶️', 'g',      'Sabzi & Fruits',            26),
  ('Ginger',        '🫚', 'g',      'Sabzi & Fruits',            27),
  ('Garlic',        '🧄', 'g',      'Sabzi & Fruits',            28),
  ('Lemon',         '🍋', 'pcs',    'Sabzi & Fruits',            29),
  ('Coriander',     '🌿', 'pcs',    'Sabzi & Fruits',            30),
  ('Chicken',       '🍗', 'kg',     'Ration / Groceries',        31),
  ('Soap',          '🧼', 'pcs',    'Ration / Groceries',        32),
  ('Detergent',     '🧺', 'packet', 'Ration / Groceries',        33),
  ('Shampoo',       '🧴', 'pcs',    'Ration / Groceries',        34),
  ('Toothpaste',    '🪥', 'pcs',    'Ration / Groceries',        35),
  ('Dishwash',      '🍽️', 'pcs',    'Ration / Groceries',        36),
  ('Gas cylinder',  '🔥', 'pcs',    'Bills (Bijli, Phone, Net)', 37),
  ('Water can',     '💧', 'pcs',    'Ration / Groceries',        38),
  ('Newspaper',     '📰', 'pcs',    'Bills (Bijli, Phone, Net)', 39),
  ('Other item',    '➕', 'pcs',    'Other',                     40)
) as v(name, emoji, unit, category, sort_order)
join public.categories c on c.space_id is null and c.name = v.category;
