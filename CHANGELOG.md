# Changelog

Tous les changements notables de ce projet sont documentés dans ce fichier.

Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/),
et ce projet adhère au [Semantic Versioning](https://semver.org/lang/fr/).

## [Unreleased]

### Ajouté
- **PWA Play Store ready (TWA)** : préparation complète pour publier
  AntiGaspi sur le Google Play Store via Bubblewrap (Trusted Web
  Activity), sans Cordova ni Capacitor, en gardant un seul code source.
  - Manifest enrichi : `id` stable (anti-régression Play Store),
    `categories` (food / lifestyle / productivity), `display_override`,
    `prefer_related_applications: false`, `dir`, icônes 96 → 512 avec
    `purpose: any` séparé de `purpose: maskable`.
  - 3 raccourcis (`shortcuts`) affichés au long-press sur l'icône
    Android : "Ajouter un produit", "Mes recettes", "Plan de la semaine".
  - 4 screenshots déclarés (3 mobile narrow + 1 desktop wide) référencés
    dans le manifest pour la modale d'install Chrome et la fiche Play
    Store. Les fichiers sont à fournir dans `public/screenshots/` (cf.
    README de ce dossier).
  - `public/.well-known/assetlinks.json` : Digital Asset Links avec
    package_name `fr.javachrist.antigaspi` et placeholder pour le
    SHA256 fingerprint du keystore (à remplir après génération via
    Bubblewrap).
  - `vercel.json` : header dédié pour `/.well-known/assetlinks.json`
    (`Content-Type: application/json`, `Access-Control-Allow-Origin: *`,
    cache 24h) — sans ça l'app TWA afficherait la barre d'URL Chrome
    au lieu d'être full-screen.
  - Documentation complète dans `README.md` : prérequis (compte Play
    Console, JDK, Bubblewrap CLI), workflow `bubblewrap init` →
    `assetlinks.json` → `bubblewrap build` → upload AAB → fiche store,
    et procédure de mise à jour future (rien à refaire côté Play Store
    quand on update la web app, juste si on change icône / nom / version).

- **Notifications push Web (PWA)** : alertes envoyées directement sur
  le téléphone / navigateur de l'utilisateur quand un produit arrive
  à péremption, en plus de l'email récapitulatif. Opt-in dans
  Settings (désactivé par défaut, RGPD-friendly).
  - Migration `0014_push_subscriptions.sql` : table
    `push_subscriptions` (1 ligne par device, RLS, contrainte unique
    sur `user_id + endpoint`, compteur d'échecs auto-purge à 5),
    colonne `user_settings.push_enabled`.
  - `public/push-handler.js` injecté dans le service worker via
    l'option `workbox.importScripts` de vite-plugin-pwa : gère les
    events `push` (affichage notification) et `notificationclick`
    (ouvre/focus l'app sur l'URL du payload).
  - Service `services/push.js` : `enablePush`, `disablePush`,
    `getCurrentSubscription`, conversion VAPID Base64 URL-safe →
    Uint8Array.
  - Hook `usePushNotifications` : `supported`, `permission`,
    `subscribed`, `enable()`, `disable()`, refresh sur changement de
    permission navigateur (`navigator.permissions.query`).
  - Toggle dans `Settings → Notifications push` avec messages
    contextuels (permission denied, navigateur non supporté).
  - Edge Function `send-push` (npm:web-push@3 + Deno) : reçoit
    `{ user_id, title, body, url? }`, vérifie l'opt-in, envoie à
    toutes les subscriptions du user, gère les 404/410 (purge auto).
  - `check-expirations` enrichi : après l'email, appelle `send-push`
    avec un titre dynamique selon l'urgence ("Anti-gaspi urgent !"
    si produits ≤ 1 jour, sinon "Anti-gaspi du jour").
  - Variables documentées dans `.env.example` et `README.md` :
    `VITE_VAPID_PUBLIC_KEY` (client), `VAPID_PUBLIC_KEY`,
    `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (Edge Function).

- **Programme de parrainage** : chaque utilisateur reçoit
  automatiquement un code court (ex: `AG-X9K2`) à l'inscription. Quand
  un filleul devient Premium, le parrain reçoit **30 jours Premium
  gratuits** automatiquement (ajoutés à sa date de fin actuelle s'il est
  déjà Premium, ou activés gratuitement sinon). Pas de récompense pour
  le filleul → modèle "on payment" qui élimine la fraude par
  multi-comptes.
  - Migration `0013_referrals.sql` : tables `referral_codes` (1 par
    user) et `referrals` (lien parrain ↔ filleul, anti auto-parrainage,
    1 user = 1 seul parrain max), trigger DB pour générer les codes
    auto à l'inscription, RPC `apply_referral_code` validant le code et
    créant le lien, trigger `reward_referrer_on_premium` qui détecte le
    passage à 'active' d'un filleul et offre 30 jours au parrain.
  - Colonne `subscriptions.source` (`'mollie'` | `'referral_gift'`)
    pour distinguer les abonnements payés des abonnements offerts.
  - Service `services/referrals.js` + hook `useReferral` (code,
    statistiques, liste des filleuls).
  - Hook `usePendingReferral` qui consomme automatiquement le code
    après confirmation email (le RPC nécessite `auth.uid()`, donc
    impossible de l'appeler au signup).
  - Page `/parrainage` : code mis en avant, lien d'invitation, bouton
    "Partager" (Web Share API + fallback copier), 3 KPI (filleuls
    inscrits, passés Premium, mois Premium offerts), liste des filleuls
    avec statut.
  - Champ "Code de parrainage (facultatif)" sur `Signup.jsx` avec
    auto-fill via `?ref=AG-X9K2` (ex: lien partagé).
  - Lien "Parrainage" dans le menu mobile + carte de raccourci dans
    `Settings`.
  - Webhook Mollie modifié pour préserver les bonus (extension de
    `valid_until = max(now+1mois, current valid_until)` plutôt que
    réécriture brute).
  - `mollie-create-subscription` : si le user a une sub gift active, on
    l'upgrade en mollie au lieu de la bloquer ("déjà abonné Premium"),
    pour permettre la transition gift → payant.
  - Events Plausible : `referral_shared`, `referral_link_copied`,
    `referral_code_applied`.
  - Tests Vitest : 12 tests sur `services/referrals.js`.

- **Sentry monitoring** : remontée automatique des erreurs JavaScript en
  production (runtime, ErrorBoundary, promesses rejetées) avec stack
  trace, navigateur, URL et identifiant utilisateur (anonymisé).
  - Wrapper `lib/sentry.js` : init conditionnelle (prod + DSN défini),
    filtres pour ignorer les erreurs déjà gérées (refresh tokens
    expirés, AbortError, ResizeObserver, etc.), helpers
    `captureException`, `setSentryUser`, `addBreadcrumb`.
  - Branchement dans `ErrorBoundary` : l'`event_id` Sentry remplace
    l'identifiant aléatoire local pour faciliter le suivi support.
  - Identification utilisateur dans `AuthContext` après login + nettoyée
    après logout.
  - CSP `vercel.json` mise à jour pour autoriser `*.sentry.io` et ses
    sous-domaines `ingest.{de,us}.sentry.io`.
  - `vite.config.js` : injection automatique de la version `package.json`
    comme `release` Sentry (utile pour grouper les bugs par déploiement).
  - Tree-shaké du bundle si `VITE_SENTRY_DSN` est absent → 0 ko de poids
    superflu en local.

- **Plan de menus de la semaine** : 7 dîners générés par Mistral en
  utilisant en priorité les produits qui périment, avec extraction
  automatique des ingrédients manquants vers la liste de courses.
  Quota Free : 1 plan / mois ; Premium : illimité.
  - Migration `0012_meal_plans.sql` : table `meal_plans` (1 ligne par
    semaine, JSON pour les 7 repas), RLS via `household_members`,
    Realtime activé, colonne `menus_generated` sur `usage_quotas`.
  - Edge Function `generate-meal-plan` : Mistral small + Zod (7 repas
    exactement) + check quota.
  - Hook `useMealPlan` : chargement du plan courant, génération,
    bouton « Ajouter aux courses » avec dédoublonnage, synchro Realtime
    entre membres d'une même household.
  - Page `/menus` : grille 7 dîners avec mise en avant du jour courant,
    tags « Du frigo » / « À acheter », astuces, modale de génération
    avec choix portions + végétarien.
  - Lien « Menus » dans le header + bouton « Plan de la semaine » sur
    le Dashboard.
  - Tests Vitest : 9 tests sur `useMealPlan`.

- **Scan ticket de caisse (OCR)** : prend une photo du ticket, l'IA Mistral
  Pixtral détecte automatiquement les produits, et l'utilisateur valide la
  liste (édition nom / quantité / catégorie / DLC) avant import en lot dans
  le frigo. Quota Free : 1 scan / mois ; Premium : illimité.
  - Migration `0011_receipt_scans.sql` : colonne `receipts_scanned` sur
    `usage_quotas`, vue helper `usage_quota_current`.
  - Edge Function `scan-receipt` : Mistral Pixtral 12B + Zod + check quota
    + limite de taille image 4 MB côté serveur.
  - Composants `ReceiptScanner` (caméra arrière sur mobile, galerie sur
    desktop) et `ReceiptValidationModal` (édition + import en lot avec
    suggestion de DLC pour les catégories fraîches).
  - Service `services/receipts.js` avec compression d'image côté client
    (cible 1600 px max, JPEG qualité 0.82).
  - Tests Vitest : 7 tests sur `services/receipts.js`.

### Modifié
- **Prix Premium** : passage de 2,99 € à **4,99 € / mois**. Aucun abonné
  existant à la date du changement, donc pas de grandfather pricing
  nécessaire.
- **Pricing landing** : ajout des lignes « 1 scan ticket / mois » (Free) et
  « Scan ticket illimité » (Premium).

## [0.2.0] — 2026-05-01

Première version fonctionnelle complète déployée en production sur
[antigaspi.javachrist.fr](https://antigaspi.javachrist.fr).

### Ajouté

#### Frigo & produits
- Schéma Supabase complet : `households`, `household_members`, `products`,
  `recipes`, `shopping_items`, `usage_quotas`, `subscriptions`,
  `product_events`, `household_invitations` (RLS sur toutes les tables)
- Hook `useFridge` avec tri par DLC, statuts couleur (`urgent` / `warning` / `ok`)
  et synchro Realtime entre membres d'une même household
- Ajout produit avec scan code-barres (`@zxing/browser`) et auto-complétion
  via OpenFoodFacts (nom, marque, image, catégorie)
- Édition et suppression de produits depuis le Dashboard
- **Cycle de vie produit** : statut `active` / `consumed` / `disposed`
  (soft-delete) pour distinguer aliments sauvés et gaspillés
- **Consommation partielle** d'un produit multi-unités (ex : boîte de 12 œufs)
  via la table `product_events` et l'RPC atomique `record_product_event` :
  boutons rapides `−1` + modale `PartialActionModal` pour une quantité custom
- Estimations anti-gaspi optionnelles par produit (`weight_g`, `price_eur`)
  avec valeurs par défaut (250 g, 2,50 €) pour le calcul des kg/€ sauvés

#### Recettes IA
- Edge Function `generate-recipes` (Mistral AI, validation Zod, JWT obligatoire)
- Page `/recipes` : génération, historique, favoris, rendu Markdown léger maison
- Préférence végétarien / non-végétarien respectée par le prompt Mistral
- Bouton « Ajouter à la liste de courses » depuis une recette générée
- Quota freemium : 5 recettes IA / mois pour le plan Free

#### Liste de courses partagée
- Page `/shopping-list` avec CRUD, cases à cocher et synchro Realtime entre
  membres d'une même household

#### Statistiques
- Page `/stats` (recharts) : KPIs aliments sauvés / économies / efficacité
  anti-gaspi, distribution DLC, recettes générées par mois, évolution
  kg sauvés vs kg gaspillés sur 6 mois

#### Mode famille (Premium)
- Tables `household_members` + `household_invitations` avec rôles
  `owner` / `member`
- Edge Function `invite-member` (envoi email Resend + lien d'invitation
  signé via `generate_invite_token`)
- Page `/family` : invitation par email, gestion des membres, retrait
- Le hook `useHousehold` privilégie automatiquement la household partagée
  sur la household solo créée à l'inscription

#### Premium Mollie
- Abonnement Premium 2,99 €/mois via Mollie (Edge Functions
  `create-subscription`, `mollie-webhook`, `cancel-subscription`)
- Page `/premium` (statut + bouton souscrire / résilier) et page
  `/premium/success` (gestion robuste du retour, y compris si paiement annulé)
- Quota produits : 30 max pour Free, illimité pour Premium (trigger
  `enforce_free_products_limit` côté DB)

#### Notifications email
- Edge Function `check-expirations` déclenchée par cron quotidien
  (alerte produits qui périment dans les 3 jours, envoi via Resend)
- Page Paramètres : opt-in / opt-out des notifications
- Sécurité cron : header `X-Cron-Secret` obligatoire

#### Paramètres & RGPD
- Page `/settings` : édition profil, changement de mot de passe,
  préférences notifications, export JSON de toutes les données utilisateur,
  suppression de compte avec cascade
- Pages légales complètes : `/mentions-legales`,
  `/politique-confidentialite`, `/cgu`, `/cgv` (Mollie)
- Bannière cookies maison (RGPD)
- `Site URL` Supabase configurée pour le domaine de prod, `emailRedirectTo`
  dynamique côté client (fonctionne en dev et en prod)

#### PWA & UX
- Installable, mode hors-ligne avec page `offline.html`
- Bandeau « Hors-ligne » + modale « Nouvelle version disponible »
- Onboarding au premier login (3-4 étapes), relançable depuis l'aide
- Pages d'erreur custom 404 et 500 avec ton de marque
- ErrorBoundary global

#### Analytics & qualité
- Plausible Analytics : tracking événements custom
  (`signup`, `login`, `product_added`, `product_consumed`, `product_disposed`,
  `recipe_generated`, `subscription_created`...)
- Husky + lint-staged : `pre-commit` lance ESLint + Prettier sur les
  fichiers modifiés, `pre-push` lance Vitest

### Sécurité
- RLS Supabase activée sur toutes les tables, policies basées sur
  `auth.uid()` ou `household_members`
- Validation Zod sur toutes les Edge Functions
- Headers HTTP renforcés dans `vercel.json` (CSP, HSTS, Permissions-Policy,
  X-Frame-Options, Referrer-Policy)
- Secrets sensibles (Mistral, Mollie, Resend) côté Edge Function uniquement
- Refactor `generate_invite_token` pour utiliser `gen_random_uuid()`
  (évite la dépendance à l'extension `pgcrypto`)

### Corrigé
- Boucles WebSocket Supabase qui blanchissaient l'écran sur mobile
  (cleanup défensif des subscriptions au boot)
- Flottement horizontal sur toutes les pages mobile
- Header mobile avec hamburger (le bouton déconnexion sortait de l'écran)
- Erreurs `Invalid Refresh Token` gérées proprement (logout silencieux)
- Stats à zéro pour les anciens produits faute de `weight_g` / `price_eur`
  (migration `0009_default_estimations.sql`)
- Edge Function `invite-member` : extraction du message d'erreur côté client
  (plus de générique « non-2xx status code »)

## [0.1.0] — Initial

### Ajouté
- Squelette starter JavaChrist (React + Vite + Tailwind + PWA + Supabase)
- Composants UI : Modal, PasswordInput (toggle œil), ThemeToggle, ConfirmDialog
- Pages : Login (style KeyBox), Signup, Dashboard, About, 404
- Conformité RGPD : CookieBanner, pages légales, export utilisateur
- Headers de sécurité Vercel (CSP, HSTS)
- Schéma Supabase initial avec RLS et user_settings
