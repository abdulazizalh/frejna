-- FREJNA — database setup
-- Run this once in your Supabase project's SQL Editor (SQL Editor -> New query -> paste -> Run).
-- Safe to re-run: existing tables/policies are dropped and recreated.

create extension if not exists "pgcrypto";

-- ==========================================================================
-- Tables
-- ==========================================================================

drop table if exists public.pricing_items cascade;
create table public.pricing_items (
  id uuid primary key default gen_random_uuid(),
  page text not null,                -- 'branding' | 'design' | 'ai-videos' | 'prototypes' | 'web-development'
  section text not null default 'main', -- groups items within a page: 'main' | 'packages' | 'games' | 'addons'
  title_ar text not null,
  title_en text not null,
  description_ar text,
  description_en text,
  price_display_ar text not null,    -- e.g. '50 د.ك', 'يبدأ من 599 د.ك', '25%+'
  price_display_en text not null,    -- e.g. '50 KD', 'From 599 KD', '+25%'
  is_popular boolean not null default false,
  features jsonb,                    -- [{"ar": "...", "en": "..."}, ...] or null
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

drop table if exists public.portfolio_projects cascade;
create table public.portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,
  name_en text not null,
  client_name text,
  category text not null,            -- 'branding' | 'design' | 'ai-videos' | 'websites' | 'prototypes'
  cover_image_url text not null,
  description_ar text,
  description_en text,
  project_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

drop table if exists public.client_logos cascade;
create table public.client_logos (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text not null,
  website_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ==========================================================================
-- Row Level Security — anyone can read, only a logged-in admin can write
-- ==========================================================================

alter table public.pricing_items enable row level security;
alter table public.portfolio_projects enable row level security;
alter table public.client_logos enable row level security;

create policy "Public read pricing" on public.pricing_items for select using (true);
create policy "Public read portfolio" on public.portfolio_projects for select using (true);
create policy "Public read logos" on public.client_logos for select using (true);

create policy "Admin write pricing" on public.pricing_items for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "Admin write portfolio" on public.portfolio_projects for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "Admin write logos" on public.client_logos for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- ==========================================================================
-- Storage buckets for portfolio covers and client logos
-- ==========================================================================

insert into storage.buckets (id, name, public)
  values ('portfolio', 'portfolio', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public)
  values ('logos', 'logos', true) on conflict (id) do nothing;

drop policy if exists "Public read portfolio bucket" on storage.objects;
drop policy if exists "Public read logos bucket" on storage.objects;
drop policy if exists "Admin write portfolio bucket" on storage.objects;
drop policy if exists "Admin write logos bucket" on storage.objects;
drop policy if exists "Admin delete portfolio bucket" on storage.objects;
drop policy if exists "Admin delete logos bucket" on storage.objects;

create policy "Public read portfolio bucket" on storage.objects for select
  using (bucket_id = 'portfolio');
create policy "Public read logos bucket" on storage.objects for select
  using (bucket_id = 'logos');
create policy "Admin write portfolio bucket" on storage.objects for insert
  with check (bucket_id = 'portfolio' and auth.role() = 'authenticated');
create policy "Admin write logos bucket" on storage.objects for insert
  with check (bucket_id = 'logos' and auth.role() = 'authenticated');
create policy "Admin delete portfolio bucket" on storage.objects for delete
  using (bucket_id = 'portfolio' and auth.role() = 'authenticated');
create policy "Admin delete logos bucket" on storage.objects for delete
  using (bucket_id = 'logos' and auth.role() = 'authenticated');

-- ==========================================================================
-- Seed data — the pricing already live on the site today, so switching the
-- pages over to load from this database doesn't lose or change anything.
-- ==========================================================================

insert into public.pricing_items
  (page, section, title_ar, title_en, description_ar, description_en, price_display_ar, price_display_en, is_popular, features, sort_order) values

-- Branding
('branding', 'main', 'تصميم الشعار', 'Logo Design', 'شعار احترافي يعكس هوية مشروعك', 'A professional logo that reflects your brand''s identity', '50 د.ك', '50 KD', false,
  '[{"ar":"2-3 مفاهيم أولية للشعار","en":"2-3 initial logo concepts"},{"ar":"جولة واحدة من التعديلات","en":"One round of revisions"},{"ar":"ملفات نهائية بصيغ متعددة (AI, SVG, PNG, JPG)","en":"Final files in multiple formats (AI, SVG, PNG, JPG)"},{"ar":"نسخ بالألوان والأبيض والأسود","en":"Full-color and black & white versions"}]', 1),
('branding', 'main', 'الهوية البصرية الكاملة', 'Complete Brand Identity', 'هوية متكاملة جاهزة لكل منصاتك', 'A complete identity system ready for every platform', '250 د.ك', '250 KD', true,
  '[{"ar":"كل ما يشمله تصميم الشعار","en":"Everything in Logo Design"},{"ar":"لوحة الألوان ونظام الخطوط","en":"Color palette & typography system"},{"ar":"تصميم بطاقة العمل والورق الرسمي","en":"Business card & letterhead design"},{"ar":"دليل الهوية البصرية","en":"Brand guideline document"},{"ar":"هوية حسابات التواصل الاجتماعي","en":"Social media profile kit"}]', 2),

-- Design — single services
('design', 'main', 'تصميم منشور سوشيال ميديا', 'Social Media Post Design', 'منشور جاهز للنشر بألوان وخطوط علامتك التجارية', 'One feed-ready post, on-brand colors and typography, source file included', '10 د.ك', '10 KD', false, null, 1),
('design', 'main', 'تصميم ستوري', 'Story Design', 'تصميم ستوري بمقاس 1080×1920 بأسلوب يعكس هويتك', 'A 1080×1920 story design matching your brand style', '6 د.ك', '6 KD', false, null, 2),
('design', 'main', 'مونتاج ريلز', 'Reel Editing', 'مونتاج اللقطات التي ترسلها، إضافة نصوص وموسيقى، وتجهيزه للنشر', 'Editing of footage you provide, captions and music syncing, export-ready for posting', '30 د.ك', '30 KD', false, null, 3),

-- Design — monthly packages
('design', 'packages', 'بيسك', 'Basic', 'لحسابات في بداية انطلاقتها', 'For accounts just getting started', '99 د.ك', '99 KD', false,
  '[{"ar":"8 منشورات","en":"8 Posts"},{"ar":"8 ستوريهات","en":"8 Stories"},{"ar":"ريل واحد","en":"1 Reel"}]', 1),
('design', 'packages', 'جروث', 'Growth', 'لحسابات تنشر بوتيرة منتظمة', 'For accounts posting on a steady rhythm', '139 د.ك', '139 KD', true,
  '[{"ar":"12 منشور","en":"12 Posts"},{"ar":"12 ستوري","en":"12 Stories"},{"ar":"ريلان","en":"2 Reels"}]', 2),
('design', 'packages', 'بريميوم', 'Premium', 'لحسابات تحتاج حضوراً يومياً', 'For accounts needing a daily presence', '249 د.ك', '249 KD', false,
  '[{"ar":"24 منشور","en":"24 Posts"},{"ar":"24 ستوري","en":"24 Stories"},{"ar":"4 ريلز","en":"4 Reels"}]', 3),

-- AI Videos
('ai-videos', 'main', '15 ثانية', '15 Seconds', 'مثالي للستوريهات والإعلانات القصيرة', 'Ideal for stories and short ads', '30 د.ك', '30 KD', false, null, 1),
('ai-videos', 'main', '30 ثانية', '30 Seconds', 'مناسب لمعظم إعلانات السوشيال ميديا', 'Fits most social media ad formats', '55 د.ك', '55 KD', false, null, 2),
('ai-videos', 'main', '60 ثانية', '60 Seconds', 'مساحة أكبر لسرد القصة التسويقية', 'More room to tell your brand''s story', '95 د.ك', '95 KD', false, null, 3),
('ai-videos', 'main', '120 ثانية', '120 Seconds', 'للمحتوى التعريفي والعروض الموسّعة', 'For explainer content and extended presentations', '150 د.ك', '150 KD', false, null, 4),

-- Interactive Prototypes
('prototypes', 'main', 'بيسك', 'Basic', 'مثالية لاختبار فكرة بسيطة', 'Ideal for testing a simple idea', '89 د.ك', '89 KD', false,
  '[{"ar":"حتى 5 شاشات","en":"Up to 5 screens"},{"ar":"تعديلان (2)","en":"2 revisions"}]', 1),
('prototypes', 'main', 'جروث', 'Growth', 'للأفكار التي تحتاج مسار استخدام واضح', 'For ideas that need a clear user journey', '159 د.ك', '159 KD', true,
  '[{"ar":"حتى 12 شاشة","en":"Up to 12 screens"},{"ar":"3 تعديلات","en":"3 revisions"},{"ar":"مسار استخدام (User Flow)","en":"User flow"}]', 2),
('prototypes', 'main', 'بريميوم', 'Premium', 'لأفكار جاهزة لعرضها على المستثمرين', 'For ideas ready to be pitched to investors', '269 د.ك', '269 KD', false,
  '[{"ar":"حتى 25 شاشة","en":"Up to 25 screens"},{"ar":"4 تعديلات","en":"4 revisions"},{"ar":"رابط عرض للمستثمرين","en":"Investor demo link"}]', 3),

-- Web Development — business websites
('web-development', 'main', 'صفحة هبوط', 'Landing Page', 'صفحة واحدة احترافية لعرض خدمة أو منتج أو حملة', 'A single professional page to present a service, product, or campaign', '149 د.ك', '149 KD', false, null, 1),
('web-development', 'main', 'موقع أعمال', 'Business Website', 'موقع متعدد الصفحات يعرّف بنشاطك التجاري بالكامل', 'A multi-page website presenting your full business', '299 د.ك', '299 KD', false, null, 2),
('web-development', 'main', 'موقع متقدم', 'Advanced Website', 'موقع بمزايا متقدمة ومتطلبات مخصصة حسب مشروعك', 'A website with advanced features, scoped to your specific needs', 'يبدأ من 599 د.ك', 'From 599 KD', false, null, 3),

-- Web Development — web games
('web-development', 'games', 'لعبة بسيطة', 'Simple Game', 'آلية لعب واحدة بتصميم بسيط وتفاعلي', 'A single gameplay mechanic with a simple, interactive design', 'يبدأ من 199 د.ك', 'From 199 KD', false, null, 1),
('web-development', 'games', 'لعبة متوسطة', 'Medium Game', 'مراحل متعددة ومزايا تفاعلية أوسع', 'Multiple levels and broader interactive features', 'يبدأ من 449 د.ك', 'From 449 KD', false, null, 2),
('web-development', 'games', 'لعبة متقدمة', 'Advanced Game', 'تجربة لعب متكاملة بمزايا وتعقيد أعلى', 'A fully-featured game experience with higher complexity', 'يبدأ من 899 د.ك', 'From 899 KD', false, null, 3),

-- Web Development — add-ons
('web-development', 'addons', 'عربي + إنجليزي', 'Arabic + English', null, null, '+25%', '+25%', false, null, 1),
('web-development', 'addons', 'صفحة إضافية', 'Extra Page', null, null, '25 د.ك', '25 KD', false, null, 2),
('web-development', 'addons', 'بوابة دفع (K-Net)', 'Payment Gateway (KNET)', null, null, '75 د.ك', '75 KD', false, null, 3),
('web-development', 'addons', 'صيانة شهرية', 'Monthly Maintenance', null, null, '25 د.ك', '25 KD', false, null, 4);
