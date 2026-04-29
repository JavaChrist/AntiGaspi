-- ============================================================
-- AntiGaspi — 0005 : suivi des notifications de péremption
-- ============================================================
-- Ajoute une colonne `last_expiration_email_at` à user_settings
-- pour permettre à l'Edge Function `check-expirations` (cron
-- quotidien) de skipper les users déjà notifiés dans les 20
-- dernières heures (anti-doublons).
--
-- La planification du cron lui-même se fait dans le dashboard
-- Supabase (Database → Cron Jobs) car elle dépend de secrets
-- que je ne veux pas commiter ici.
-- ============================================================

alter table public.user_settings
  add column if not exists last_expiration_email_at timestamptz;

comment on column public.user_settings.last_expiration_email_at is
  'Dernier envoi d''email d''alerte péremption — utilisé pour éviter les doublons côté cron.';
