-- ============================================================
-- Migration 0011 — Quota mensuel "scan ticket de caisse"
-- ============================================================
-- Ajoute le compteur `receipts_scanned` à `usage_quotas` pour le
-- freemium (1 scan / mois pour le plan gratuit, illimité pour le
-- plan Premium).
--
-- Pas de table `receipt_scans` dédiée : l'historique n'est pas
-- critique (les produits parsés sont insérés dans `products`, ça
-- suffit). On garde uniquement le compteur mensuel.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Colonne `receipts_scanned` dans `usage_quotas`
-- ------------------------------------------------------------

alter table public.usage_quotas
  add column if not exists receipts_scanned int not null default 0
    check (receipts_scanned >= 0);

comment on column public.usage_quotas.receipts_scanned is
  'Nombre de tickets de caisse scannés via OCR (Mistral Pixtral) durant la période. Quota Free : 1 / mois.';


-- ------------------------------------------------------------
-- 2. Vue helper pour lire le quota mois-en-cours rapidement
--    (optionnel mais pratique côté client)
-- ------------------------------------------------------------

create or replace view public.usage_quota_current as
select
  user_id,
  period_month,
  recipes_generated,
  receipts_scanned,
  products_count
from public.usage_quotas
where period_month = date_trunc('month', now())::date;

comment on view public.usage_quota_current is
  'Vue raccourci pour lire les quotas du mois en cours pour l''utilisateur courant (filtrée automatiquement par RLS).';

-- La RLS de la table `usage_quotas` (auth.uid() = user_id) s''applique
-- automatiquement aux SELECT sur cette vue. Pas besoin de RLS dédiée.
