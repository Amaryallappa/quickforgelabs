-- ============================================================
-- QuickForgeLabs — Supabase Schema
-- Run this in your Supabase SQL editor
-- ============================================================

-- Case Studies
create table if not exists case_studies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  service_type text not null check (service_type in ('hardware','software','industry','webapps')),
  result_stat text,
  client_type text,
  urls jsonb default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Case Study Images
create table if not exists case_study_images (
  id uuid primary key default gen_random_uuid(),
  case_study_id uuid references case_studies(id) on delete cascade,
  image_url text not null,
  display_order int default 0,
  created_at timestamptz default now()
);

-- Community Posts
create table if not exists community_posts (
  id uuid primary key default gen_random_uuid(),
  author_name text not null,
  author_type text not null check (author_type in ('new_client','existing_client','anonymous')),
  title text not null,
  content text not null,
  tags text[] default '{}',
  created_at timestamptz default now()
);

-- Post Images
create table if not exists post_images (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references community_posts(id) on delete cascade,
  image_url text not null,
  created_at timestamptz default now()
);

-- Post Comments
create table if not exists post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references community_posts(id) on delete cascade,
  author_name text not null,
  is_team boolean default false,
  content text not null,
  created_at timestamptz default now()
);

-- Quote Requests
create table if not exists quote_requests (
  id uuid primary key default gen_random_uuid(),
  service_type text not null,
  needs text[] default '{}',
  timeline text not null,
  budget text not null,
  name text not null,
  email text not null,
  phone text check (phone is null or phone ~ '^\d{10}$'),
  extra_details text,
  created_at timestamptz default now()
);

-- ============================================================
-- RLS Policies
-- ============================================================

alter table case_studies enable row level security;
alter table case_study_images enable row level security;
alter table community_posts enable row level security;
alter table post_images enable row level security;
alter table post_comments enable row level security;
alter table quote_requests enable row level security;

-- Public read for case studies
create policy "case_studies_public_read" on case_studies for select using (true);
create policy "case_study_images_public_read" on case_study_images for select using (true);

-- Community: anyone can read and insert posts/comments/images
create policy "community_posts_public_read" on community_posts for select using (true);
create policy "community_posts_public_insert" on community_posts for insert with check (true);
create policy "post_images_public_read" on post_images for select using (true);
create policy "post_images_public_insert" on post_images for insert with check (true);
create policy "post_comments_public_read" on post_comments for select using (true);
create policy "post_comments_public_insert" on post_comments for insert with check (true);

-- Quote requests: anyone can insert, and admin can read/delete (using public policies for simple password setup)
create policy "quote_requests_public_insert" on quote_requests for insert with check (true);
create policy "quote_requests_public_read" on quote_requests for select using (true);
create policy "quote_requests_public_delete" on quote_requests for delete using (true);

-- Admin write for case studies (WARNING: set to public for simple frontend password. Use Supabase Auth for production security)
create policy "case_studies_admin_write" on case_studies
  for all using (true);
create policy "case_study_images_admin_write" on case_study_images
  for all using (true);

-- ============================================================
-- Storage Buckets
-- ============================================================
-- Run these manually in Supabase Dashboard > Storage:
-- 1. Create bucket: "case-studies"   (public)
-- 2. Create bucket: "community"      (public)
-- ============================================================
