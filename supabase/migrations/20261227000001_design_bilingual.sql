-- Bilingual content, a separate home for demonstration listings, search in both languages, and admin trends.
-- Additive: the website version from before this migration keeps working on top of it.

-------------------------------------------------------------------------------
-- English text beside the Arabic. An empty one makes the site show the Arabic.
-------------------------------------------------------------------------------
alter table public.categories add column name_en text not null default '' check (char_length(name_en) <= 60);
alter table public.governorates add column name_en text not null default '' check (char_length(name_en) <= 60);
alter table public.areas add column name_en text not null default '' check (char_length(name_en) <= 60);
alter table public.site_settings
  add column announcement_en text not null default '' check (char_length(announcement_en) <= 200),
  add column hero_title_en text not null default '' check (char_length(hero_title_en) <= 100),
  add column hero_subtitle_en text not null default '' check (char_length(hero_subtitle_en) <= 200);
alter table public.site_pages
  add column title_en text not null default '' check (char_length(title_en) <= 100),
  add column body_en text not null default '' check (char_length(body_en) <= 20000);

update public.categories c set name_en = v.en from (values
  ('vehicles', 'Cars & Vehicles'),
  ('electronics', 'Electronics & Mobiles'),
  ('furniture', 'Furniture & Home'),
  ('real-estate', 'Real Estate'),
  ('fashion', 'Clothing & Accessories'),
  ('kids', 'Kids’ Essentials'),
  ('games-hobbies', 'Games & Hobbies'),
  ('sports', 'Sports'),
  ('misc', 'Miscellaneous')
) as v (slug, en) where c.slug = v.slug;

update public.governorates g set name_en = v.en from (values
  ('العاصمة', 'Capital'),
  ('حولي', 'Hawally'),
  ('الفروانية', 'Farwaniya'),
  ('مبارك الكبير', 'Mubarak Al Kabeer'),
  ('الأحمدي', 'Ahmadi'),
  ('الجهراء', 'Jahra')
) as v (ar, en) where g.name_ar = v.ar;

update public.areas a set name_en = v.en from (values
  ('مدينة الكويت', 'Kuwait City'),
  ('شرق', 'Sharq'),
  ('دسمان', 'Dasman'),
  ('المرقاب', 'Mirqab'),
  ('القبلة', 'Qibla'),
  ('الصالحية', 'Salhiya'),
  ('بنيد القار', 'Bneid Al Qar'),
  ('الدسمة', 'Dasma'),
  ('الدعية', 'Daiya'),
  ('المنصورية', 'Mansouriya'),
  ('ضاحية عبدالله السالم', 'Abdullah Al Salem'),
  ('النزهة', 'Nuzha'),
  ('الفيحاء', 'Faiha'),
  ('الشامية', 'Shamiya'),
  ('الروضة', 'Rawda'),
  ('العديلية', 'Adailiya'),
  ('الخالدية', 'Khaldiya'),
  ('كيفان', 'Kaifan'),
  ('القادسية', 'Qadsiya'),
  ('قرطبة', 'Qortuba'),
  ('السرة', 'Surra'),
  ('اليرموك', 'Yarmouk'),
  ('الشويخ السكنية', 'Shuwaikh Residential'),
  ('الشويخ الصناعية', 'Shuwaikh Industrial'),
  ('غرناطة', 'Granada'),
  ('الصليبيخات', 'Sulaibikhat'),
  ('الدوحة', 'Doha'),
  ('النهضة', 'Nahda'),
  ('شمال غرب الصليبيخات', 'North West Sulaibikhat'),
  ('جابر الأحمد', 'Jaber Al Ahmad'),
  ('القيروان', 'Qairawan'),
  ('حولي', 'Hawally'),
  ('ميدان حولي', 'Maidan Hawally'),
  ('السالمية', 'Salmiya'),
  ('الرميثية', 'Rumaithiya'),
  ('الجابرية', 'Jabriya'),
  ('سلوى', 'Salwa'),
  ('بيان', 'Bayan'),
  ('مشرف', 'Mishref'),
  ('مبارك العبدالله', 'Mubarak Al Abdullah'),
  ('الشعب', 'Shaab'),
  ('البدع', 'Bidaa'),
  ('النقرة', 'Nugra'),
  ('حطين', 'Hateen'),
  ('السلام', 'Salam'),
  ('الزهراء', 'Zahra'),
  ('الصديق', 'Siddiq'),
  ('الشهداء', 'Shuhada'),
  ('الفروانية', 'Farwaniya'),
  ('خيطان', 'Khaitan'),
  ('جليب الشيوخ', 'Jleeb Al Shuyoukh'),
  ('العارضية', 'Ardiya'),
  ('العارضية الصناعية', 'Ardiya Industrial'),
  ('الرابية', 'Rabiya'),
  ('الرقعي', 'Riggae'),
  ('الأندلس', 'Andalous'),
  ('إشبيلية', 'Ishbiliya'),
  ('الفردوس', 'Firdous'),
  ('صباح الناصر', 'Sabah Al Nasser'),
  ('العمرية', 'Omariya'),
  ('الضجيج', 'Dajeej'),
  ('الرحاب', 'Rehab'),
  ('الري', 'Rai'),
  ('عبدالله المبارك', 'Abdullah Al Mubarak'),
  ('غرب عبدالله المبارك', 'West Abdullah Al Mubarak'),
  ('جنوب عبدالله المبارك', 'South Abdullah Al Mubarak'),
  ('مبارك الكبير', 'Mubarak Al Kabeer'),
  ('القرين', 'Qurain'),
  ('العدان', 'Adan'),
  ('القصور', 'Qusour'),
  ('صباح السالم', 'Sabah Al Salem'),
  ('المسيلة', 'Messila'),
  ('المسايل', 'Masayel'),
  ('أبو فطيرة', 'Abu Fatira'),
  ('الفنيطيس', 'Funaitees'),
  ('أبو الحصانية', 'Abu Al Hasaniya'),
  ('صبحان', 'Subhan'),
  ('غرب أبو فطيرة الحرفية', 'West Abu Fatira Industrial'),
  ('الأحمدي', 'Ahmadi'),
  ('الفحيحيل', 'Fahaheel'),
  ('المنقف', 'Mangaf'),
  ('أبو حليفة', 'Abu Halifa'),
  ('المهبولة', 'Mahboula'),
  ('الفنطاس', 'Fintas'),
  ('العقيلة', 'Egaila'),
  ('الرقة', 'Riqqa'),
  ('هدية', 'Hadiya'),
  ('الصباحية', 'Sabahiya'),
  ('الظهر', 'Dhaher'),
  ('جابر العلي', 'Jaber Al Ali'),
  ('فهد الأحمد', 'Fahad Al Ahmad'),
  ('علي صباح السالم', 'Ali Sabah Al Salem'),
  ('صباح الأحمد السكنية', 'Sabah Al Ahmad Residential'),
  ('صباح الأحمد البحرية', 'Sabah Al Ahmad Sea City'),
  ('الخيران', 'Khairan'),
  ('الوفرة', 'Wafra'),
  ('الوفرة السكنية', 'Wafra Residential'),
  ('الزور', 'Zour'),
  ('النويصيب', 'Nuwaiseeb'),
  ('ميناء عبدالله', 'Mina Abdullah'),
  ('الشعيبة', 'Shuaiba'),
  ('بنيدر', 'Bneider'),
  ('الجليعة', 'Julaia'),
  ('الضباعية', 'Dhubaiya'),
  ('الجهراء', 'Jahra'),
  ('القصر', 'Qasr'),
  ('النعيم', 'Naeem'),
  ('النسيم', 'Naseem'),
  ('العيون', 'Oyoun'),
  ('الواحة', 'Waha'),
  ('تيماء', 'Taima'),
  ('سعد العبدالله', 'Saad Al Abdullah'),
  ('الصليبية', 'Sulaibiya'),
  ('أمغرة', 'Amghara'),
  ('العبدلي', 'Abdali'),
  ('كبد', 'Kabd'),
  ('المطلاع', 'Mutlaa'),
  ('السالمي', 'Salmi'),
  ('الصبية', 'Subiya')
) as v (ar, en) where a.name_ar = v.ar;

update public.site_settings set hero_title_en = 'Sell it. Snap it up. Make the most of it.',
  hero_subtitle_en = 'Used items from people across Kuwait, from cars to children''s toys. Posting is free.';

update public.site_pages set body = replace(body,
    'نستخدم ملفات الارتباط الضرورية لتسجيل الدخول فقط، ولا نستخدم أدوات تتبع إعلانية.',
    'نستخدم ملفات الارتباط الضرورية لتسجيل الدخول، ولحفظ اللغة والمظهر اللذين تختارهما فقط. لا نستخدم أدوات تتبع إعلانية.')
  where slug = 'privacy';
update public.site_pages p set title_en = v.title, body_en = v.body from (values
  ('about', 'About LOGTA', 'LOGTA is a Kuwaiti marketplace where individuals buy and sell used items.

## How does it work?
The seller lists an item with photos, a description and a price in Kuwaiti dinars. The buyer gets in touch through chat on the site, or through WhatsApp if the seller allows it.

## What does it cost?
Posting listings, browsing and contacting sellers are completely free.

## What is the site''s role?
LOGTA is only a place to list items and get in touch. We do not own the items listed, we do not receive any money, and we do not act as an intermediary in payment or delivery.'),
  ('safety', 'Safety tips', '## Before you meet
- Ask about the item''s condition and request more photos if you need them.
- Be wary of a price far below the usual one.
- Do not pay a deposit to someone you do not know.

## When you meet
- Choose a busy public place, preferably in the daytime.
- Inspect the item and try it before you pay.
- For cars: check the registration book and the owner''s name, and complete the transfer through the official authority.

## Protect your information
- Do not share a verification code or your bank card details with anyone.
- Do not enter your bank details in a link the other person sends you.
- The LOGTA team will never ask you for your password or for any payment.

## If you doubt a listing
Use the "Report" button on the listing page, or block the user from inside the chat. If you are a victim of fraud, contact the Ministry of Interior.'),
  ('terms', 'Terms of use', 'By using the LOGTA website you agree to the following terms.

## Your account
- You are responsible for the accuracy of your information and for everything done through your account.
- Impersonating other people is not allowed.

## Your listings
- You must own the item or be authorised to sell it.
- The photos, description and price must be accurate.
- It is forbidden to offer anything banned by Kuwaiti law, including weapons, drugs, alcohol, medicines, and counterfeit or stolen goods.
- It is forbidden to repeat the same listing or to send unwanted messages.

## Moderation
The site''s administration may remove any listing that breaks the rules and ban accounts that violate these terms.

## Liability
Agreement, payment and delivery are directly between the seller and the buyer. The site is not a party to any sale.

## Listing duration
- Every listing has a validity period, shown to you on your listings page. When it ends, the listing disappears from the site and stays in your account.
- You can renew a listing for free a few days before it expires or after it has expired.
- A listing removed by the administration cannot be renewed.'),
  ('privacy', 'Privacy policy', '## Information we keep
- Your email address and an encrypted password, for signing in.
- Your username, display name, photo and bio, if you add them.
- Your listings and their photos, your favourites and your chats.
- A WhatsApp number, if you choose to add one.

## Who sees your information
- Your profile and your active listings are visible to everyone.
- Your email address is visible only to you and to the site''s administration.
- A WhatsApp number is shown only to a signed-in user, and only on listings where you allowed it.
- Your chats are visible on the site only to the two people in them, and the admin panel does not show them.

## Photos
We compress photos again before they are uploaded, which removes the location data attached to them.

## Deleting your information
You can delete your account from the settings page. This deletes your profile, listings, photos and chats.

## Cookies
We only use cookies that are necessary for signing in and for remembering the language and appearance you choose. We do not use advertising trackers.

## View counter and notifications
- We count a view once a day per visitor using an encrypted code, and we do not keep the internet address itself. These codes are deleted after about two days.
- We keep your account''s notifications inside the site and do not share them with anyone.
- The site''s server rebuilds every photo you upload, which removes its location and device data.')
) as v (slug, title, body) where p.slug = v.slug;

-- The English columns go last, where a view may grow.
create or replace view public.listing_cards with (security_invoker = true) as
select l.id, l.seller_id, l.title, l.price, l.is_negotiable, l.condition, l.status, l.is_hidden, l.removal_reason,
       l.category_id, c.slug as category_slug, c.name_ar as category_name,
       l.governorate_id, g.name_ar as governorate_name, l.area_id, a.name_ar as area_name,
       l.views_count, l.featured_until, coalesce(l.featured_until > now(), false) as is_featured,
       l.created_at, l.search_text,
       (select i.path from public.listing_images i where i.listing_id = l.id order by i.position limit 1) as cover_path,
       l.expires_at, l.renewed_count, l.last_renewed_at,
       case when l.status <> 'active' then l.status::text
            when l.expires_at <= now() then 'expired'
            when l.expires_at <= now() + make_interval(days => (select notice_days from public.site_settings)) then 'expiring'
            else 'active' end as state,
       c.name_en as category_name_en, g.name_en as governorate_name_en, a.name_en as area_name_en
from public.listings l
join public.categories c on c.id = l.category_id
join public.governorates g on g.id = l.governorate_id
join public.areas a on a.id = l.area_id;

-------------------------------------------------------------------------------
-- Search in either language. Listings stay as their owners wrote them; the search words are widened instead:
-- "iphone" also finds "آيفون", and names of categories and areas match in both languages.
-------------------------------------------------------------------------------
create table private.search_groups (id int generated always as identity primary key, words text[] not null);
create index search_groups_words on private.search_groups using gin (words);
alter table private.search_groups enable row level security;
insert into private.search_groups (words) values
  (array['iphone', 'ايفون']),
  (array['samsung', 'سامسونج']),
  (array['galaxy', 'جالكسي', 'قالكسي']),
  (array['macbook', 'ماكبوك']),
  (array['laptop', 'لابتوب']),
  (array['phone', 'mobile', 'جوال', 'هاتف', 'تلفون', 'موبايل']),
  (array['computer', 'pc', 'كمبيوتر']),
  (array['playstation', 'بلايستيشن', 'سوني']),
  (array['gaming', 'العاب', 'قيمنق', 'جيمنج']),
  (array['camera', 'كاميرا']),
  (array['tv', 'television', 'تلفزيون']),
  (array['tablet', 'ipad', 'ايباد', 'تابلت']),
  (array['headphones', 'سماعه', 'سماعات']),
  (array['car', 'cars', 'سياره', 'سيارات']),
  (array['suv', 'جيب']),
  (array['chevrolet', 'chevy', 'شفروليه', 'شيفروليه']),
  (array['tahoe', 'تاهو']),
  (array['toyota', 'تويوتا']),
  (array['land', 'cruiser', 'لاندكروزر', 'لاند']),
  (array['mercedes', 'مرسيدس']),
  (array['bmw', 'بي ام']),
  (array['nissan', 'نيسان']),
  (array['patrol', 'باترول']),
  (array['lexus', 'لكزس']),
  (array['ford', 'فورد']),
  (array['honda', 'هوندا']),
  (array['gmc', 'جمس']),
  (array['motorcycle', 'دراجه ناريه']),
  (array['sofa', 'couch', 'كنب', 'كنبه', 'صوفا']),
  (array['table', 'طاوله']),
  (array['chair', 'chairs', 'كرسي', 'كراسي']),
  (array['bed', 'سرير']),
  (array['bedroom', 'نوم']),
  (array['wardrobe', 'closet', 'كبت', 'خزانه']),
  (array['furniture', 'اثاث']),
  (array['carpet', 'rug', 'سجاد']),
  (array['fridge', 'refrigerator', 'ثلاجه']),
  (array['washing', 'washer', 'غساله']),
  (array['oven', 'فرن']),
  (array['apartment', 'flat', 'شقه']),
  (array['house', 'villa', 'منزل', 'بيت', 'فيلا']),
  (array['office', 'مكتب']),
  (array['rent', 'ايجار', 'للايجار']),
  (array['sale', 'للبيع']),
  (array['watch', 'ساعه']),
  (array['bag', 'handbag', 'حقيبه', 'شنطه']),
  (array['shoes', 'sneakers', 'حذاء', 'جوتي', 'نعال']),
  (array['dress', 'فستان']),
  (array['perfume', 'عطر']),
  (array['baby', 'kids', 'child', 'children', 'طفل', 'اطفال']),
  (array['stroller', 'عربه', 'عربانه']),
  (array['crib', 'سرير']),
  (array['toys', 'toy', 'لعبه', 'العاب']),
  (array['bicycle', 'bike', 'دراجه', 'سيكل', 'قاري']),
  (array['treadmill', 'مشي', 'سير']),
  (array['weights', 'dumbbells', 'اوزان', 'دمبل']),
  (array['sport', 'sports', 'رياضه', 'رياضي']),
  (array['coffee', 'قهوه']),
  (array['camping', 'تخييم', 'مخيم']),
  (array['tent', 'خيمه']),
  (array['tools', 'tool', 'ادوات', 'عده']),
  (array['book', 'books', 'كتاب', 'كتب']),
  (array['leather', 'جلد']),
  (array['wood', 'wooden', 'خشب', 'خشبي']),
  (array['black', 'اسود']),
  (array['white', 'ابيض']),
  (array['used', 'مستعمل']),
  (array['new', 'جديد']);

create or replace function public.search_page(
  p_query text default null, p_category int default null, p_governorate int default null, p_area int default null,
  p_min numeric default null, p_max numeric default null, p_condition public.listing_condition default null,
  p_sort text default 'best', p_limit int default 24, p_offset int default 0
) returns jsonb
language plpgsql stable security definer set search_path = '' set plan_cache_mode = 'force_custom_plan' as $$
declare
  words text[];
  first_patterns text[];
  first_categories int[];
  first_areas int[];
  result jsonb;
begin
  select array_agg(w order by char_length(w) desc) into words
  from (select distinct case when char_length(x) > 4 then regexp_replace(x, '^ال', '') else x end as w
        from regexp_split_to_table(public.normalize_ar(left(p_query, 100)), '\s+') as x where x <> '' limit 8) as s;

  with terms as materialized (
    select n,
      array(select '%' || replace(replace(replace(v, '\', '\\'), '%', '\%'), '_', '\_') || '%'
            from (select w as v union select unnest(g.words) from private.search_groups g where g.words @> array[w]) s) as patterns,
      case when char_length(w) < 3 then '{}'::int[] else array(select c.id from public.categories c
        where position(w in public.normalize_ar(c.name_ar || ' ' || c.name_en)) > 0) end as categories,
      case when char_length(w) < 3 then '{}'::int[] else array(select a.id from public.areas a join public.governorates g on g.id = a.governorate_id
        where position(w in public.normalize_ar(a.name_ar || ' ' || a.name_en || ' ' || g.name_ar || ' ' || g.name_en)) > 0) end as areas
    from unnest(words) with ordinality as u(w, n)
  )
  select (select patterns from terms where n = 1), (select categories from terms where n = 1), (select areas from terms where n = 1)
  into first_patterns, first_categories, first_areas;

  with terms as materialized (
    select array(select '%' || replace(replace(replace(v, '\', '\\'), '%', '\%'), '_', '\_') || '%'
            from (select w as v union select unnest(g.words) from private.search_groups g where g.words @> array[w]) s) as patterns,
      case when char_length(w) < 3 then '{}'::int[] else array(select c.id from public.categories c
        where position(w in public.normalize_ar(c.name_ar || ' ' || c.name_en)) > 0) end as categories,
      case when char_length(w) < 3 then '{}'::int[] else array(select a.id from public.areas a join public.governorates g on g.id = a.governorate_id
        where position(w in public.normalize_ar(a.name_ar || ' ' || a.name_en || ' ' || g.name_ar || ' ' || g.name_en)) > 0) end as areas
    from unnest(words) as u(w)
  ), hits as materialized (
    select l.id, l.price, l.created_at, coalesce(l.featured_until > now(), false) as featured,
      words is not null and p_sort = 'best' and not exists (
        select 1 from terms t where not public.normalize_ar(l.title) like any (t.patterns)) as in_title
    from public.listings l
    where l.status = 'active' and not l.is_hidden and l.expires_at > now()
      -- The longest word alone, in a form the indexes can answer. The check below covers every word.
      and (words is null or l.search_text like any (first_patterns) or l.category_id = any (first_categories) or l.area_id = any (first_areas))
      and not exists (select 1 from terms t
        where not (l.search_text like any (t.patterns) or l.category_id = any (t.categories) or l.area_id = any (t.areas)))
      and (p_category is null or l.category_id = p_category)
      and (p_governorate is null or l.governorate_id = p_governorate)
      and (p_area is null or l.area_id = p_area)
      and (p_min is null or l.price >= p_min)
      and (p_max is null or l.price <= p_max)
      and (p_condition is null or l.condition = p_condition)
  ), page as (
    select h.id, row_number() over (order by
      case when p_sort in ('best', 'newest') then h.featured end desc,
      case when p_sort = 'best' then h.in_title end desc,
      case when p_sort = 'price_asc' then h.price end,
      case when p_sort = 'price_desc' then h.price end desc,
      h.created_at desc, h.id) as n
    from hits h
    order by n limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0)
  )
  select jsonb_build_object('total', (select count(*) from hits),
    'listings', coalesce((select jsonb_agg(to_jsonb(c) - 'search_text' order by p.n)
      from page p join public.listing_cards c on c.id = p.id), '[]'))
  into result;
  return result;
end $$;

-------------------------------------------------------------------------------
-- Demonstration listings. They have a table of their own, so nothing that works on real listings (chats, favourites,
-- reports, notifications, expiry, statistics, the sitemap) can ever touch them, and removing them cannot touch a real one.
-------------------------------------------------------------------------------
create table public.demo_listings (
  id int generated always as identity primary key,
  -- Fixed name, used in the address and by the photos, and what keeps a repeated seed from adding a second copy.
  key text not null unique check (key ~ '^[a-z0-9-]{3,40}$'),
  is_demo boolean not null default true check (is_demo),
  is_visible boolean not null default true,
  category_id int not null references public.categories (id) on delete cascade,
  area_id int references public.areas (id) on delete set null,
  title_ar text not null check (char_length(title_ar) between 2 and 80),
  title_en text not null check (char_length(title_en) between 2 and 80),
  description_ar text not null check (char_length(description_ar) between 10 and 2000),
  description_en text not null check (char_length(description_en) between 10 and 2000),
  price numeric(10, 3) not null check (price >= 0 and price <= 5000000),
  condition public.listing_condition,
  -- [{"ar": ["name", "value"], "en": ["name", "value"]}]
  specs jsonb not null default '[]' check (jsonb_typeof(specs) = 'array'),
  -- How many photos public/demo holds: <key>-1.webp, <key>-2.webp, with <key>-1_t.webp as the small one.
  photos int not null default 1 check (photos between 1 and 5),
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);
create index demo_listings_category on public.demo_listings (category_id);
create index demo_listings_area on public.demo_listings (area_id);
alter table public.demo_listings enable row level security;
revoke all on public.demo_listings from anon, authenticated;
grant select on public.demo_listings to anon, authenticated;
grant update (is_visible, category_id, area_id, title_ar, title_en, description_ar, description_en, price, condition, updated_at), delete
  on public.demo_listings to authenticated;
create policy "visible demos" on public.demo_listings for select to anon, authenticated
  using (is_visible or (select private.is_admin()));
create policy "admin edits demos" on public.demo_listings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin deletes demos" on public.demo_listings for delete to authenticated
  using ((select private.is_admin()));

insert into public.demo_listings
  (key, category_id, area_id, title_ar, title_en, description_ar, description_en, price, condition, specs, photos, sort_order)
select v.key, c.id, a.id, v.ta, v.te, v.da, v.de, v.price, v.condition::public.listing_condition, v.specs::jsonb, v.photos, v.sort
from (values
  ('tahoe-2021', 'vehicles', 'العاصمة', 'الشويخ الصناعية', 'شفروليه تاهو 2021', 'Chevrolet Tahoe 2021',
   'سيارة عائلية واسعة بثلاثة صفوف من المقاعد، محرك V8 وناقل أوتوماتيك. الداخلية جلد ونظيفة، والصيانة منتظمة.',
   'Spacious family SUV with three rows of seats, a V8 engine and automatic transmission. Clean leather interior and regular servicing.',
   11500, 'good', '[{"ar": ["سنة الصنع", "2021"], "en": ["Year", "2021"]}, {"ar": ["الممشى", "68,000 كم"], "en": ["Mileage", "68,000 km"]}, {"ar": ["المحرك", "V8 سعة 5.3 لتر"], "en": ["Engine", "5.3L V8"]}, {"ar": ["ناقل الحركة", "أوتوماتيك"], "en": ["Transmission", "Automatic"]}]', /*tahoe-2021*/2, 1),
  ('land-cruiser-2020', 'vehicles', 'الأحمدي', 'الفحيحيل', 'تويوتا لاندكروزر 2020', 'Toyota Land Cruiser 2020',
   'دفع رباعي مناسب للبر والسفر، بحالة نظيفة من الداخل والخارج. فحص شامل ومفتاحان.',
   'Four-wheel drive ready for the desert and long trips, clean inside and out. Fully inspected, with two keys.',
   17800, 'good', '[{"ar": ["سنة الصنع", "2020"], "en": ["Year", "2020"]}, {"ar": ["الممشى", "82,000 كم"], "en": ["Mileage", "82,000 km"]}, {"ar": ["الدفع", "رباعي"], "en": ["Drive", "4WD"]}, {"ar": ["ناقل الحركة", "أوتوماتيك"], "en": ["Transmission", "Automatic"]}]', /*land-cruiser-2020*/2, 10),
  ('mercedes-e300', 'vehicles', 'حولي', 'السالمية', 'مرسيدس E300', 'Mercedes-Benz E300',
   'سيدان فاخرة وهادئة على الطريق، مقصورة أنيقة وكاميرا خلفية وحساسات وقوف.',
   'A refined and quiet luxury sedan with an elegant cabin, reversing camera and parking sensors.',
   12900, 'like_new', '[{"ar": ["الفئة", "E300"], "en": ["Class", "E300"]}, {"ar": ["الممشى", "54,000 كم"], "en": ["Mileage", "54,000 km"]}, {"ar": ["الهيكل", "سيدان"], "en": ["Body", "Sedan"]}, {"ar": ["ناقل الحركة", "أوتوماتيك"], "en": ["Transmission", "Automatic"]}]', /*mercedes-e300*/2, 19),
  ('iphone-15-pro', 'electronics', 'حولي', 'حولي', 'آيفون 15 برو', 'iPhone 15 Pro',
   'جهاز بحالة ممتازة مع العلبة والكيبل الأصلي. الشاشة بدون خدوش والبطارية بصحة جيدة.',
   'Excellent condition with the box and original cable. Scratch-free screen and healthy battery.',
   245, 'like_new', '[{"ar": ["التخزين", "256 جيجابايت"], "en": ["Storage", "256 GB"]}, {"ar": ["صحة البطارية", "92%"], "en": ["Battery health", "92%"]}, {"ar": ["المحتويات", "العلبة والكيبل"], "en": ["Included", "Box and cable"]}]', /*iphone-15-pro*/2, 2),
  ('galaxy-s24-ultra', 'electronics', 'الفروانية', 'خيطان', 'سامسونج Galaxy S24 Ultra', 'Samsung Galaxy S24 Ultra',
   'هاتف بشاشة كبيرة وقلم مدمج وكاميرا بتقريب عالٍ. مستخدم لفترة قصيرة مع غطاء حماية.',
   'Large-screen phone with a built-in pen and a high-zoom camera. Lightly used, with a protective case.',
   230, 'like_new', '[{"ar": ["التخزين", "256 جيجابايت"], "en": ["Storage", "256 GB"]}, {"ar": ["الذاكرة", "12 جيجابايت"], "en": ["Memory", "12 GB"]}, {"ar": ["المحتويات", "القلم وغطاء حماية"], "en": ["Included", "Pen and case"]}]', /*galaxy-s24-ultra*/2, 11),
  ('macbook-air', 'electronics', 'العاصمة', 'شرق', 'لابتوب MacBook Air', 'MacBook Air Laptop',
   'لابتوب خفيف ونحيف مناسب للدراسة والعمل، يعمل بهدوء وبطاريته تكفي يوم عمل.',
   'Thin and light laptop for study and work. It runs silently and the battery lasts a working day.',
   210, 'good', '[{"ar": ["الشاشة", "13 بوصة"], "en": ["Screen", "13 inch"]}, {"ar": ["التخزين", "256 جيجابايت"], "en": ["Storage", "256 GB"]}, {"ar": ["الذاكرة", "8 جيجابايت"], "en": ["Memory", "8 GB"]}]', /*macbook-air*/2, 20),
  ('modern-sofa', 'furniture', 'حولي', 'مشرف', 'طقم كنب مودرن', 'Modern Sofa Set',
   'طقم كنب بتصميم عصري وقماش مريح سهل التنظيف، يناسب الصالة أو الديوانية.',
   'Contemporary sofa set in comfortable, easy-to-clean fabric. Suits a living room or a diwaniya.',
   180, 'good', '[{"ar": ["عدد المقاعد", "5"], "en": ["Seats", "5"]}, {"ar": ["الخامة", "قماش وخشب"], "en": ["Material", "Fabric and wood"]}, {"ar": ["الفك والتركيب", "سهل الفك"], "en": ["Assembly", "Easy to dismantle"]}]', /*modern-sofa*/2, 3),
  ('dining-table', 'furniture', 'مبارك الكبير', 'القرين', 'طاولة طعام مع كراسي', 'Dining Table with Chairs',
   'طاولة طعام متينة مع كراسيها، سطح نظيف وبدون كسور. مناسبة للعائلة والضيوف.',
   'Sturdy dining table with its chairs. Clean top with no damage. Good for family and guests.',
   120, 'good', '[{"ar": ["الخامة", "خشب"], "en": ["Material", "Wood"]}, {"ar": ["عدد الكراسي", "6"], "en": ["Chairs", "6"]}, {"ar": ["المقاس", "180 × 90 سم"], "en": ["Size", "180 × 90 cm"]}]', /*dining-table*/2, 12),
  ('bedroom-set', 'furniture', 'الجهراء', 'سعد العبدالله', 'غرفة نوم كاملة', 'Complete Bedroom Set',
   'غرفة نوم بألوان هادئة تشمل السرير وكومدينتين والخزانة، نظيفة ومحافظ عليها.',
   'Bedroom set in calm colours with the bed, two nightstands and a wardrobe. Clean and well kept.',
   320, 'like_new', '[{"ar": ["المقاس", "سرير كينج"], "en": ["Size", "King-size bed"]}, {"ar": ["المحتويات", "سرير وكومدينتان وخزانة"], "en": ["Included", "Bed, two nightstands, wardrobe"]}, {"ar": ["الخامة", "خشب"], "en": ["Material", "Wood"]}]', /*bedroom-set*/2, 21),
  ('apartment-rent', 'real-estate', 'حولي', 'الجابرية', 'شقة للإيجار', 'Apartment for Rent',
   'شقة مضيئة بتشطيب حديث ومطبخ مجهز، قريبة من الخدمات. السعر المعروض إيجار شهري.',
   'Bright apartment with modern finishing and a fitted kitchen, close to services. The price shown is monthly rent.',
   450, null, '[{"ar": ["نوع العرض", "إيجار شهري"], "en": ["Offer", "Monthly rent"]}, {"ar": ["الغرف", "2"], "en": ["Bedrooms", "2"]}, {"ar": ["الحمامات", "2"], "en": ["Bathrooms", "2"]}, {"ar": ["المساحة", "95 م²"], "en": ["Area", "95 m²"]}]', /*apartment-rent*/2, 4),
  ('house-sale', 'real-estate', 'مبارك الكبير', 'المسايل', 'منزل للبيع', 'House for Sale',
   'منزل عائلي بواجهة حديثة وحديقة صغيرة ومواقف خاصة، في منطقة سكنية هادئة.',
   'Family house with a modern façade, a small garden and private parking in a quiet residential area.',
   385000, null, '[{"ar": ["نوع العرض", "بيع"], "en": ["Offer", "Sale"]}, {"ar": ["الغرف", "5"], "en": ["Bedrooms", "5"]}, {"ar": ["المساحة", "400 م²"], "en": ["Area", "400 m²"]}, {"ar": ["الأدوار", "3"], "en": ["Floors", "3"]}]', /*house-sale*/2, 13),
  ('office-rent', 'real-estate', 'العاصمة', 'المرقاب', 'مكتب تجاري للإيجار', 'Commercial Office for Rent',
   'مكتب جاهز بإضاءة طبيعية ومساحات عمل مفتوحة وغرفة اجتماعات. السعر المعروض إيجار شهري.',
   'Ready office with natural light, open workspaces and a meeting room. The price shown is monthly rent.',
   650, null, '[{"ar": ["نوع العرض", "إيجار شهري"], "en": ["Offer", "Monthly rent"]}, {"ar": ["المساحة", "120 م²"], "en": ["Area", "120 m²"]}, {"ar": ["التكييف", "مركزي"], "en": ["Cooling", "Central"]}]', /*office-rent*/2, 22),
  ('wrist-watch', 'fashion', 'العاصمة', 'الصالحية', 'ساعة يد', 'Wristwatch',
   'ساعة كلاسيكية أنيقة تناسب العمل والمناسبات، تعمل بدقة وبدون خدوش ظاهرة.',
   'Elegant classic watch for work and occasions. Keeps good time, with no visible scratches.',
   75, 'like_new', '[{"ar": ["الخامة", "ستانلس ستيل"], "en": ["Material", "Stainless steel"]}, {"ar": ["الحركة", "كوارتز"], "en": ["Movement", "Quartz"]}, {"ar": ["مقاومة الماء", "نعم"], "en": ["Water resistance", "Yes"]}]', /*wrist-watch*/2, 5),
  ('handbag', 'fashion', 'حولي', 'الشعب', 'حقيبة نسائية', 'Women’s Handbag',
   'حقيبة يد بتصميم بسيط وأنيق، نظيفة من الداخل وسحابها يعمل جيداً.',
   'Handbag with a simple, elegant design. Clean inside, with a smooth zip.',
   60, 'like_new', '[{"ar": ["الخامة", "جلد"], "en": ["Material", "Leather"]}, {"ar": ["المقاس", "متوسط"], "en": ["Size", "Medium"]}, {"ar": ["الحزام", "قابل للتعديل"], "en": ["Strap", "Adjustable"]}]', /*handbag*/2, 14),
  ('sneakers', 'fashion', 'الفروانية', 'الرحاب', 'حذاء رياضي', 'Sports Shoes',
   'حذاء مريح للمشي والتمارين اليومية، خفيف ونعله بحالة جيدة.',
   'Comfortable shoes for walking and daily exercise. Light, with the soles in good condition.',
   22, 'good', '[{"ar": ["المقاس", "43"], "en": ["Size", "EU 43"]}, {"ar": ["الاستخدام", "مشي وتمارين"], "en": ["Use", "Walking and training"]}]', /*sneakers*/2, 23),
  ('stroller', 'kids', 'الأحمدي', 'المنقف', 'عربة أطفال', 'Baby Stroller',
   'عربة أطفال سهلة الطي مع مظلة وحزام أمان، عجلاتها سلسة ومناسبة للمشاوير اليومية.',
   'Easy-fold stroller with a canopy and safety harness. Smooth wheels, ideal for daily outings.',
   45, 'good', '[{"ar": ["العمر المناسب", "حتى 3 سنوات"], "en": ["Suitable age", "Up to 3 years"]}, {"ar": ["الطي", "سهل"], "en": ["Folding", "Easy fold"]}]', /*stroller*/2, 6),
  ('car-seat', 'kids', 'الفروانية', 'العمرية', 'كرسي سيارة للأطفال', 'Child Car Seat',
   'كرسي سيارة بحزام خماسي وغطاء قابل للغسل، نظيف ولم يتعرض لحادث.',
   'Car seat with a five-point harness and a washable cover. Clean and never in an accident.',
   30, 'good', '[{"ar": ["الحزام", "خماسي"], "en": ["Harness", "Five-point"]}, {"ar": ["الغطاء", "قابل للغسل"], "en": ["Cover", "Washable"]}]', /*car-seat*/2, 15),
  ('baby-crib', 'kids', 'الجهراء', 'النعيم', 'سرير أطفال', 'Baby Crib',
   'سرير أطفال خشبي متين بحواف آمنة وألوان هادئة، سهل التركيب.',
   'Sturdy wooden crib with safe edges and calm colours. Easy to assemble.',
   55, 'like_new', '[{"ar": ["الخامة", "خشب"], "en": ["Material", "Wood"]}, {"ar": ["المقاس", "120 × 60 سم"], "en": ["Size", "120 × 60 cm"]}]', /*baby-crib*/2, 24),
  ('playstation-5', 'games-hobbies', 'حولي', 'الرميثية', 'جهاز PlayStation 5', 'PlayStation 5 Console',
   'جهاز ألعاب بحالة ممتازة مع يد تحكم وجميع الكيبلات، يعمل بدون أي مشاكل.',
   'Console in excellent condition with a controller and all cables. Works perfectly.',
   125, 'like_new', '[{"ar": ["التخزين", "825 جيجابايت"], "en": ["Storage", "825 GB"]}, {"ar": ["المحتويات", "يد تحكم وكيبلات"], "en": ["Included", "Controller and cables"]}]', /*playstation-5*/2, 7),
  ('gaming-pc', 'games-hobbies', 'العاصمة', 'السرة', 'كمبيوتر Gaming', 'Gaming PC',
   'كمبيوتر ألعاب بإضاءة هادئة وتبريد جيد، يشغّل الألعاب الحديثة بسلاسة.',
   'Gaming computer with soft lighting and good cooling. Runs modern games smoothly.',
   420, 'good', '[{"ar": ["الذاكرة", "32 جيجابايت"], "en": ["Memory", "32 GB"]}, {"ar": ["التخزين", "1 تيرابايت SSD"], "en": ["Storage", "1 TB SSD"]}, {"ar": ["كرت الشاشة", "RTX 4070"], "en": ["Graphics", "RTX 4070"]}]', /*gaming-pc*/2, 16),
  ('toys-figures', 'games-hobbies', 'مبارك الكبير', 'العدان', 'مجموعة ألعاب ومجسمات', 'Toys and Figures Collection',
   'مجموعة ألعاب ومجسمات متنوعة للعرض والهواة، قطعها نظيفة ومحفوظة بعناية.',
   'A varied collection of toys and figures for display and hobbyists. Clean pieces, carefully kept.',
   35, 'good', '[{"ar": ["النوع", "مجسمات وألعاب"], "en": ["Type", "Figures and toys"]}, {"ar": ["الاستخدام", "عرض وهواية"], "en": ["Use", "Display and hobby"]}]', /*toys-figures*/2, 25),
  ('treadmill', 'sports', 'الأحمدي', 'الفنطاس', 'جهاز مشي رياضي', 'Treadmill',
   'جهاز مشي كهربائي بسرعات متعددة وشاشة تعرض الوقت والمسافة، يعمل بهدوء.',
   'Electric treadmill with several speeds and a display for time and distance. Runs quietly.',
   140, 'good', '[{"ar": ["السرعة القصوى", "14 كم/س"], "en": ["Top speed", "14 km/h"]}, {"ar": ["الشاشة", "رقمية"], "en": ["Display", "Digital"]}]', /*treadmill*/2, 8),
  ('road-bike', 'sports', 'العاصمة', 'الشامية', 'دراجة رياضية', 'Sports Bicycle',
   'دراجة رياضية خفيفة بتروس متعددة وفرامل بحالة جيدة، جاهزة للاستخدام.',
   'Light sports bicycle with multiple gears and good brakes. Ready to ride.',
   95, 'good', '[{"ar": ["المقاس", "مقاس متوسط"], "en": ["Size", "Medium frame"]}, {"ar": ["التروس", "21 سرعة"], "en": ["Gears", "21-speed"]}]', /*road-bike*/2, 17),
  ('weights-set', 'sports', 'الفروانية', 'الأندلس', 'مجموعة أوزان', 'Weights Set',
   'مجموعة أوزان متدرجة للتمرين في المنزل، متينة وسهلة التخزين.',
   'Graduated weights for training at home. Durable and easy to store.',
   65, 'good', '[{"ar": ["الوزن الكلي", "60 كجم"], "en": ["Total weight", "60 kg"]}, {"ar": ["الخامة", "حديد ومطاط"], "en": ["Material", "Iron and rubber"]}]', /*weights-set*/2, 26),
  ('coffee-machine', 'misc', 'حولي', 'سلوى', 'ماكينة قهوة', 'Coffee Machine',
   'ماكينة إسبريسو منزلية مع عصا بخار للحليب، نظيفة ومصانة وتحضّر القهوة بسرعة.',
   'Home espresso machine with a steam wand for milk. Clean, maintained and quick to brew.',
   70, 'like_new', '[{"ar": ["النوع", "إسبريسو"], "en": ["Type", "Espresso"]}, {"ar": ["رغوة الحليب", "نعم"], "en": ["Milk frother", "Yes"]}]', /*coffee-machine*/2, 9),
  ('camping-gear', 'misc', 'الجهراء', 'كبد', 'أدوات تخييم', 'Camping Gear',
   'عدة تخييم للبر تشمل خيمة ومستلزمات أساسية، نظيفة وجاهزة للموسم.',
   'Desert camping kit with a tent and basic supplies. Clean and ready for the season.',
   50, 'good', '[{"ar": ["المحتويات", "خيمة ومستلزمات"], "en": ["Included", "Tent and supplies"]}, {"ar": ["تتسع إلى", "4 أشخاص"], "en": ["Sleeps", "4 people"]}]', /*camping-gear*/2, 18),
  ('tool-set', 'misc', 'الأحمدي', 'الصباحية', 'مجموعة أدوات منزلية', 'Home Tool Set',
   'مجموعة أدوات يدوية للصيانة المنزلية، مرتبة وقطعها مكتملة.',
   'Hand tools for home repairs. Well organised, with every piece included.',
   28, 'good', '[{"ar": ["الاستخدام", "صيانة منزلية"], "en": ["Use", "Home repairs"]}, {"ar": ["الخامة", "ستيل"], "en": ["Material", "Steel"]}]', /*tool-set*/2, 27)
) as v (key, category, governorate, area, ta, te, da, de, price, condition, specs, photos, sort)
join public.categories c on c.slug = v.category
left join public.governorates g on g.name_ar = v.governorate
left join public.areas a on a.name_ar = v.area and a.governorate_id = g.id
on conflict (key) do nothing;

-------------------------------------------------------------------------------
-- Day by day figures for the admin charts. Real people and real listings only.
-------------------------------------------------------------------------------
create function public.admin_trends(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select jsonb_agg(jsonb_build_object('day', d::date,
      'listings', (select count(*) from public.listings l where (l.created_at at time zone 'Asia/Kuwait')::date = d::date),
      'users', (select count(*) from public.profiles p where (p.created_at at time zone 'Asia/Kuwait')::date = d::date)) order by d)
    from generate_series((now() at time zone 'Asia/Kuwait')::date - (least(greatest(p_days, 7), 90) - 1),
      (now() at time zone 'Asia/Kuwait')::date, interval '1 day') d);
end $$;

-- Editing a demonstration listing is logged like any other admin change.
create trigger audit_admin_edit after insert or update or delete on public.demo_listings
  for each row execute function private.audit_admin_edit();

revoke all on private.search_groups from public, anon, authenticated;
revoke execute on function public.admin_trends(int) from public, anon, authenticated;
grant execute on function public.admin_trends(int) to authenticated;
