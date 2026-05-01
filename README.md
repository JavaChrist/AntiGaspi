# AntiGaspi 🌱

Application anti-gaspi alimentaire avec scan code-barres et génération de recettes IA.

**Stack** : React 18 · Vite · Tailwind · PWA · Supabase · Mistral AI · OpenFoodFacts · Mollie · Resend · Vercel

> Projet basé sur le **starter JavaChrist**. Voir `CLAUDE.md` pour les règles de marque et `.cursorrules` pour les règles Cursor.

---

## 🎯 Concept

Plus de gâchis ! AntiGaspi t'aide à :

- Suivre les produits de ton frigo (scan code-barres + DLC)
- Recevoir une alerte email avant péremption
- Générer des recettes IA selon les produits qui périment bientôt
- Partager ton frigo en famille (mode premium)
- Mesurer l'impact : kg sauvés et € économisés chaque mois

## 💰 Modèle économique

- **Free** : 30 produits max + 5 recettes IA/mois + frigo solo
- **Premium 4,99 €/mois** (Mollie) : illimité + mode famille + recettes avancées + scan ticket illimité

---

## 🚀 Démarrage rapide

```bash
# 1. Installer
nvm use            # Node 20
npm install

# 2. Configurer
cp .env.example .env.local
# → renseigner VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY

# 3. Initialiser la DB Supabase
supabase link --project-ref <ton-project-ref>
supabase db push

# 4. Lancer
npm run dev        # http://localhost:5173
```

---

## 🔑 Clés API à obtenir

| Service | Usage | Lien |
|---------|-------|------|
| **Supabase** | DB + Auth + Edge Functions | [supabase.com](https://supabase.com) |
| **Mistral AI** | Génération recettes | [console.mistral.ai](https://console.mistral.ai/) |
| **OpenFoodFacts** | Données produits par code-barres | Aucune clé requise (API publique) |
| **Resend** | Emails alertes DLC | [resend.com](https://resend.com) |
| **Mollie** | Abonnements 4,99 €/mois | [mollie.com](https://mollie.com) |
| **Plausible** | Analytics RGPD-friendly | [plausible.io](https://plausible.io) |

---

## 📊 Analytics — Plausible

Plausible est intégré pour mesurer l'usage **sans cookie ni donnée personnelle** (conforme RGPD, pas de bandeau cookie nécessaire).

### Intégration

Le script Plausible (avec token unique au site) est inséré directement dans `index.html` :

```html
<script async src="https://plausible.io/js/pa-XXXXXXXXXXXXX.js"></script>
<script>
  window.plausible = window.plausible || function () {
    (plausible.q = plausible.q || []).push(arguments)
  }
  plausible.init = plausible.init || function (i) { plausible.o = i || {} }
  plausible.init()
</script>
```

- Le script détecte nativement les **navigations SPA** (History API) → pas de hook React à brancher.
- Plausible **ignore automatiquement les hits depuis `localhost`** → pas de pollution en dev.
- Aucune variable d'environnement requise.

Pour migrer vers un autre site Plausible (ex : changement de domaine), remplacer simplement le `pa-XXXXX.js` par celui fourni par plausible.io dans `index.html`.

### Events suivis

| Event | Déclenché quand… |
|-------|-------------------|
| `signup` | Création de compte |
| `login` | Connexion réussie |
| `product_added` | Produit ajouté au frigo (props : `from_barcode`, `category`) |
| `recipe_generated` | Recette IA générée (props : `vegetarian`, `servings`, `difficulty`) |
| `recipe_favorited` | Recette mise en favori |
| `premium_started` | Clic sur S'abonner (avant Mollie) |
| `premium_activated` | Webhook Mollie a confirmé le paiement |
| `premium_canceled` | Annulation d'abonnement |
| `household_invited` | Invitation foyer envoyée |
| `household_joined` | Invitation acceptée |
| `data_exported` | Export RGPD téléchargé |
| `account_deleted` | Compte supprimé |

Le catalogue est centralisé dans `src/lib/analytics.js` (constante `Events`).

### Goals Plausible recommandés

Dans le dashboard Plausible, créer ces goals pour suivre la conversion :

- `signup` → inscription
- `premium_started` → début de checkout
- `premium_activated` → conversion réelle ($)

Cela permet de calculer un **funnel** : visiteurs → inscriptions → checkout → premium activé.

---

## 🐛 Monitoring erreurs — Sentry

[Sentry](https://sentry.io) est branché en production pour remonter automatiquement toutes les erreurs JavaScript non gérées (runtime, ErrorBoundary React, promesses rejetées) avec stack trace, navigateur, URL et identifiant utilisateur.

### Setup (5 min)

1. Créer un compte gratuit sur [sentry.io](https://sentry.io) (Developer plan : 5 000 events/mois gratuits).
2. Créer un projet **React** → copier le **DSN** fourni.
3. Côté Vercel → **Project Settings → Environment Variables** : ajouter
   ```
   VITE_SENTRY_DSN=https://xxxxxx@oXXXXXX.ingest.de.sentry.io/XXXXXX
   ```
   pour l'environnement **Production** uniquement (laisser vide en Preview/Development pour ne rien envoyer).
4. Optionnel : ajouter aussi `VITE_APP_VERSION` (par défaut `0.2.0` depuis `package.json`) pour grouper les bugs par release.
5. Redéployer.

C'est tout — Sentry démarre automatiquement, identifie l'utilisateur après login (via `auth.uid()`), et ignore les erreurs déjà filtrées (refresh tokens expirés, perte réseau, ResizeObserver, etc.).

### Comportement

- **Dev (`npm run dev`)** : Sentry est désactivé, les erreurs vont dans la console comme avant.
- **Prod sans `VITE_SENTRY_DSN`** : Sentry est désactivé, aucun appel réseau.
- **Prod avec DSN** : Sentry init, identifie l'user après login, capture les erreurs ErrorBoundary + promesses rejetées.

L'`event_id` Sentry est affiché à l'utilisateur sur la page d'erreur 500, ce qui permet de retrouver le bug en 1 clic depuis l'email du support.

### CSP

Les domaines `*.sentry.io`, `*.ingest.sentry.io`, `*.ingest.de.sentry.io` et `*.ingest.us.sentry.io` sont déjà autorisés dans la `Content-Security-Policy` de `vercel.json`.

---

## 🔔 Notifications push Web (PWA)

Les utilisateurs peuvent recevoir une notification push directement sur leur téléphone (PWA installée) ou navigateur quand un produit arrive à péremption. C'est en opt-in dans `Settings → Notifications push` (désactivé par défaut, RGPD-friendly).

### Setup (10 min, à faire une fois)

1. **Générer les clés VAPID** depuis ton terminal :

   ```bash
   npx web-push generate-vapid-keys
   ```

   Ça affiche une `Public Key` et une `Private Key` (Base64 URL-safe).

2. **Côté Vercel** → `Project Settings → Environment Variables`, ajouter pour Production :

   ```
   VITE_VAPID_PUBLIC_KEY=BLs7...   ← public key
   ```

3. **Côté Supabase** → `Project Settings → Edge Functions → Secrets`, ajouter :

   ```
   VAPID_PUBLIC_KEY=BLs7...        ← même valeur que VITE_VAPID_PUBLIC_KEY
   VAPID_PRIVATE_KEY=Hq...         ← clé privée, ne sort JAMAIS du serveur
   VAPID_SUBJECT=mailto:contact@javachrist.fr
   ```

4. **Déployer l'Edge Function `send-push`** (slug `send-push`, *Verify JWT* OFF, contenu de `supabase/functions/send-push/standalone.ts`).

5. **Re-déployer** Vercel pour que `VITE_VAPID_PUBLIC_KEY` soit injectée dans le bundle, ainsi que `check-expirations` (qui appelle `send-push` après l'email récapitulatif).

### Comportement

- **Cron quotidien** : pour chaque user qui a `notify_expirations=true` ET `push_enabled=true`, après l'envoi de l'email, on appelle `send-push` qui envoie une notification à toutes ses subscriptions (mobile + desktop, indépendantes).
- **Endpoint mort (404/410)** : la subscription est purgée auto.
- **Erreurs successives > 5** : la subscription est purgée auto.
- **Compatibilité** : Chrome, Firefox, Edge, Brave, Opera (desktop + Android). Safari iOS demande une PWA installée + iOS 16.4+.

### Tester en local

Sur Chrome : `chrome://settings/content/notifications` pour vérifier la permission. La notification arrive ~2-5s après l'appel au cron.

---

## 📱 Publier sur le Google Play Store (TWA)

AntiGaspi est une PWA, on l'emballe dans un APK/AAB Android via **Bubblewrap** (l'outil officiel Google qui crée une *Trusted Web Activity*). Pas de Cordova ni Capacitor : c'est la même web app dans une fenêtre Chrome sans barre d'URL, donc **un seul code source à maintenir**.

### Prérequis

- Compte **Google Play Console** (25 $ US à payer une fois sur https://play.google.com/console).
- **Java JDK 17+** (`java -version`)
- **Bubblewrap CLI** : `npm install -g @bubblewrap/cli`
- Le manifest PWA et `assetlinks.json` sont déjà prêts dans le code.

### Étape 1 — Préparer les screenshots et l'icône Play Store

Le Play Store réclame :

| Asset | Taille | Format |
|---|---|---|
| Icône application | 512×512 | PNG, fond opaque |
| Feature graphic | 1024×500 | PNG / JPG (bandeau de la page Play Store) |
| Screenshots téléphone | au moins 2, max 8 | 1080×1920 (portrait) |
| Screenshots tablette 7" | optionnel | 1024×600 minimum |
| Screenshots tablette 10" | optionnel | 1280×800 minimum |

Place les screenshots dans `public/screenshots/` avec ces noms (le manifest y fait référence) :
- `dashboard-mobile.png`
- `recipes-mobile.png`
- `menus-mobile.png`
- `dashboard-desktop.png`

Astuce rapide : utilise les outils de capture du DevTools Chrome (mode device → Pixel 7 → bouton "Capture full size screenshot").

### Étape 2 — Initialiser Bubblewrap

Depuis la **racine du projet** :

```bash
bubblewrap init --manifest=https://antigaspi.javachrist.fr/manifest.webmanifest
```

Bubblewrap va te poser une dizaine de questions, voici les réponses recommandées :

| Question | Réponse |
|---|---|
| Domain | `antigaspi.javachrist.fr` |
| Application package name | `fr.javachrist.antigaspi` |
| App name | `AntiGaspi` |
| Display mode | `standalone` |
| Status bar color | `#10B981` |
| Splash color | `#0A0A0A` |
| Orientation | `portrait` |
| Path for shortcut icons | accepte les défauts |
| Include source files (Source code on Play Store) | `n` |
| Signing key (créer un nouveau keystore) | accepte le chemin par défaut |
| Mot de passe du keystore | **NOTE-LE PRÉCIEUSEMENT** (impossible à récupérer plus tard) |

Bubblewrap génère un dossier `app/` avec un projet Android Studio, un keystore (`android.keystore`) et un fichier de config (`twa-manifest.json`).

### Étape 3 — Mettre à jour `assetlinks.json`

Bubblewrap affiche le **SHA256 fingerprint** de ton keystore. Récupère-le, puis :

1. Édite `public/.well-known/assetlinks.json`
2. Remplace `REPLACE_ME_WITH_SHA256_OF_YOUR_RELEASE_KEYSTORE` par le hash (format `XX:XX:XX:...`).
3. Si tu l'as perdu : `bubblewrap fingerprint`
4. Commit + push → Vercel redéploie.

⚠️ **Vérifie** que `https://antigaspi.javachrist.fr/.well-known/assetlinks.json` répond bien en JSON (Content-Type: application/json) — sans ça l'app TWA affichera la barre d'URL Chrome au lieu d'être full-screen.

### Étape 4 — Builder l'AAB

```bash
bubblewrap build
```

Ça produit `app-release-bundle.aab` (à uploader sur Play Console) et `app-release-signed.apk` (pour tester en local sur ton téléphone via `adb install`).

### Étape 5 — Publier sur Google Play

Sur https://play.google.com/console :

1. Crée une nouvelle application (nom : *AntiGaspi*, langue par défaut : français).
2. Onglet **Production → Create new release** → upload l'AAB.
3. Remplis la fiche store (description courte 80 char, description longue 4000 char, screenshots, icône, feature graphic).
4. Remplis le formulaire **Content rating** (questionnaire).
5. Remplis le **Data safety** form (utilise les infos déjà rédigées dans `/politique-confidentialite`).
6. Soumets pour review (3-7 jours d'attente la 1ère fois).

### Mises à jour futures

- Quand tu changes ta web app, **rien à refaire côté Play Store** (la PWA est mise à jour à chaque visite via le service worker).
- Tu ne refais Bubblewrap que si tu changes : icône, nom de l'app, couleurs, version min Android. Dans ce cas : `bubblewrap update` puis `bubblewrap build` et upload du nouveau AAB.

### Tester localement avant de publier

Branche ton téléphone Android en USB, active le mode développeur, puis :

```bash
adb install app-release-signed.apk
```

L'icône AntiGaspi apparaît dans le tiroir d'applications. Lance-la : si elle s'ouvre **sans barre d'URL Chrome**, c'est que `assetlinks.json` est bien en place.

---

## 🌐 Domaine de production

Pour le lancement, basculer de `anti-gaspi.vercel.app` vers un vrai domaine renforce la confiance (paiements Mollie, partage de liens, image de marque).

### Étapes

1. **Acheter / réserver le domaine** (recommandé : `antigaspi.javachrist.fr` en sous-domaine, ou un domaine dédié `antigaspi.app`).

2. **Vercel → Project Settings → Domains** : ajouter le domaine.
   - Vercel donne soit un enregistrement `A` (apex), soit un `CNAME` (sous-domaine).
   - Configurer chez ton registrar DNS.

3. **Mettre à jour les variables d'env Vercel** :
   ```bash
   VITE_APP_URL=https://antigaspi.javachrist.fr
   VITE_PLAUSIBLE_DOMAIN=antigaspi.javachrist.fr
   ```

4. **Mollie webhook** : dans le dashboard Mollie, mettre à jour l'URL du webhook (`https://<projet>.supabase.co/functions/v1/mollie-webhook` reste OK, mais reconfigurer la `redirectUrl` dans `mollie-create-subscription` si elle pointait sur Vercel).

5. **Resend SPF / DKIM** :
   - Si tu utilises `noreply@javachrist.fr` : SPF/DKIM déjà configurés sur le domaine principal.
   - Si tu passes à `noreply@antigaspi.app` : ajouter les enregistrements TXT DNS fournis par Resend (Settings → Domains → Verify).

6. **Plausible** : créer un nouveau site avec le bon domaine (ou renommer l'existant).

7. **CSP** : aucun changement, déjà permissif sur les sous-domaines.

8. **Bascule Mollie test → live** :
   - Dans Mollie Dashboard, activer le mode Live (vérification d'identité requise).
   - Récupérer la nouvelle clé `live_xxx` et l'injecter dans les secrets Supabase :
     ```bash
     supabase secrets set MOLLIE_API_KEY=live_xxxxxxxxxxxxxxxx
     ```

9. **Smoke test** : se créer un compte sur le nouveau domaine, ajouter un produit, générer une recette, souscrire avec une vraie carte de test à 1 €, vérifier la réception webhook.

---

## 🗂️ Structure cible

```
src/
├── components/
│   ├── ui/             # Button, Modal, PasswordInput (eye)…   (déjà fourni)
│   ├── layout/         # Header, Footer (logo + avatar)…       (déjà fourni)
│   ├── fridge/         # ProductCard, BarcodeScanner, ExpiryBadge…
│   └── recipes/        # RecipeCard, RecipeGenerator…
├── pages/
│   ├── Login.jsx       # Style KeyBox                          (déjà fourni)
│   ├── Dashboard.jsx   # Liste produits triée par DLC
│   ├── AddProduct.jsx  # Scanner + saisie manuelle
│   ├── Recipes.jsx     # Historique + génération IA
│   ├── ShoppingList.jsx
│   ├── Family.jsx      # Mode famille (premium)
│   ├── Stats.jsx       # Anti-gaspi en chiffres
│   └── Settings.jsx                                            (déjà fourni)
├── hooks/
│   ├── useFridge.js
│   ├── useTheme.js                                             (déjà fourni)
│   └── useAuth.js                           