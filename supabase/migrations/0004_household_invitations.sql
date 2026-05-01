-- ============================================================
-- AntiGaspi — 0004 : invitations dans un foyer (mode famille)
-- ============================================================
-- Permet à un owner d'inviter un email à rejoindre son household.
-- L'invitation a un token unique (transmis par email Resend) et une
-- durée de validité (30 jours par défaut).
--
-- Toutes les opérations d'insert / update sont faites via Edge
-- Functions (service_role), donc seules les policies SELECT sont
-- exposées via RLS.
-- ============================================================

create table if not exists public.household_invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  email text not null,
  token text not null unique,
  role text not null default 'member' check (role in ('owner', 'member')),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'cancelled', 'expired')),
  invited_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '30 days'),
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists household_invitations_household_idx
  on public.household_invitations(household_id);

create index if not exists household_invitations_email_idx
  on public.household_invitations(lower(email));

create index if not exists household_invitations_token_idx
  on public.household_invitations(token);

-- updated_at automatique (réutilise la fonction set_updated_at créée en 0001)
drop trigger if exists household_invitations_updated_at on public.household_invitations;
create trigger household_invitations_updated_at
  before update on public.household_invitations
  for each row execute procedure public.set_updated_at();


alter table public.household_invitations enable row level security;

-- L'owner du household voit toutes ses invitations
create policy "household_invitations_select_owner"
  on public.household_invitations for select
  using (public.is_household_owner(household_id));

-- L'utilisateur connecté voit les invitations qui correspondent à son email
-- (utile pour afficher un badge "tu as une invitation en attente")
create policy "household_invitations_select_invitee"
  on public.household_invitations for select
  using (
    auth.uid() is not null
    and lower(email) = lower(coalesce((auth.jwt() ->> 'email'), ''))
  );

-- L'owner peut annuler une invitation pending (update status -> cancelled)
create policy "household_invitations_update_owner"
  on public.household_invitations for update
  using (public.is_household_owner(household_id))
  with check (public.is_household_owner(household_id));

-- L'owner peut supprimer définitivement une invitation
create policy "household_invitations_delete_owner"
  on public.household_invitations for delete
  using (public.is_household_owner(household_id));


-- ============================================================
-- Helpers
-- ============================================================

-- Génère un token aléatoire url-safe (~64 chars hex, basé sur 2 UUIDs).
-- Volontairement zéro dépendance externe : `gen_random_uuid` est dans le
-- core Postgres 13+, contrairement à `gen_random_bytes` (pgcrypto) qui
-- nécessite une activation manuelle d'extension dans le bon schéma.
create or replace function public.generate_invite_token()
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  result text;
begin
  result :=
    replace(gen_random_uuid()::text, '-', '')
    || replace(gen_random_uuid()::text, '-', '');
  return result;
end;
$$;

comment on function public.generate_invite_token is
  'Génère un token URL-safe pour un lien d''invitation famille (hex ~64 chars).';
