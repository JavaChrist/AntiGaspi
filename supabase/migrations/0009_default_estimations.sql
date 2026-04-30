-- ============================================================
-- AntiGaspi — 0009 : valeurs par défaut + backfill estimations
-- ============================================================
-- Contexte : la migration 0008 ajoute les colonnes weight_g et
-- price_eur SANS default, donc tous les produits créés avant
-- restent à NULL. Conséquence : la stat "Aliments sauvés (kg)"
-- et "Économies estimées (€)" reste à 0 même après avoir
-- consommé / jeté des produits → frustrant.
--
-- Cette migration :
--   1. Backfille les produits existants avec les valeurs par
--      défaut (250 g et 2,50 €) — uniquement les NULL.
--   2. Ajoute un DEFAULT au niveau colonne en filet de sécurité
--      (pour les inserts directs SQL ou import CSV).
--
-- Le client (useFridge.addProduct) injecte déjà ces valeurs
-- côté code, mais ce DEFAULT évite un futur oubli.
--
-- Idempotent.
-- ============================================================

-- 1) Backfill des lignes existantes
update public.products
set weight_g = 250
where weight_g is null;

update public.products
set price_eur = 2.50
where price_eur is null;

-- 2) DEFAULT côté colonne (sera utilisé si l'INSERT n'envoie pas la valeur)
alter table public.products
  alter column weight_g set default 250;

alter table public.products
  alter column price_eur set default 2.50;
