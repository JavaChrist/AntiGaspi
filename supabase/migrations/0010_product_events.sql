-- ============================================================
-- AntiGaspi — 0010 : consommation partielle (12 œufs → 3 + 9)
-- ============================================================
-- Contexte : un produit comme "12 œufs" ne se consomme pas
-- d'un seul coup. On a besoin :
--   1. d'une trace historique de chaque consommation/disposition
--      (pour les stats anti-gaspi mensuelles précises)
--   2. d'une quantity restante mise à jour automatiquement
--   3. de connaître la quantity initiale pour calculer la part
--      du poids/prix à attribuer à chaque event
--
-- Solution :
--   - Nouvelle colonne `initial_quantity` sur products (= quantity à la création)
--   - Nouvelle table `product_events` (consumed | disposed) avec
--     quantity_delta + part proportionnelle weight_g / price_eur
--   - RPC `record_product_event(product_id, type, qty)` qui :
--     · INSERT product_events
--     · UPDATE products.quantity (-= delta)
--     · Si quantity arrive à 0 → status = type, removed_at = now()
--   - Tout en transaction côté DB pour éviter les états bâtards.
--
-- Idempotent.
-- ============================================================

-- ---------- 1. Quantity initiale ----------

alter table public.products
  add column if not exists initial_quantity numeric(10, 2);

-- Backfill : produits existants → initial_quantity = quantity actuelle
update public.products
set initial_quantity = greatest(quantity, 1)
where initial_quantity is null;

alter table public.products
  alter column initial_quantity set default 1;

comment on column public.products.initial_quantity is
  'Quantité à la création du produit (sert au calcul des parts kg/€ lors d''une consommation partielle).';

-- ---------- 2. Table product_events ----------

create table if not exists public.product_events (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('consumed', 'disposed')),
  quantity_delta numeric(10, 2) not null check (quantity_delta > 0),
  weight_g numeric(10, 2),
  price_eur numeric(10, 2),
  -- Snapshot pour les stats : si le produit est supprimé après coup,
  -- on conserve son nom et sa catégorie pour l'historique
  product_name text,
  product_category text,
  created_at timestamptz not null default now()
);

create index if not exists product_events_household_idx
  on public.product_events(household_id);
create index if not exists product_events_product_idx
  on public.product_events(product_id);
create index if not exists product_events_created_idx
  on public.product_events(created_at desc);

alter table public.product_events enable row level security;

drop policy if exists "product_events_select_member" on public.product_events;
create policy "product_events_select_member"
  on public.product_events for select
  using (public.is_household_member(household_id));

drop policy if exists "product_events_insert_member" on public.product_events;
create policy "product_events_insert_member"
  on public.product_events for insert
  with check (
    public.is_household_member(household_id)
    and auth.uid() = user_id
  );

-- ---------- 3. RPC atomique ----------

create or replace function public.record_product_event(
  p_product_id uuid,
  p_event_type text,
  p_quantity numeric default null
)
returns public.products
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_product public.products%rowtype;
  v_delta numeric;
  v_initial numeric;
  v_weight numeric;
  v_price numeric;
  v_new_quantity numeric;
begin
  if p_event_type not in ('consumed', 'disposed') then
    raise exception 'Invalid event_type: %', p_event_type
      using errcode = 'P0001';
  end if;

  -- Récupère le produit + verrou de ligne pour éviter les races
  select * into v_product
  from public.products
  where id = p_product_id
    and public.is_household_member(household_id)
  for update;

  if v_product.id is null then
    raise exception 'Product not found or not accessible'
      using errcode = 'P0002';
  end if;

  if v_product.status <> 'active' then
    raise exception 'Product is no longer active (status: %)', v_product.status
      using errcode = 'P0001';
  end if;

  -- Quantity à consommer/jeter (par défaut : tout ce qui reste)
  v_delta := coalesce(p_quantity, v_product.quantity);

  if v_delta <= 0 then
    raise exception 'Quantity must be positive'
      using errcode = 'P0001';
  end if;

  -- On clamp à la quantity restante (sécurité côté DB)
  if v_delta > v_product.quantity then
    v_delta := v_product.quantity;
  end if;

  -- Part proportionnelle du poids et du prix
  v_initial := nullif(coalesce(v_product.initial_quantity, v_product.quantity), 0);
  v_weight := case
    when v_initial is null or v_product.weight_g is null then null
    else round((v_product.weight_g * v_delta / v_initial)::numeric, 2)
  end;
  v_price := case
    when v_initial is null or v_product.price_eur is null then null
    else round((v_product.price_eur * v_delta / v_initial)::numeric, 2)
  end;

  -- Insère l'event historique
  insert into public.product_events (
    product_id, household_id, user_id, event_type,
    quantity_delta, weight_g, price_eur,
    product_name, product_category
  ) values (
    v_product.id, v_product.household_id, auth.uid(), p_event_type,
    v_delta, v_weight, v_price,
    v_product.name, v_product.category
  );

  -- Décrémente la quantity restante
  v_new_quantity := v_product.quantity - v_delta;

  if v_new_quantity <= 0 then
    update public.products
    set quantity = 0,
        status = p_event_type,
        removed_at = now()
    where id = v_product.id
    returning * into v_product;
  else
    update public.products
    set quantity = v_new_quantity
    where id = v_product.id
    returning * into v_product;
  end if;

  return v_product;
end;
$$;

comment on function public.record_product_event is
  'Enregistre une consommation/disposition partielle ou totale d''un produit. Atomique (insert event + decrement products).';

-- Permet aux utilisateurs authentifiés d'appeler la RPC
grant execute on function public.record_product_event(uuid, text, numeric)
  to authenticated;

-- ---------- 4. Backfill des produits déjà consommés/jetés ----------
-- Avant la migration 0010, les stats étaient calculées directement sur
-- products.weight_g / products.price_eur. Pour ne pas perdre l'historique
-- existant, on insère une ligne product_events par produit déjà sorti
-- du frigo. Idempotent : on ignore si une ligne existe déjà.

insert into public.product_events (
  product_id, household_id, user_id, event_type,
  quantity_delta, weight_g, price_eur,
  product_name, product_category, created_at
)
select
  p.id,
  p.household_id,
  p.user_id,
  p.status,
  greatest(coalesce(p.initial_quantity, p.quantity, 1), 1),
  p.weight_g,
  p.price_eur,
  p.name,
  p.category,
  p.removed_at
from public.products p
where p.status in ('consumed', 'disposed')
  and p.removed_at is not null
  and not exists (
    select 1 from public.product_events e where e.product_id = p.id
  );
