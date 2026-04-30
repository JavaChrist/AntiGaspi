-- ============================================================
-- AntiGaspi — 0008 : cycle de vie des produits ("gaspi évité")
-- ============================================================
-- But : permettre à l'utilisateur de marquer un produit comme
-- "consommé" (positif) ou "jeté" (négatif) au lieu d'une simple
-- suppression silencieuse, et alimenter les statistiques
-- "anti-gaspi" (kg sauvés, € économisés, taux d'efficacité).
--
-- Approche soft-delete :
--  - status         : 'active' | 'consumed' | 'disposed'
--  - removed_at     : timestamp de la sortie du frigo
--  - weight_g       : poids estimé (250 g par défaut)
--  - price_eur      : prix estimé (2,50 € par défaut)
--
-- Le trigger freemium (0007) est mis à jour pour ne compter
-- que les produits réellement actifs dans la limite des 30.
--
-- Idempotent : `add column if not exists` + `create or replace`.
-- ============================================================

-- ---------- 1. Colonnes cycle de vie ----------

alter table public.products
  add column if not exists status text not null default 'active'
    check (status in ('active', 'consumed', 'disposed'));

alter table public.products
  add column if not exists removed_at timestamptz;

alter table public.products
  add column if not exists weight_g numeric(10, 2)
    check (weight_g is null or weight_g > 0);

alter table public.products
  add column if not exists price_eur numeric(10, 2)
    check (price_eur is null or price_eur >= 0);

create index if not exists products_status_idx on public.products(status);

create index if not exists products_removed_at_idx
  on public.products(removed_at)
  where removed_at is not null;

comment on column public.products.status is
  'Cycle de vie : active (dans le frigo), consumed (mangé), disposed (jeté).';
comment on column public.products.removed_at is
  'Timestamp de sortie du frigo (consommé ou jeté).';
comment on column public.products.weight_g is
  'Poids estimé en grammes (pour les stats kg sauvés / kg gaspillés).';
comment on column public.products.price_eur is
  'Prix estimé en euros (pour les stats € économisés / € perdus).';

-- ---------- 2. Trigger freemium → ne compte que les actifs ----------

create or replace function public.enforce_free_products_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  free_limit constant int := 30;
  owner_uid uuid;
  current_count int;
begin
  -- Toujours laisser passer si on insère directement un produit non actif
  -- (cas marginal : import / restauration). On ne compte que l'usage réel.
  if new.status is distinct from 'active' then
    return new;
  end if;

  select owner_id into owner_uid
  from public.households
  where id = new.household_id;

  if owner_uid is null then
    raise exception 'HOUSEHOLD_NOT_FOUND'
      using errcode = 'P0002';
  end if;

  if public.is_premium(owner_uid) then
    return new;
  end if;

  -- On ne compte que les produits réellement présents dans le frigo
  select count(*) into current_count
  from public.products
  where household_id = new.household_id
    and status = 'active';

  if current_count >= free_limit then
    raise exception 'FREE_PRODUCTS_LIMIT_REACHED'
      using
        errcode = 'P0001',
        hint = format(
          'Le frigo contient déjà %s produits sur les %s autorisés en plan gratuit. Passe en Premium pour des produits illimités.',
          current_count,
          free_limit
        );
  end if;

  return new;
end;
$$;

-- Le trigger lui-même n'a pas changé, on s'assure juste qu'il existe
drop trigger if exists products_enforce_free_limit on public.products;
create trigger products_enforce_free_limit
  before insert on public.products
  for each row execute procedure public.enforce_free_products_limit();

-- ---------- 3. Vue d'agrégation pour les stats anti-gaspi ----------

create or replace view public.fridge_savings as
select
  p.household_id,
  date_trunc('month', p.removed_at)::date as period_month,
  count(*) filter (where p.status = 'consumed') as consumed_count,
  count(*) filter (where p.status = 'disposed') as disposed_count,
  coalesce(sum(p.weight_g) filter (where p.status = 'consumed'), 0) / 1000.0 as kg_saved,
  coalesce(sum(p.weight_g) filter (where p.status = 'disposed'), 0) / 1000.0 as kg_wasted,
  coalesce(sum(p.price_eur) filter (where p.status = 'consumed'), 0) as eur_saved,
  coalesce(sum(p.price_eur) filter (where p.status = 'disposed'), 0) as eur_wasted
from public.products p
where p.status in ('consumed', 'disposed')
  and p.removed_at is not null
group by p.household_id, date_trunc('month', p.removed_at);

comment on view public.fridge_savings is
  'Agrégation mensuelle des produits consommés vs jetés par household (kg / €).';
