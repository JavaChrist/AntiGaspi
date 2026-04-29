-- ============================================================
-- AntiGaspi — 0006 : intégration Mollie (abonnement Premium)
-- ============================================================
-- Complète la table public.subscriptions (créée en 0002) avec :
--   - les ids Mollie séparés (first_payment vs subscription récurrente)
--   - un helper SQL is_premium(uuid) utilisable côté hooks et RLS
--
-- Idempotent : utilise `add column if not exists` et
-- `create or replace function`.
-- ============================================================

alter table public.subscriptions
  add column if not exists mollie_subscription_id text;

alter table public.subscriptions
  add column if not exists mollie_first_payment_id text;

create index if not exists subscriptions_mollie_sub_idx
  on public.subscriptions(mollie_subscription_id);

create index if not exists subscriptions_mollie_first_pay_idx
  on public.subscriptions(mollie_first_payment_id);

comment on column public.subscriptions.mollie_subscription_id is
  'Identifiant Mollie de la souscription récurrente (sub_xxx).';
comment on column public.subscriptions.mollie_first_payment_id is
  'Identifiant Mollie du premier paiement avec mandat (tr_xxx, sequenceType=first).';


-- ============================================================
-- Helper : public.is_premium(uid)
-- ============================================================
-- Retourne true si l'utilisateur a un abonnement actif et non
-- expiré. Utilisé côté Edge Functions et hooks pour gater les
-- features premium.
-- SECURITY DEFINER pour bypasser la RLS (lecture toutes lignes).
-- ============================================================
create or replace function public.is_premium(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.subscriptions
    where user_id = uid
      and status = 'active'
      and (valid_until is null or valid_until > now())
  );
$$;

grant execute on function public.is_premium(uuid) to authenticated;

comment on function public.is_premium is
  'Renvoie true si l''utilisateur passé en paramètre a un abonnement Premium actif.';
