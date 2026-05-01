-- ============================================================
-- Migration 0012 — Plan de menus de la semaine
-- ============================================================
-- Stocke un plan de repas hebdomadaire (7 dîners) par household.
--
-- Conception :
--   - 1 ligne = 1 semaine complète (week_start = lundi ISO).
--   - Les repas sont stockés en jsonb (jamais plus de 7 par plan,
--     toujours édités ensemble lors d'une régénération).
--   - Quota Free : 1 plan par mois (`usage_quotas.menus_generated`),
--     illimité pour les Premium.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Table `meal_plans`
-- ------------------------------------------------------------

create table if not exists public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  meals jsonb not null default '[]'::jsonb,
  preferences jsonb not null default '{}'::jsonb,
  generated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, week_start)
);

comment on table public.meal_plans is
  'Plan de repas hebdomadaire (7 dîners) par household. 1 ligne = 1 semaine.';
comment on column public.meal_plans.week_start is
  'Date du lundi de la semaine concernée (ISO 8601, lundi = jour 1).';
comment on column public.meal_plans.meals is
  'Array JSON de 7 objets : { day: 1..7, day_label, title, description, ingredients_used: [], ingredients_missing: [], prep_time_min, tips, recipe_id? }';
comment on column public.meal_plans.preferences is
  'Préférences utilisées pour la génération : { vegetarian, servings, focus_urgent }';

create index if not exists meal_plans_household_week_idx
  on public.meal_plans(household_id, week_start desc);

create index if not exists meal_plans_user_idx
  on public.meal_plans(user_id);


-- ------------------------------------------------------------
-- 2. RLS — accès via household_members (idem products)
-- ------------------------------------------------------------

alter table public.meal_plans enable row level security;

drop policy if exists "meal_plans_select_household" on public.meal_plans;
create policy "meal_plans_select_household"
  on public.meal_plans for select
  using (
    exists (
      select 1 from public.household_members hm
      where hm.household_id = meal_plans.household_id
        and hm.user_id = auth.uid()
    )
  );

drop policy if exists "meal_plans_insert_household" on public.meal_plans;
create policy "meal_plans_insert_household"
  on public.meal_plans for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.household_members hm
      where hm.household_id = meal_plans.household_id
        and hm.user_id = auth.uid()
    )
  );

drop policy if exists "meal_plans_update_household" on public.meal_plans;
create policy "meal_plans_update_household"
  on public.meal_plans for update
  using (
    exists (
      select 1 from public.household_members hm
      where hm.household_id = meal_plans.household_id
        and hm.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.household_members hm
      where hm.household_id = meal_plans.household_id
        and hm.user_id = auth.uid()
    )
  );

drop policy if exists "meal_plans_delete_household" on public.meal_plans;
create policy "meal_plans_delete_household"
  on public.meal_plans for delete
  using (
    exists (
      select 1 from public.household_members hm
      where hm.household_id = meal_plans.household_id
        and hm.user_id = auth.uid()
    )
  );


-- ------------------------------------------------------------
-- 3. Trigger updated_at
-- ------------------------------------------------------------

drop trigger if exists meal_plans_updated_at on public.meal_plans;
create trigger meal_plans_updated_at
  before update on public.meal_plans
  for each row execute procedure public.set_updated_at();


-- ------------------------------------------------------------
-- 4. Realtime — autorise les notifications de changement
-- ------------------------------------------------------------
-- Permet la synchro automatique entre membres d'une même household.

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.meal_plans;
    exception
      when duplicate_object then null;
    end;
  end if;
end$$;


-- ------------------------------------------------------------
-- 5. Quota mensuel : colonne `menus_generated` sur usage_quotas
-- ------------------------------------------------------------

alter table public.usage_quotas
  add column if not exists menus_generated int not null default 0
    check (menus_generated >= 0);

comment on column public.usage_quotas.menus_generated is
  'Nombre de plans de menus de la semaine générés via Mistral pendant la période. Quota Free : 1 / mois.';


-- ------------------------------------------------------------
-- 6. Vue helper actualisée
-- ------------------------------------------------------------
-- On DROP avant de recréer car PostgreSQL refuse via CREATE OR REPLACE
-- d'insérer une nouvelle colonne au milieu (`menus_generated` arrive
-- avant `products_count` qui existait déjà dans la vue 0011).

drop view if exists public.usage_quota_current;

create view public.usage_quota_current as
select
  user_id,
  period_month,
  recipes_generated,
  receipts_scanned,
  menus_generated,
  products_count
from public.usage_quotas
where period_month = date_trunc('month', now())::date;

comment on view public.usage_quota_current is
  'Vue raccourci pour lire les quotas du mois en cours pour l''utilisateur courant (filtrée automatiquement par RLS).';
