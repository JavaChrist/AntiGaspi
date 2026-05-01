-- ============================================================
-- Migration 0013 — Programme de parrainage
-- ============================================================
-- Modèle "récompense au passage Premium" :
--   1. Chaque user reçoit automatiquement un code de parrainage court
--      (ex: AG-X7K2) à l'inscription.
--   2. Quand un nouveau user s'inscrit avec un code (via URL ?ref=...
--      ou champ formulaire), une ligne `referrals` est créée avec
--      status='pending' et le filleul est lié au parrain.
--   3. Quand le filleul devient Premium pour la 1ère fois (subscription
--      mollie active), un trigger offre 30 jours Premium au parrain :
--        - soit en créant une row `subscriptions` "gift" si le parrain
--          n'a aucune sub active,
--        - soit en étendant `valid_until` de sa sub active de 30 jours.
--      Le filleul ne reçoit RIEN (modèle on_payment).
--
-- Anti-fraude : un user ne peut être filleul qu'UNE SEULE FOIS
-- (contrainte UNIQUE sur referrals.referee_id) et ne peut pas se
-- parrainer lui-même.
-- ============================================================

-- ------------------------------------------------------------
-- 0. Colonne `source` sur subscriptions (pour distinguer mollie / gift)
-- ------------------------------------------------------------

alter table public.subscriptions
  add column if not exists source text not null default 'mollie'
    check (source in ('mollie', 'referral_gift'));

comment on column public.subscriptions.source is
  'Origine de l''abonnement : ''mollie'' (paiement) ou ''referral_gift'' (offert via parrainage).';


-- ------------------------------------------------------------
-- 1. Function : générer un code court lisible (AG-XXXX)
-- ------------------------------------------------------------
-- Alphabet sans 0/O/1/I/L pour éviter les confusions visuelles.
-- 28^4 = ~614k combinaisons, largement suffisant pour la base.

create or replace function public.generate_referral_code()
returns text
language plpgsql
as $$
declare
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- 31 chars
  alpha_len int := length(alphabet);
  new_code text;
  attempt int := 0;
begin
  loop
    new_code := 'AG-' ||
      substr(alphabet, 1 + floor(random() * alpha_len)::int, 1) ||
      substr(alphabet, 1 + floor(random() * alpha_len)::int, 1) ||
      substr(alphabet, 1 + floor(random() * alpha_len)::int, 1) ||
      substr(alphabet, 1 + floor(random() * alpha_len)::int, 1);

    if not exists (
      select 1 from public.referral_codes where code = new_code
    ) then
      return new_code;
    end if;

    attempt := attempt + 1;
    if attempt > 25 then
      raise exception 'Cannot generate unique referral code after 25 attempts';
    end if;
  end loop;
end;
$$;


-- ------------------------------------------------------------
-- 2. Table referral_codes (1 ligne par user)
-- ------------------------------------------------------------

create table if not exists public.referral_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  code text not null unique,
  total_signups int not null default 0,
  total_conversions int not null default 0,
  total_months_earned int not null default 0,
  created_at timestamptz not null default now()
);

comment on table public.referral_codes is
  'Code de parrainage unique par utilisateur, créé automatiquement à l''inscription.';
comment on column public.referral_codes.total_signups is
  'Nombre de filleuls inscrits (status pending ou converted).';
comment on column public.referral_codes.total_conversions is
  'Nombre de filleuls qui sont passés Premium (status converted ou rewarded).';
comment on column public.referral_codes.total_months_earned is
  'Cumul des mois Premium gagnés grâce au parrainage.';

create index if not exists referral_codes_code_idx on public.referral_codes(code);


-- ------------------------------------------------------------
-- 3. Table referrals (lien parrain ↔ filleul)
-- ------------------------------------------------------------

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  code text not null references public.referral_codes(code) on delete cascade,
  referrer_id uuid not null references auth.users(id) on delete cascade,
  referee_id uuid not null unique references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'converted', 'rewarded')),
  signed_up_at timestamptz not null default now(),
  converted_at timestamptz,
  rewarded_at timestamptz,
  -- Anti auto-parrainage
  constraint referrals_no_self_referral check (referrer_id <> referee_id)
);

comment on table public.referrals is
  'Lien entre un parrain (referrer) et un filleul (referee). Un user ne peut être filleul qu''une seule fois.';

create index if not exists referrals_referrer_idx on public.referrals(referrer_id);
create index if not exists referrals_status_idx on public.referrals(status);


-- ------------------------------------------------------------
-- 4. RLS
-- ------------------------------------------------------------

alter table public.referral_codes enable row level security;
alter table public.referrals enable row level security;

drop policy if exists "referral_codes_select_own" on public.referral_codes;
create policy "referral_codes_select_own"
  on public.referral_codes for select
  using (auth.uid() = user_id);

-- Pas de policy INSERT/UPDATE côté client : tout passe par les triggers
-- ou la RPC apply_referral_code (security definer).

drop policy if exists "referrals_select_referrer" on public.referrals;
create policy "referrals_select_referrer"
  on public.referrals for select
  using (auth.uid() = referrer_id or auth.uid() = referee_id);


-- ------------------------------------------------------------
-- 5. Trigger : génère un code à l'inscription d'un nouveau user
-- ------------------------------------------------------------

create or replace function public.create_referral_code_on_signup()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.referral_codes (user_id, code)
  values (new.id, public.generate_referral_code())
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists create_referral_code_after_user_insert on auth.users;
create trigger create_referral_code_after_user_insert
  after insert on auth.users
  for each row execute procedure public.create_referral_code_on_signup();


-- ------------------------------------------------------------
-- 6. Backfill : génère un code pour les users existants
-- ------------------------------------------------------------

insert into public.referral_codes (user_id, code)
select u.id, public.generate_referral_code()
from auth.users u
where not exists (
  select 1 from public.referral_codes rc where rc.user_id = u.id
)
on conflict (user_id) do nothing;


-- ------------------------------------------------------------
-- 7. RPC : apply_referral_code(code)
-- ------------------------------------------------------------
-- Le client appelle cette fonction depuis Signup.jsx juste après
-- l'inscription pour rattacher le filleul à son parrain.
-- Validation :
--   - Le code doit exister.
--   - Le user appelant ne doit pas être le propriétaire du code.
--   - Le user appelant ne doit pas avoir déjà été parrainé.

create or replace function public.apply_referral_code(p_code text)
returns json
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  rc record;
begin
  if uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = 'P0001';
  end if;
  if p_code is null or length(trim(p_code)) = 0 then
    raise exception 'CODE_REQUIRED' using errcode = 'P0001';
  end if;

  select * into rc
  from public.referral_codes
  where code = upper(trim(p_code))
  limit 1;

  if rc is null then
    raise exception 'CODE_NOT_FOUND' using errcode = 'P0001';
  end if;
  if rc.user_id = uid then
    raise exception 'CANNOT_USE_OWN_CODE' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.referrals where referee_id = uid) then
    raise exception 'ALREADY_REFERRED' using errcode = 'P0001';
  end if;

  insert into public.referrals (code, referrer_id, referee_id, status)
  values (rc.code, rc.user_id, uid, 'pending');

  update public.referral_codes
  set total_signups = total_signups + 1
  where user_id = rc.user_id;

  return json_build_object(
    'ok', true,
    'referrer_id', rc.user_id,
    'code', rc.code
  );
end;
$$;

grant execute on function public.apply_referral_code(text) to authenticated;


-- ------------------------------------------------------------
-- 8. Trigger reward : quand le filleul passe Premium → +30j au parrain
-- ------------------------------------------------------------
-- Se déclenche sur INSERT et UPDATE de subscriptions, dès qu'une
-- subscription devient 'active' pour la 1ère fois pour un user.
--
-- Comportement :
--   - Si le parrain a déjà UNE sub active : on étend valid_until
--     de 30 jours (greatest(coalesce(valid_until, now()), now()) + 30j).
--   - Sinon : on crée une row "gift" active pour 30 jours.
--   - On marque le referral comme 'rewarded' et on incrémente les compteurs.
--   - Idempotent : si la subscription du filleul redevient active après
--     un cancel, on ne re-paye pas le parrain (status='rewarded' bloque).

create or replace function public.reward_referrer_on_premium()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  ref record;
  sub_active record;
begin
  -- On ne déclenche que sur passage à 'active' (insert OU update)
  if new.status <> 'active' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'active' then
    return new; -- déjà actif avant, pas un changement à célébrer
  end if;

  -- Parrain en attente ?
  select * into ref
  from public.referrals
  where referee_id = new.user_id
    and status = 'pending'
  limit 1;

  if ref is null then
    return new;
  end if;

  -- Cherche une sub active du parrain (autre que la potentielle gift en cours)
  select * into sub_active
  from public.subscriptions
  where user_id = ref.referrer_id
    and status = 'active'
    and (valid_until is null or valid_until > now())
  order by valid_until desc nulls last
  limit 1;

  if sub_active is null then
    -- Cas A : aucune sub active → crée une row gift
    insert into public.subscriptions (
      user_id, plan, status, valid_until, source
    )
    values (
      ref.referrer_id,
      'premium',
      'active',
      now() + interval '30 days',
      'referral_gift'
    );
  else
    -- Cas B : étend valid_until de 30 jours, à partir de la valeur courante
    update public.subscriptions
    set valid_until = greatest(
          coalesce(sub_active.valid_until, now()),
          now()
        ) + interval '30 days'
    where id = sub_active.id;
  end if;

  -- Marque le referral comme rewarded
  update public.referrals
  set status = 'rewarded',
      converted_at = now(),
      rewarded_at = now()
  where id = ref.id;

  -- Met à jour les stats publiques du code
  update public.referral_codes
  set total_conversions = total_conversions + 1,
      total_months_earned = total_months_earned + 1
  where user_id = ref.referrer_id;

  return new;
end;
$$;

drop trigger if exists reward_referrer_on_subscription_active on public.subscriptions;
create trigger reward_referrer_on_subscription_active
  after insert or update of status on public.subscriptions
  for each row execute procedure public.reward_referrer_on_premium();
