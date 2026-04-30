-- ============================================================
-- AntiGaspi — 0007 : application stricte des limites freemium
-- ============================================================
-- But : empêcher au niveau base de données qu'un utilisateur
-- Free dépasse les limites annoncées sur la page Premium :
--   - 30 produits max dans son frigo
--
-- Approche : trigger BEFORE INSERT sur public.products qui :
--   1. Récupère le owner du household visé
--   2. Vérifie son statut Premium via public.is_premium()
--   3. Si non Premium et count(products) >= FREE_PRODUCTS_LIMIT
--      → raise exception (intercepté côté client)
--
-- Avantage par rapport à un check côté client :
-- impossible à contourner via appel API direct.
--
-- Idempotent : drop + create or replace.
-- ============================================================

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
  -- 1) Récupère l'owner du household ciblé
  select owner_id into owner_uid
  from public.households
  where id = new.household_id;

  if owner_uid is null then
    raise exception 'HOUSEHOLD_NOT_FOUND'
      using errcode = 'P0002';
  end if;

  -- 2) Premium → on laisse passer
  if public.is_premium(owner_uid) then
    return new;
  end if;

  -- 3) Free → compte les produits déjà présents dans le household
  select count(*) into current_count
  from public.products
  where household_id = new.household_id;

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

drop trigger if exists products_enforce_free_limit on public.products;
create trigger products_enforce_free_limit
  before insert on public.products
  for each row execute procedure public.enforce_free_products_limit();

comment on function public.enforce_free_products_limit is
  'Bloque l''ajout d''un produit si le owner du household est en plan Free et a déjà 30 produits.';
