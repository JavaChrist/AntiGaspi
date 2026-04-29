-- ============================================================
-- AntiGaspi — Migration 0002 — Schéma métier
-- ============================================================
-- Tables :
--   - households         : frigos (solo et mode famille premium)
--   - household_members  : appartenance user ↔ household (owner / member)
--   - products           : produits dans le frigo (DLC, code-barres, qty)
--   - recipes            : historique des recettes générées (Mistral AI)
--   - shopping_items     : liste de courses partagée par household
--   - usage_quotas       : compteur mensuel pour le freemium
--   - subscriptions      : abonnements Mollie premium 2,99 €/mois
--
-- RLS obligatoire :
--   - tables liées à un user        → auth.uid() = user_id
--   - tables partagées par un foyer → public.is_household_member(...)
--
-- Réutilise public.set_updated_at() défini dans 0001_initial_schema.sql
--
-- ORDRE D'EXÉCUTION (important !) :
--   1. Tables households + household_members (sans policies)
--   2. Helpers SECURITY DEFINER (peuvent maintenant référencer la table)
--   3. RLS + policies + triggers sur ces deux tables
--   4. Autres tables (products, recipes, shopping_items, ...) + policies
-- ============================================================


-- ============================================================
-- 1. Tables households + household_members (CREATE TABLE only)
-- ============================================================

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Mon frigo',
  is_family boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists households_owner_id_idx on public.households(owner_id);


create table if not exists public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, user_id)
);

create index if not exists household_members_household_id_idx on public.household_members(household_id);
create index if not exists household_members_user_id_idx on public.household_members(user_id);


-- ============================================================
-- 2. Helpers RLS (SECURITY DEFINER pour éviter la récursion sur
--    household_members lorsqu'une policy l'interroge).
--    Doivent être créés APRÈS les tables car language sql résout
--    les références au moment du CREATE FUNCTION.
-- ============================================================

create or replace function public.is_household_member(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.household_members
    where household_id = hid
      and user_id = auth.uid()
  );
$$;

create or replace function public.is_household_owner(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.household_members
    where household_id = hid
      and user_id = auth.uid()
      and role = 'owner'
  );
$$;


-- ============================================================
-- 3. RLS + policies + triggers sur households / household_members
-- ============================================================

alter table public.households enable row level security;

create policy "households_select_member"
  on public.households for select
  using (public.is_household_member(id));

create policy "households_insert_self"
  on public.households for insert
  with check (auth.uid() = owner_id);

create policy "households_update_owner"
  on public.households for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "households_delete_owner"
  on public.households for delete
  using (auth.uid() = owner_id);

drop trigger if exists households_updated_at on public.households;
create trigger households_updated_at
  before update on public.households
  for each row execute procedure public.set_updated_at();


alter table public.household_members enable row level security;

-- Un user voit ses propres lignes ; un owner voit toutes celles de son household
create policy "household_members_select"
  on public.household_members for select
  using (
    user_id = auth.uid()
    or public.is_household_owner(household_id)
  );

-- Seul l'owner peut ajouter des membres ; l'auto-insertion de l'owner
-- à la création du household se fait via trigger SECURITY DEFINER (bypass RLS)
create policy "household_members_insert_owner"
  on public.household_members for insert
  with check (public.is_household_owner(household_id));

create policy "household_members_update_owner"
  on public.household_members for update
  using (public.is_household_owner(household_id))
  with check (public.is_household_owner(household_id));

-- L'owner peut retirer n'importe qui ; un membre peut quitter le household
create policy "household_members_delete"
  on public.household_members for delete
  using (
    public.is_household_owner(household_id)
    or user_id = auth.uid()
  );

drop trigger if exists household_members_updated_at on public.household_members;
create trigger household_members_updated_at
  before update on public.household_members
  for each row execute procedure public.set_updated_at();


-- ------------------------------------------------------------
-- Trigger : à la création d'un household, ajouter l'owner
-- comme membre (role = 'owner') automatiquement
-- ------------------------------------------------------------

create or replace function public.handle_new_household()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.household_members (household_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (household_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_household_created on public.households;
create trigger on_household_created
  after insert on public.households
  for each row execute procedure public.handle_new_household();


-- ------------------------------------------------------------
-- Trigger : à l'inscription d'un user, créer un frigo solo
-- par défaut (le trigger on_household_created se chargera
-- d'ajouter le membership 'owner')
-- ------------------------------------------------------------

create or replace function public.handle_new_user_household()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.households (owner_id, name)
  values (new.id, 'Mon frigo');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_household on auth.users;
create trigger on_auth_user_created_household
  after insert on auth.users
  for each row execute procedure public.handle_new_user_household();


-- ============================================================
-- 4. products
-- ============================================================

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  barcode text,
  brand text,
  category text,
  quantity numeric not null default 1 check (quantity >= 0),
  unit text not null default 'piece',
  expiry_date date,
  opened_date date,
  image_url text,
  nutriscore text check (nutriscore is null or nutriscore in ('A','B','C','D','E')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_household_id_idx on public.products(household_id);
create index if not exists products_expiry_date_idx on public.products(expiry_date);
create index if not exists products_barcode_idx on public.products(barcode);

alter table public.products enable row level security;

create policy "products_select_member"
  on public.products for select
  using (public.is_household_member(household_id));

create policy "products_insert_member"
  on public.products for insert
  with check (
    public.is_household_member(household_id)
    and auth.uid() = user_id
  );

create policy "products_update_member"
  on public.products for update
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "products_delete_member"
  on public.products for delete
  using (public.is_household_member(household_id));

drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at
  before update on public.products
  for each row execute procedure public.set_updated_at();


-- ============================================================
-- 5. recipes
-- ============================================================

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  household_id uuid references public.households(id) on delete set null,
  title text not null,
  ingredients_used jsonb not null default '[]'::jsonb,
  content_md text not null,
  prep_time_min int check (prep_time_min is null or prep_time_min >= 0),
  servings int check (servings is null or servings > 0),
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists recipes_user_id_idx on public.recipes(user_id);
create index if not exists recipes_household_id_idx on public.recipes(household_id);
create index if not exists recipes_favorites_idx on public.recipes(user_id) where is_favorite = true;

alter table public.recipes enable row level security;

-- Une recette est visible par son auteur, et par les membres du household
-- si elle est rattachée à un household
create policy "recipes_select_own_or_household"
  on public.recipes for select
  using (
    auth.uid() = user_id
    or (household_id is not null and public.is_household_member(household_id))
  );

create policy "recipes_insert_own"
  on public.recipes for insert
  with check (
    auth.uid() = user_id
    and (household_id is null or public.is_household_member(household_id))
  );

create policy "recipes_update_own"
  on public.recipes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "recipes_delete_own"
  on public.recipes for delete
  using (auth.uid() = user_id);

drop trigger if exists recipes_updated_at on public.recipes;
create trigger recipes_updated_at
  before update on public.recipes
  for each row execute procedure public.set_updated_at();


-- ============================================================
-- 6. shopping_items
-- ============================================================

create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  quantity numeric not null default 1 check (quantity >= 0),
  unit text not null default 'piece',
  category text,
  checked boolean not null default false,
  checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shopping_items_household_id_idx on public.shopping_items(household_id);
create index if not exists shopping_items_checked_idx on public.shopping_items(household_id, checked);

alter table public.shopping_items enable row level security;

create policy "shopping_items_select_member"
  on public.shopping_items for select
  using (public.is_household_member(household_id));

create policy "shopping_items_insert_member"
  on public.shopping_items for insert
  with check (
    public.is_household_member(household_id)
    and auth.uid() = user_id
  );

create policy "shopping_items_update_member"
  on public.shopping_items for update
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "shopping_items_delete_member"
  on public.shopping_items for delete
  using (public.is_household_member(household_id));

drop trigger if exists shopping_items_updated_at on public.shopping_items;
create trigger shopping_items_updated_at
  before update on public.shopping_items
  for each row execute procedure public.set_updated_at();


-- ============================================================
-- 7. usage_quotas (freemium : 5 recettes/mois, 30 produits)
-- ============================================================
-- Une ligne par user et par mois. Le code applicatif fait un upsert
-- sur (user_id, period_month) puis incrémente recipes_generated.
-- products_count est lui-même un compteur d'aide (cumulatif sur le mois).
-- ============================================================

create table if not exists public.usage_quotas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_month date not null default date_trunc('month', now())::date,
  recipes_generated int not null default 0 check (recipes_generated >= 0),
  products_count int not null default 0 check (products_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, period_month)
);

create index if not exists usage_quotas_user_period_idx on public.usage_quotas(user_id, period_month);

alter table public.usage_quotas enable row level security;

create policy "usage_quotas_select_own"
  on public.usage_quotas for select
  using (auth.uid() = user_id);

create policy "usage_quotas_insert_own"
  on public.usage_quotas for insert
  with check (auth.uid() = user_id);

create policy "usage_quotas_update_own"
  on public.usage_quotas for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists usage_quotas_updated_at on public.usage_quotas;
create trigger usage_quotas_updated_at
  before update on public.usage_quotas
  for each row execute procedure public.set_updated_at();


-- ============================================================
-- 8. subscriptions (Mollie)
-- ============================================================
-- Les écritures se font UNIQUEMENT via Edge Function avec la clé
-- service_role (webhook Mollie vérifié). Le client a un accès en
-- LECTURE SEULE pour afficher le statut de son abonnement.
-- ============================================================

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mollie_id text unique,
  mollie_customer_id text,
  plan text not null default 'premium' check (plan in ('free', 'premium')),
  status text not null default 'pending'
    check (status in ('pending', 'active', 'canceled', 'expired', 'failed', 'suspended')),
  amount_eur numeric(10, 2) check (amount_eur is null or amount_eur >= 0),
  currency text not null default 'EUR',
  valid_until timestamptz,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Un seul abonnement actif par user
create unique index if not exists subscriptions_user_active_uniq
  on public.subscriptions(user_id)
  where status = 'active';

create index if not exists subscriptions_user_id_idx on public.subscriptions(user_id);
create index if not exists subscriptions_status_idx on public.subscriptions(status);

alter table public.subscriptions enable row level security;

-- Lecture seule côté client. Pas de policy INSERT/UPDATE/DELETE :
-- seul service_role (Edge Function mollie-webhook) peut écrire.
create policy "subscriptions_select_own"
  on public.subscriptions for select
  using (auth.uid() = user_id);

drop trigger if exists subscriptions_updated_at on public.subscriptions;
create trigger subscriptions_updated_at
  before update on public.subscriptions
  for each row execute procedure public.set_updated_at();


-- ============================================================
-- Permissions sur les helpers (exécution autorisée pour authenticated)
-- ============================================================

grant execute on function public.is_household_member(uuid) to authenticated;
grant execute on function public.is_household_owner(uuid) to authenticated;
