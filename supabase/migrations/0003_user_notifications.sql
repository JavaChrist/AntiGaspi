-- ============================================================
-- AntiGaspi — 0003 : préférences de notification utilisateur
-- ============================================================
-- Ajoute deux colonnes à user_settings pour piloter l'envoi
-- d'alertes email (cron quotidien `check-expirations`) :
--   - notify_expirations : opt-in / opt-out global
--   - notify_days_before : nombre de jours avant la DLC pour recevoir
--                          l'alerte (1, 2, 3, 5, 7…)
--
-- Idempotent : utilise `add column if not exists`.
-- ============================================================

alter table public.user_settings
  add column if not exists notify_expirations boolean not null default true;

alter table public.user_settings
  add column if not exists notify_days_before integer not null default 3
    check (notify_days_before between 1 and 30);

comment on column public.user_settings.notify_expirations is
  'Opt-in pour les notifications email de produits qui périment bientôt.';
comment on column public.user_settings.notify_days_before is
  'Nombre de jours avant DLC pour déclencher l''alerte email (1 à 30).';
