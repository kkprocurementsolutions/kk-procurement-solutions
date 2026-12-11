create table public.procurement_supplier_evidence (
  id uuid primary key default gen_random_uuid(),
  supplier_name text not null check (char_length(btrim(supplier_name)) between 1 and 160),
  country text not null check (char_length(btrim(country)) between 1 and 80),
  capabilities text not null check (char_length(btrim(capabilities)) between 1 and 400),
  source_url text not null unique check (source_url like 'https://%' and char_length(source_url) <= 600),
  observation text not null check (char_length(btrim(observation)) between 1 and 600),
  reviewed_on date not null default current_date,
  reviewed_by uuid references auth.users(id) on delete set null,
  search_document tsvector generated always as (
    to_tsvector('simple', supplier_name || ' ' || country || ' ' || capabilities || ' ' || observation)
  ) stored
);

create index procurement_supplier_evidence_search_idx
  on public.procurement_supplier_evidence using gin (search_document);

alter table public.procurement_supplier_evidence enable row level security;
revoke all on public.procurement_supplier_evidence from public, anon, authenticated, service_role;
grant select, insert, update on public.procurement_supplier_evidence to service_role;

insert into public.procurement_supplier_evidence
  (supplier_name, country, capabilities, source_url, observation, reviewed_on)
values
  ('Cap-Promo', 'Vietnam', 'golf cap hats headwear OEM polyester flat logo embroidery', 'https://cappromos.com/about-us/',
   'Lists golf caps and describes owned sewing and embroidery facilities in Ho Chi Minh City.', '2026-12-10'),
  ('DADA', 'Bangladesh', 'golf cap hats headwear performance OEM flat logo embroidery', 'https://dadacorp.com/sub/sub05_01.php',
   'Lists performance hats and in-house embroidery and identifies Dhaka as its main factory. Exact golf-cap fit requires confirmation.', '2026-12-10'),
  ('NR Caps & Headwear', 'Bangladesh', 'golf cap hats headwear structured OEM flat logo embroidery', 'https://www.nrcapsbd.com/about',
   'Describes structured caps, sampling, flat embroidery and exports from Tongi. Confirm fit for the performance fabric.', '2026-12-10'),
  ('Huayi Hats Vietnam', 'Vietnam', 'golf cap hats headwear sewn performance OEM', 'https://www.huayihats.vn/faq/',
   'Describes sewn headwear and OEM development. Confirm golf-cap embroidery and current factory certification.', '2026-12-10'),
  ('Athletic Edge Fashion Technology', 'Bangladesh', 'golf cap hats headwear OEM sewing logo embroidery', 'https://www.athleticedgefashion.com/pages/bangladesh-factory',
   'Describes Bangladesh cap manufacturing, sewing and embroidery. Confirm the named production site for this order.', '2026-12-10')
on conflict (source_url) do nothing;
