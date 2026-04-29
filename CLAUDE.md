# CLAUDE.md — Projets JavaChrist

> Ce fichier est lu automatiquement par Claude au début de chaque session.
> Il décrit le stack, les conventions et les règles de la marque JavaChrist.
> Toute génération de code DOIT respecter ces consignes.

---

## 1. Identité de marque — JavaChrist

- **Nom** : JavaChrist
- **Auteur** : Christian (contact@javachrist.fr)
- **Site** : javachrist.fr
- **Ton** : moderne, professionnel, accessible, pédagogique
- **Signature visuelle** : interfaces épurées, dark mode privilégié, animations douces, micro-interactions soignées
- **Référence de design** : projet **KeyBox** (dark + orange vif, cards arrondies, inputs profonds)
- **Toujours** inclure dans les `<meta>` :
  - `author: "JavaChrist"`
  - `og:site_name: "JavaChrist"`
- **Footer par défaut** : © {année courante} JavaChrist — Tous droits réservés

### Logo JavaChrist
- Fichier : `/public/icones/logo-javachrist.svg` (chevrons `<>` orange)
- **PAS en favicon** : chaque application a son propre logo / favicon spécifique
- À utiliser **uniquement** :
  - Au niveau du **copyright / footer** : "© {année} — Made by [logo JavaChrist] JavaChrist" (taille `h-4` à `h-5`, discret)
  - Page "À propos" / "Crédits" (taille moyenne `h-10`)
- Toujours respecter les proportions, ne pas étirer
- Sur fond clair : version originale ; sur fond très sombre : ajouter un léger glow orange

### Avatar Christian
- Fichier : `/public/icones/avatar-christian.png` (avatar 3D pouces levés)
- À intégrer **discrètement** dans :
  - Page "À propos" / "Crédits"
  - Footer : petite vignette ronde `w-8 h-8 rounded-full` à côté du copyright
  - Page d'erreur 404 / 500 (ton sympathique)
  - Tooltip sur le logo "Made by Christian"
- **Ne pas** mettre l'avatar en énorme sur la home — il doit rester un easter egg sympathique, pas envahir l'UX

### Icônes & favicon de l'application (PAR PROJET)

Chaque application JavaChrist a son **propre logo et favicon spécifique** (ex : KeyBox = cadenas orange, MySafeBox = coffre vert, TropFlow = voiture orange).

Convention de dossier : **`/public/icones/`** (orthographe française, pas `icons`).

Fichiers obligatoires à fournir pour chaque app :

```
public/icones/
├── favicon.ico
├── logo-16.png
├── logo-32.png
├── logo-48.png
├── logo-64.png
├── logo-96.png
├── logo-128.png
├── logo-256.png
├── logo-512.png
├── apple-touch-icon.png       (180×180)
├── apple-touch-icon-3d.png    (version stylisée 3D pour iOS)
├── logo-javachrist.svg        (logo de marque, partagé)
└── avatar-christian.png       (avatar, partagé)
```

Référencement dans `index.html` :

```html
<link rel="icon" type="image/x-icon" href="/icones/favicon.ico" />
<link rel="icon" type="image/png" sizes="16x16" href="/icones/logo-16.png" />
<link rel="icon" type="image/png" sizes="32x32" href="/icones/logo-32.png" />
<link rel="icon" type="image/png" sizes="48x48" href="/icones/logo-48.png" />
<link rel="icon" type="image/png" sizes="64x64" href="/icones/logo-64.png" />
<link rel="icon" type="image/png" sizes="96x96" href="/icones/logo-96.png" />
<link rel="icon" type="image/png" sizes="128x128" href="/icones/logo-128.png" />
<link rel="icon" type="image/png" sizes="256x256" href="/icones/logo-256.png" />
<link rel="icon" type="image/png" sizes="512x512" href="/icones/logo-512.png" />
<link rel="apple-touch-icon" href="/icones/apple-touch-icon.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/icones/apple-touch-icon-3d.png" />
```

Idem pour le `manifest.webmanifest` PWA : utiliser `logo-192.png` et `logo-512.png` (générer le 192 si besoin).

### Iconographie dans l'interface — lucide-react UNIQUEMENT

**Règle stricte** : toutes les icônes affichées dans l'UI utilisent **lucide-react**.

**JAMAIS** utiliser :
- d'emojis colorés (✅ ❌ ⚠️ 🔒 📁 etc.) dans l'interface utilisateur
- Font Awesome, Heroicons, Material Icons ou d'autres lib d'icônes
- d'images PNG pour des icônes fonctionnelles (sauf le logo et l'avatar)

Exemples corrects :

```jsx
import { Eye, EyeOff, Lock, Folder, Check, X, AlertTriangle, Sun, Moon } from 'lucide-react'

// Bon
<Lock size={20} className="text-brand-500" />
<Check size={16} className="text-green-500" />

// Mauvais
<span>🔒</span>          // ❌ emoji
<span>✅ Validé</span>   // ❌ emoji
<i className="fa fa-lock"></i>  // ❌ Font Awesome
```

**Tailles standard** :
- Inline dans du texte : `size={16}`
- Boutons : `size={18}` ou `size={20}`
- Icônes décoratives / hero : `size={24}` ou `size={32}`

**Couleurs** : utiliser `className="text-..."` (jamais l'attribut `color`), pour rester cohérent avec le mode dark/light.

> Note : Les emojis dans le `CLAUDE.md` (✅ ❌ ⚠️) sont OK car c'est de la doc, pas de l'UI rendue. Mais dans tout JSX/HTML d'app : lucide-react seulement.

---

## 2. Stack technique

### Frontend
- **React 18+** avec hooks fonctionnels uniquement (pas de classes)
- **Vite** comme bundler (pas Create React App)
- **Tailwind CSS 3+** pour TOUT le styling
  - Pas de CSS modules, pas de styled-components, pas de fichiers .css custom sauf `index.css` pour les directives `@tailwind`
  - Utiliser les classes utilitaires uniquement
  - Configurer le dark mode en `class` dans `tailwind.config.js`
- **React Router v6+** pour le routing
- **Lucide-react** pour les icônes (cohérent avec mon style)

### PWA
- **vite-plugin-pwa** pour le service worker et le manifest
- Manifest avec couleurs de marque, icônes 192x192 et 512x512, mode `standalone`
- Stratégie de cache : `NetworkFirst` pour l'API, `CacheFirst` pour les assets statiques
- Toujours générer un `offline.html` de fallback

### Backend / Données
- **Supabase** pour : auth, base de données (PostgreSQL), storage, realtime
- Client : `@supabase/supabase-js`
- Variables d'environnement : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`
- **Toujours** utiliser Row Level Security (RLS) — ne jamais désactiver
- Centraliser le client dans `src/lib/supabase.js`

### Paiement
- **Mollie** pour tous les paiements (pas Stripe)
- Intégration via une route serverless / Edge Function Supabase (jamais en clear côté client)
- Variables : `MOLLIE_API_KEY` (côté serveur uniquement, JAMAIS exposée au client)
- Webhooks Mollie traités côté Edge Function avec vérification de signature
- Centraliser les appels dans `src/services/mollie.js` (côté client) et `supabase/functions/mollie-*/` (côté serveur)

### Email transactionnel
- **Resend** pour tous les emails (welcome, reset password, factures Mollie, notifications)
- Pas les emails par défaut de Supabase Auth — les remplacer par des templates Resend aux couleurs JavaChrist
- Variable : `RESEND_API_KEY` (Edge Function uniquement)
- Templates dans `supabase/functions/_shared/emails/` en HTML inline (pas de framework email lourd)
- Domaine d'envoi : `noreply@javachrist.fr` (configurer SPF/DKIM sur le DNS)

### Analytics
- **Plausible** (auto-hébergé ou cloud) pour le tracking d'usage
- Pas de Google Analytics — Plausible est RGPD-friendly par design (pas de cookie, pas de bandeau nécessaire)
- Variable : `VITE_PLAUSIBLE_DOMAIN` pour activer/désactiver par environnement
- Script à charger uniquement en prod via `import.meta.env.PROD`

### Hébergement & déploiement
- **Vercel** pour tout le frontend (déploiement automatique sur push `main`)
- **Supabase** pour le backend (DB, Auth, Storage, Edge Functions)
- Variables d'env Vercel = miroir du `.env.example`
- Branches : `main` = production, `dev` = staging avec preview Vercel automatique

---

## 3. Règles UI/UX — IMPÉRATIVES

### ⚠️ Pas de `alert()`, `confirm()`, `prompt()` natifs — JAMAIS

Ces fonctions JavaScript natives sont **interdites** dans tous mes projets. Elles cassent l'UX et le ton de marque.

**À la place, toujours utiliser des modales modernes** :

- **Notifications / messages** → composant `<Toast />` (utiliser `react-hot-toast` ou `sonner`)
- **Confirmations destructives** → composant `<Modal />` ou `<Dialog />` custom avec :
  - Overlay flouté (`backdrop-blur-sm bg-black/50`)
  - Animation d'entrée/sortie (Framer Motion ou transitions Tailwind)
  - Bouton primaire + secondaire clairement différenciés
  - Fermeture au clic extérieur + touche `Escape`
  - Focus trap (accessibilité)
- **Saisie utilisateur** → modale avec formulaire, jamais `prompt()`

**Composants de référence** : créer/utiliser `src/components/ui/Modal.jsx`, `Toast.jsx`, `ConfirmDialog.jsx`.

### Palette de couleurs JavaChrist (style KeyBox)

À copier-coller dans `tailwind.config.js` :

```js
// tailwind.config.js
export default {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          // Orange signature JavaChrist (logo + accents)
          50:  '#FFF4E6',
          100: '#FFE4C2',
          200: '#FFC988',
          300: '#FFAA4D',
          400: '#FF931F',
          500: '#F97316',  // <-- couleur principale (boutons, liens, accents)
          600: '#EA580C',  // hover
          700: '#C2410C',
          800: '#9A3412',
          900: '#7C2D12',
        },
        dark: {
          base:    '#0A0A0A',  // background page
          card:    '#1F1F1F',  // cards / modales
          input:   '#141414',  // inputs (plus sombre que la card)
          border:  '#2A2A2A',
          hover:   '#262626',
        },
        light: {
          base:    '#FFFFFF',
          card:    '#F9FAFB',
          input:   '#F3F4F6',
          border:  '#E5E7EB',
          hover:   '#F3F4F6',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        'xl': '0.875rem',
        '2xl': '1.25rem',
      },
    },
  },
}
```

### Style visuel par défaut
- **Dark mode activé par défaut**, switch clair/sombre **OBLIGATOIRE** dans toute app (voir §3.5)
- Backgrounds : `bg-dark-base dark:bg-dark-base` / `bg-light-base` selon mode
- Cards / modales : `bg-dark-card` (dark) ou `bg-white` (light), `rounded-2xl`, `shadow-xl shadow-black/30`
- Inputs : `bg-dark-input` (dark) ou `bg-light-input` (light), `rounded-xl`, padding généreux `px-4 py-3`
- Boutons primaires : `bg-brand-500 hover:bg-brand-600 text-white rounded-xl py-3 font-semibold transition`
- Liens / accents : `text-brand-500 hover:text-brand-400`
- Coins arrondis : `rounded-xl` minimum, jamais de `rounded-none`
- Ombres : `shadow-xl` sur cards, `shadow-2xl` sur modales
- Transitions : `transition-all duration-200 ease-in-out` minimum
- Typographie : **Inter** (importer via Google Fonts dans `index.html`)

### 3.4 — Champs mot de passe : toggle "œil" OBLIGATOIRE

**Tout** input de type password DOIT avoir un bouton œil pour basculer la visibilité. Pas d'exception.

Composant de référence à créer dans `src/components/ui/PasswordInput.jsx` :

```jsx
import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export default function PasswordInput({ label, value, onChange, placeholder, ...props }) {
  const [show, setShow] = useState(false)

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-sm font-semibold text-white dark:text-white">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="w-full bg-dark-input dark:bg-dark-input rounded-xl px-4 py-3 pr-12 text-white placeholder-gray-500 focus:ring-2 focus:ring-brand-500 outline-none transition"
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow(s => !s)}
          aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-brand-500 transition"
        >
          {show ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
    </div>
  )
}
```

Règles :
- Icônes `Eye` / `EyeOff` de **lucide-react** (cohérent avec le reste)
- `aria-label` dynamique pour l'accessibilité
- Le focus doit rester sur l'input après le toggle
- Jamais de hack avec `type="text"` permanent

### 3.5 — Toggle Dark / Light mode OBLIGATOIRE

Toute app JavaChrist doit avoir un switch dark/light :
- Bouton dans le header (icône `Sun` / `Moon` de lucide-react)
- Préférence persistée en `localStorage` sous la clé `javachrist-theme`
- Au chargement : lire `localStorage` puis fallback sur `prefers-color-scheme`
- Appliquer la classe `dark` sur `<html>` (pas sur `<body>`)
- Transition douce : ajouter `transition-colors duration-300` sur les éléments concernés

Hook de référence à créer dans `src/hooks/useTheme.js` :

```js
import { useState, useEffect } from 'react'

export function useTheme() {
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'dark'
    const saved = localStorage.getItem('javachrist-theme')
    if (saved) return saved
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    localStorage.setItem('javachrist-theme', theme)
  }, [theme])

  const toggle = () => setTheme(t => (t === 'dark' ? 'light' : 'dark'))

  return { theme, toggle, isDark: theme === 'dark' }
}
```

### Accessibilité (non négociable)
- Tous les boutons interactifs doivent avoir un `aria-label` si pas de texte visible
- Contraste minimum AA (Tailwind helper : éviter `text-gray-400 sur bg-gray-300`)
- Focus visible (`focus:ring-2 focus:ring-brand-500`)
- Tous les inputs ont un `<label>` associé

---

## 4. Structure de dossiers standard

```
project/
├── public/
│   ├── icones/             # favicon de l'app + tailles 16-512 + apple-touch + logo JavaChrist + avatar
│   ├── manifest.webmanifest
│   └── offline.html
├── src/
│   ├── assets/             # images, polices locales
│   ├── components/
│   │   ├── ui/             # Modal, Toast, Button, Input (composants génériques)
│   │   └── ...             # composants métier
│   ├── pages/              # une page = une route
│   ├── hooks/              # hooks custom (useAuth, useSupabase, etc.)
│   ├── lib/                # supabase.js, utils.js
│   ├── services/           # mollie.js, api.js
│   ├── contexts/           # AuthContext, ThemeContext
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css           # uniquement les directives @tailwind
├── supabase/
│   ├── migrations/
│   └── functions/          # Edge Functions (Mollie webhooks, etc.)
├── tailwind.config.js
├── vite.config.js
└── package.json
```

---

## 5. Conventions de code

- **Nommage** :
  - Composants : `PascalCase` (ex: `UserCard.jsx`)
  - Hooks : `camelCase` préfixé `use` (ex: `useAuth.js`)
  - Variables/fonctions : `camelCase`
  - Constantes globales : `UPPER_SNAKE_CASE`
- **Imports** : ordre = libs externes → internes → assets → styles
- **Pas de `any` TypeScript** si TS est utilisé ; types explicites partout
- **Pas de console.log** en production : utiliser `import.meta.env.DEV` comme garde
- **Préférer** les composants courts (< 200 lignes) ; extraire en sous-composants au-delà
- **Toujours** gérer les états de chargement et d'erreur (skeleton, spinner, message d'erreur dans une modale)
- **Async/await** plutôt que `.then()`
- **Destructuring** systématique pour les props

---

## 6. Patterns Supabase

```js
// src/lib/supabase.js — client unique partagé
import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)
```

- Toujours wrapper les appels dans un `try/catch`
- Vérifier `error` retourné par Supabase avant d'utiliser `data`
- Pour l'auth : utiliser `onAuthStateChange` dans un `AuthContext`
- Pour le realtime : se désabonner dans le cleanup du `useEffect`
- RLS policies : toujours `auth.uid() = user_id` minimum

---

## 7. Patterns Mollie

- **Côté client** : appeler une Edge Function Supabase, jamais Mollie directement
- **Côté Edge Function** : utiliser `MOLLIE_API_KEY` depuis les secrets Supabase
- **Webhooks** : créer une fonction `mollie-webhook` qui vérifie la signature, met à jour la table `payments` Supabase, déclenche les actions métier
- **Statuts à gérer** : `paid`, `failed`, `canceled`, `expired`, `pending`
- **Toujours** stocker l'`id` Mollie côté DB pour réconciliation
- Tester avec les clés de test (`test_xxx`) avant les clés live

---

## 8. PWA — checklist obligatoire

- [ ] Manifest avec nom, couleur thème, icônes
- [ ] Service worker enregistré
- [ ] Page offline fonctionnelle
- [ ] Bouton "Installer l'app" custom (pas le prompt navigateur natif)
- [ ] Notification de mise à jour disponible (modale moderne, pas alert)
- [ ] Lighthouse PWA score > 90

---

## 9. Commandes habituelles

```bash
# Dev
npm run dev

# Build
npm run build && npm run preview

# Supabase local
supabase start
supabase db reset
supabase functions serve

# Déployer une Edge Function
supabase functions deploy mollie-webhook

# Lint & format
npm run lint
npm run format

# Tests
npm run test            # Vitest (unit + composants)
npm run test:e2e        # Playwright (E2E)

# Déploiement Vercel
vercel                  # preview
vercel --prod           # production

# Génération du CHANGELOG
npm run release         # standard-version
```

---

## 10. Conformité RGPD & Mentions légales

**Obligatoire pour toute app JavaChrist déployée en production** (loi française + RGPD européen).

### Pages légales à fournir systématiquement
- `/mentions-legales` — éditeur, hébergeur (Vercel), contact, propriété intellectuelle
- `/politique-confidentialite` — données collectées, finalité, durée de conservation, droits utilisateur, contact DPO
- `/cgu` — conditions générales d'utilisation
- `/cgv` — conditions générales de vente (uniquement si paiement Mollie)
- Liens vers ces pages dans le footer de TOUTES les pages

### Bannière cookies
- Modale moderne maison (pas Cookiebot ni Axeptio), cohérente avec le design system
- Affichée au premier visit, choix persisté en `localStorage` clé `javachrist-consent`
- Trois choix : "Tout accepter" / "Refuser" / "Personnaliser"
- Si Plausible seulement → **pas besoin de bannière** (RGPD-friendly), mais afficher une notice discrète "Statistiques anonymes via Plausible"

### Droits utilisateur (à implémenter)
- **Droit d'accès** : page "Mes données" qui affiche tout ce qu'on stocke
- **Droit à l'export** : bouton "Exporter mes données" → JSON ou ZIP chiffré (voir §17)
- **Droit à l'effacement** : bouton "Supprimer mon compte" qui purge toutes les tables liées (cascade Supabase)
- **Droit de rectification** : page profil éditable

### Registre des traitements
- Tenir un fichier `docs/rgpd-traitements.md` listant chaque traitement de données
- Mentionner les sous-traitants : Vercel, Supabase, Resend, Mollie, Plausible

### Lang HTML
- Toujours `<html lang="fr">` (sauf i18n actif)

---

## 11. SEO & Métadonnées

Chaque page doit fournir des meta tags complets via `react-helmet-async` :

```jsx
<Helmet>
  <title>Nom de la page — Nom de l'app</title>
  <meta name="description" content="Description claire en 150-160 caractères." />
  <meta name="author" content="JavaChrist" />
  <link rel="canonical" href="https://app.javachrist.fr/page" />

  {/* Open Graph */}
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Nom de la page" />
  <meta property="og:description" content="Description." />
  <meta property="og:image" content="https://app.javachrist.fr/icones/og-image.png" />
  <meta property="og:url" content="https://app.javachrist.fr/page" />
  <meta property="og:site_name" content="JavaChrist" />
  <meta property="og:locale" content="fr_FR" />

  {/* Twitter */}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="Nom de la page" />
  <meta name="twitter:description" content="Description." />
  <meta name="twitter:image" content="https://app.javachrist.fr/icones/og-image.png" />
</Helmet>
```

- **og-image.png** : 1200×630 par app, dans `/public/icones/`
- **sitemap.xml** : généré au build (script Node ou plugin Vite)
- **robots.txt** : à fournir, avec lien vers le sitemap
- **structured data** (JSON-LD) pour les pages produit / FAQ si pertinent

---

## 12. Sécurité — règles strictes

### Headers HTTP via `vercel.json`
```json
{
  "headers": [{
    "source": "/(.*)",
    "headers": [
      { "key": "X-Frame-Options", "value": "DENY" },
      { "key": "X-Content-Type-Options", "value": "nosniff" },
      { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
      { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" },
      { "key": "Strict-Transport-Security", "value": "max-age=63072000; includeSubDomains; preload" },
      { "key": "Content-Security-Policy", "value": "default-src 'self'; script-src 'self' 'unsafe-inline' https://plausible.io; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://*.supabase.co https://api.mollie.com https://plausible.io" }
    ]
  }]
}
```

### Validation côté serveur avec Zod
Toute Edge Function reçoit du JSON → **toujours** valider avec Zod avant traitement :

```js
import { z } from 'zod'
const PaymentSchema = z.object({
  amount: z.number().positive(),
  description: z.string().min(1).max(255),
  userId: z.string().uuid(),
})
const data = PaymentSchema.parse(await req.json())
```

### 2FA obligatoire pour les apps sensibles
- **KeyBox, MySafeBox** : 2FA TOTP **obligatoire** (forcé à l'inscription)
- Autres apps : 2FA proposé en option dans les paramètres
- Implémentation via Supabase Auth MFA (`supabase.auth.mfa.enroll()`)

### Chiffrement client-side pour KeyBox / MySafeBox
- Les données sensibles (mots de passe, fichiers) sont chiffrées **côté navigateur** avant envoi à Supabase
- Algorithme : **AES-GCM 256 bits** via Web Crypto API
- Clé dérivée du mot de passe maître via **PBKDF2** (100k itérations minimum) ou **Argon2**
- Le serveur ne doit JAMAIS pouvoir lire les données en clair (zéro-knowledge)
- Helper centralisé dans `src/lib/crypto.js`

### Rate limiting
- Activer le rate limiting Supabase Auth (anti-bruteforce login)
- Pour les Edge Functions sensibles : compter les requêtes par IP dans une table `rate_limits` Supabase

### Mot de passe
- Minimum 12 caractères pour KeyBox/MySafeBox, 8 pour les autres apps
- Vérifier la robustesse avec `zxcvbn` (score 3 minimum)
- Afficher un indicateur de force visuel
- Jamais de question de sécurité (pratique obsolète)

### Secrets
- `.env` JAMAIS commité (vérifier `.gitignore`)
- Variables `VITE_*` = exposées au client (uniquement les non-sensibles)
- Tout le reste = côté Edge Function uniquement
- Rotation des clés API tous les 6 mois minimum

---

## 13. Tests & Qualité

### Stack de tests
- **Vitest** + **@testing-library/react** pour les tests unitaires et composants
- **Playwright** pour les tests E2E (login, paiement Mollie, flux critique)
- Couverture minimum : 60% sur le code métier (services, hooks, lib)
- Les composants UI purement visuels n'ont pas besoin de tests

### Pre-commit hooks
- **Husky** + **lint-staged** pour bloquer les commits cassés
- À chaque commit : `eslint --fix` + `prettier --write` sur les fichiers modifiés
- Pre-push : `npm run test` (tests rapides Vitest)

### Configuration ESLint
- Base : `eslint:recommended` + `plugin:react/recommended` + `plugin:react-hooks/recommended`
- Règle stricte : pas de `console.log` en commit (warning uniquement en dev)

### Prettier
- Config partagée : 2 espaces, single quotes, semi-colons OUI, trailing commas
- Fichier `.prettierrc.json` à la racine

---

## 14. Git, versioning & CI/CD

### Conventional Commits OBLIGATOIRES
Format : `<type>(<scope>): <description>`

Types autorisés :
- `feat` : nouvelle fonctionnalité
- `fix` : correction de bug
- `docs` : documentation
- `style` : formatage (sans impact code)
- `refactor` : refactoring sans changement fonctionnel
- `test` : ajout/modif de tests
- `chore` : tâches diverses (deps, config)
- `perf` : amélioration de performance
- `ci` : configuration CI/CD

Exemples :
```
feat(auth): ajout du toggle 2FA dans les paramètres
fix(mollie): corrige la vérification de signature webhook
docs(readme): met à jour les variables d'environnement
```

### Branches
- `main` : production (protégée, PR uniquement)
- `dev` : staging (déploiement preview Vercel auto)
- `feature/<nom>` : branches de dev
- `fix/<nom>` : branches de correctif
- `hotfix/<nom>` : correctifs urgents sur `main`

### Versioning
- **SemVer** : MAJOR.MINOR.PATCH (ex: 1.4.2)
- **CHANGELOG.md** généré automatiquement avec `standard-version`
- Tag Git à chaque release

### CI/CD GitHub Actions
Workflow `.github/workflows/ci.yml` :
- Sur chaque PR : `npm ci` → `lint` → `test` → `build`
- Sur merge `main` : déploiement Vercel prod automatique (Vercel le fait nativement, pas besoin d'Action)

---

## 15. Performance — Lighthouse 90+

Cibles obligatoires sur Lighthouse (mobile et desktop) :
- Performance : **≥ 90**
- Accessibilité : **≥ 95**
- Best Practices : **≥ 95**
- SEO : **≥ 95**
- PWA : **100** (installable + offline + manifest valide)

### Pratiques à appliquer
- **Lazy loading des routes** : `const Dashboard = lazy(() => import('./pages/Dashboard'))`
- **Lazy loading des images** : attribut `loading="lazy"` partout
- **Images en WebP** ou AVIF, avec fallback JPG/PNG ; servir via `<picture>`
- **Préchargement** des fonts critiques (`<link rel="preload" as="font">`)
- **Code splitting** par route automatique avec Vite
- **Compression** Brotli / Gzip activée sur Vercel (par défaut)
- **Skeleton loaders** plutôt que spinners infinis (meilleure perception)
- Éviter les libs lourdes : préférer des helpers maison ou natifs

---

## 16. Internationalisation (i18n)

Setup à prévoir même si l'app démarre en français uniquement :

- **react-i18next** avec namespaces par feature
- Fichiers de trad dans `src/locales/<lang>/<namespace>.json`
- Langue par défaut : `fr`
- Détection auto via `i18next-browser-languagedetector`
- **Toujours** utiliser `t('clé')` plutôt que des strings en dur dans les composants
- Format des dates / nombres via `Intl.DateTimeFormat` et `Intl.NumberFormat` (jamais `toLocaleString` brut)

---

## 17. Export utilisateur (RGPD + UX)

Tout app stockant des données utilisateur doit fournir un **bouton "Exporter mes données"** dans les paramètres.

### Pour les apps standard (TropFlow, etc.)
- Génération d'un fichier **JSON** contenant toutes les données de l'utilisateur
- Téléchargement direct côté client après requête à une Edge Function `export-user-data`

### Pour les apps sensibles (KeyBox, MySafeBox)
- Export en **ZIP chiffré** avec mot de passe maître
- Format JSON à l'intérieur (compatible re-import)
- Mention claire : "Cet export contient vos données chiffrées. Conservez-le dans un endroit sûr."

---

## 18. PWA avancée

### Mode hors-ligne
- Indicateur visuel **bandeau orange en haut** quand l'utilisateur est offline (utiliser `navigator.onLine` + events `online`/`offline`)
- Page `offline.html` fallback avec ton avatar + message sympa
- Cache stratégique : `NetworkFirst` pour API, `CacheFirst` pour assets statiques

### Sync queue (pour TropFlow notamment)
- Les actions effectuées offline (création de note de frais, etc.) sont stockées dans **IndexedDB** via `idb`
- Resynchronisation automatique au retour online via le service worker (Background Sync API)
- Indicateur visuel "X actions en attente de synchro"

### Install prompt
- Bouton custom "Installer l'app" dans le menu, jamais le prompt navigateur natif
- Détecter `beforeinstallprompt` et stocker l'event pour le déclencher au clic

### Notification de mise à jour
- Quand le service worker détecte une nouvelle version : modale moderne "Une nouvelle version est disponible. [Mettre à jour]"
- Jamais de reload automatique sans l'accord de l'utilisateur

---

## 19. Onboarding & pages d'erreur

### Onboarding au premier login
- Mini-tour produit en 3-4 modales pédagogiques
- Persisté en base : table `user_settings.onboarding_completed BOOLEAN`
- Skippable mais relançable depuis "Aide"

### Pages d'erreur custom
- **404** : message sympa avec ton avatar + bouton "Retour à l'accueil"
- **500** : excuses + lien de contact + ID d'erreur (pour le support)
- **offline.html** : message rassurant + check connexion automatique

### Tone of voice
- Toujours bienveillant, jamais culpabilisant
- Pas de jargon technique côté utilisateur final
- Une touche d'humour discrète OK (avatar pouces levés)

---

## 20. Conventions techniques diverses

### Fichiers à fournir à la racine de chaque projet
- `.env.example` — toutes les variables avec valeurs factices et commentaires
- `.nvmrc` — version Node utilisée (au moins 20)
- `.gitignore` — minimum : `node_modules`, `.env*`, `dist`, `.vercel`
- `.prettierrc.json` — config Prettier partagée
- `eslint.config.js` — config ESLint
- `README.md` — getting started + variables d'env + commandes
- `CHANGELOG.md` — généré par standard-version
- `LICENSE` — selon le projet (MIT, propriétaire, etc.)

### `.env.example` standard JavaChrist
```bash
# Supabase
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...

# Mollie (Edge Functions uniquement)
MOLLIE_API_KEY=test_xxx

# Resend (Edge Functions uniquement)
RESEND_API_KEY=re_xxx

# Plausible
VITE_PLAUSIBLE_DOMAIN=app.javachrist.fr

# App
VITE_APP_URL=http://localhost:5173
VITE_CONTACT_EMAIL=contact@javachrist.fr
```

---

## 21. Définition de "terminé"

Avant de me dire "c'est fini", je veux que tu vérifies :

**UI & Design**
1. ✅ Dark mode ET light mode fonctionnels avec toggle persistant
2. ✅ Tous les inputs password ont le toggle œil
3. ✅ Palette `brand` + `dark` / `light` utilisée partout (pas de couleur en dur)
4. ✅ Favicon spécifique à l'app (toutes tailles 16 → 512 + apple-touch)
5. ✅ Logo JavaChrist dans le copyright/footer et page À propos uniquement
6. ✅ Avatar Christian intégré discrètement (footer ou about)
7. ✅ Toutes les icônes UI sont des `lucide-react` (zéro emoji, zéro Font Awesome)
8. ✅ Footer JavaChrist + liens légaux présents

**Code & Qualité**
9. ✅ Le code build sans erreur (`npm run build`)
10. ✅ Pas de `console.log`, pas de `alert()`, pas de `confirm()`
11. ✅ ESLint et Prettier passent
12. ✅ Tests Vitest verts, couverture > 60% sur le code métier
13. ✅ Pre-commit hooks Husky configurés
14. ✅ Conventional commits respectés
15. ✅ États loading/error gérés partout (skeleton, modale erreur)
16. ✅ Responsive testé (mobile-first)

**Sécurité & Conformité**
17. ✅ Variables sensibles dans `.env`, jamais en dur
18. ✅ `.env.example` à jour
19. ✅ RLS activée sur toutes les tables Supabase touchées
20. ✅ Headers de sécurité dans `vercel.json` (CSP, HSTS, etc.)
21. ✅ Validation Zod sur toutes les Edge Functions
22. ✅ 2FA actif si app sensible (KeyBox / MySafeBox)
23. ✅ Chiffrement client-side si données ultra-sensibles (KeyBox / MySafeBox)
24. ✅ Pages légales : mentions, confidentialité, CGU, CGV (si Mollie)
25. ✅ Bouton "Exporter mes données" dans les paramètres
26. ✅ Bouton "Supprimer mon compte" avec cascade

**Performance & PWA**
27. ✅ Lighthouse Performance ≥ 90, Accessibilité ≥ 95, PWA = 100
28. ✅ Lazy loading des routes activé
29. ✅ Images en WebP / AVIF avec fallback
30. ✅ Service worker enregistré + page offline custom
31. ✅ Bouton "Installer l'app" custom

**Documentation & Déploiement**
32. ✅ README à jour (variables, commandes, quickstart)
33. ✅ CHANGELOG.md à jour (`npm run release`)
34. ✅ Déploiement preview Vercel testé sur la PR
35. ✅ Domaines SPF/DKIM configurés pour Resend

---

## 22. Ce que tu NE dois PAS faire

- ❌ Ajouter Stripe, PayPal ou un autre provider de paiement (j'utilise **Mollie**)
- ❌ Ajouter SendGrid, Mailgun, Postmark (j'utilise **Resend**)
- ❌ Ajouter Google Analytics, Mixpanel, Amplitude (j'utilise **Plausible**)
- ❌ Suggérer Netlify, Cloudflare Pages, AWS (je déploie sur **Vercel**)
- ❌ Utiliser Bootstrap, Material UI, Chakra, Ant Design (Tailwind only)
- ❌ Utiliser Font Awesome, Heroicons, Material Icons (lucide-react only)
- ❌ Utiliser Redux (préférer Context + hooks, ou Zustand si vraiment nécessaire)
- ❌ Utiliser `alert()`, `confirm()`, `prompt()`
- ❌ Mettre des emojis colorés dans l'UI rendue
- ❌ Mettre des secrets dans le code client (`VITE_*` = public uniquement)
- ❌ Désactiver la RLS Supabase
- ❌ Stocker des mots de passe ou données ultra-sensibles en clair côté serveur (chiffrement client obligatoire pour KeyBox/MySafeBox)
- ❌ Créer des fichiers CSS séparés (Tailwind classes uniquement)
- ❌ Utiliser Google Fonts en runtime sans `<link rel="preconnect">` (mauvais LCP)
- ❌ Commit sans Conventional Commit
- ❌ Commit sans passer par les hooks Husky
- ❌ Suggérer des outils sans me demander si je veux les ajouter au stack

---

*Fichier maintenu par Christian — JavaChrist*
