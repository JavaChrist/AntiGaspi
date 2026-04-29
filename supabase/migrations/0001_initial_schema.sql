-- ============================================================
-- JavaChrist Starter — Migration initiale
-- ============================================================
-- Crée les tables de base communes à tous les projets JavaChrist :
-- - user_settings : préférences utilisateur (theme, onboarding, etc.)
-- - audit_log : traçabilité des actions sensibles (RGPD)
-- ============================================================

-- ------------------------------------------------------------
-- user_settings
-- ------------------------------------------------------------
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text default 'dark' check (theme in ('dark', 'light')),
  language text default 'fr',
  onboarding_completed boolean default false,
  marketing_consent boolean default false,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

alter table public.user_settings enable row level security;

create policy "user_settings_select_own"
  on public.user_settings for select
  using (auth.uid() = user_id);

create policy "user_settings_insert_own"
  on public.user_settings for insert
  with check (auth.uid() = user_id);

create policy "user_settings_update_own"
  on public.user_settings for update
  using (auth.uid() = user_id);

-- Trigger : crée automatiquement une ligne user_settings à l'inscription
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.user_settings (user_id) values (new.id);
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ------------------------------------------------------------
-- audit_log (traçabilité RGPD)
-- ------------------------------------------------------------
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  action text not null,
  metadata jsonb,
  created_at timestamptz default now() not null
);

alter table public.audit_log enable row level security;

create policy "audit_log_select_own"
  on public.audit_log for select
  using (auth.uid() = user_id);

-- ------------------------------------------------------------
-- Fonction utilitaire : updated_at automatique
-- ------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists user_settings_updated_at on public.user_settings;
create trigger user_settings_updated_at
  before update on public.user_settings
  for each row execute procedure public.set_updated_at();

-- ============================================================
-- À AJOUTER PAR PROJET :
-- ============================================================
-- create table public.<table_metier> (...);
-- alter table public.<table_metier> enable row level security;
-- create policy "<table>_select_own" on public.<table>
--   for select using (auth.uid() = user_id);
-- ...etc.
