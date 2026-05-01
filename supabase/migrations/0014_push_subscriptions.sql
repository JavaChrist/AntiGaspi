-- ============================================================
-- Migration 0014 — Notifications push Web (PWA)
-- ============================================================
-- Stocke les abonnements push de chaque utilisateur (1 ligne par
-- combinaison user_id + endpoint, donc un user qui installe la PWA
-- sur son téléphone ET son ordinateur a 2 lignes).
--
-- L'envoi des push se fait via l'Edge Function `send-push` qui
-- utilise web-push pour Deno + les clés VAPID stockées dans les
-- secrets de l'Edge Function (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
-- VAPID_SUBJECT).
--
-- Idempotent : create table if not exists + DO blocks pour les
-- policies, sécurisé pour les replays.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Table push_subscriptions
-- ------------------------------------------------------------

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text,
  -- timestamp du dernier envoi avec succès (NULL si jamais utilisé)
  last_used_at timestamptz,
  -- compteur d'erreurs successives (auto-purge si > 5)
  failure_count int not null default 0,
  created_at timestamptz not null default now(),
  -- 1 user = 1 ligne par device (par endpoint unique)
  unique (user_id, endpoint)
);

comment on table public.push_subscriptions is
  'Abonnements Web Push par device (PWA). Un utilisateur peut avoir plusieurs abonnements (mobile + desktop).';
comment on column public.push_subscriptions.endpoint is
  'URL d''endpoint push fournie par le navigateur (Mozilla / FCM / Apple).';
comment on column public.push_subscriptions.p256dh is
  'Clé publique ECDH du client (Base64 URL-safe).';
comment on column public.push_subscriptions.auth is
  'Secret d''authentification client (Base64 URL-safe).';
comment on column public.push_subscriptions.failure_count is
  'Compteur d''échecs successifs ; au-delà de 5 erreurs (410 Gone), la ligne est purgée.';

create index if not exists push_subscriptions_user_id_idx
  on public.push_subscriptions(user_id);


-- ------------------------------------------------------------
-- 2. RLS
-- ------------------------------------------------------------

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions_select_own" on public.push_subscriptions;
create policy "push_subscriptions_select_own"
  on public.push_subscriptions for select
  using (auth.uid() = user_id);

drop policy if exists "push_subscriptions_insert_own" on public.push_subscriptions;
create policy "push_subscriptions_insert_own"
  on public.push_subscriptions for insert
  with check (auth.uid() = user_id);

drop policy if exists "push_subscriptions_delete_own" on public.push_subscriptions;
create policy "push_subscriptions_delete_own"
  on public.push_subscriptions for delete
  using (auth.uid() = user_id);

-- Pas de policy UPDATE côté client : seul l'Edge Function `send-push`
-- (via service_role) met à jour `last_used_at` / `failure_count`.


-- ------------------------------------------------------------
-- 3. Préférence push dans user_settings
-- ------------------------------------------------------------
-- Opt-in désactivé par défaut. L'utilisateur active dans Settings.

alter table public.user_settings
  add column if not exists push_enabled boolean not null default false;

comment on column public.user_settings.push_enabled is
  'L''utilisateur a-t-il activé les notifications push Web ? (opt-in explicite)';
