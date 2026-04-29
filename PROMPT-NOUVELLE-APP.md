# 🚀 Prompt-template : nouvelle application JavaChrist

> **Mode d'emploi**
> 1. Copie ce fichier au début de chaque nouveau projet.
> 2. Remplace toutes les zones `[À REMPLIR]` par les infos de ton app.
> 3. Colle le contenu rempli dans Claude (Cowork ou Claude Code).
> 4. Claude générera le squelette complet en respectant `CLAUDE.md`.

---

## 📋 BRIEF DE PROJET — [À REMPLIR]

### 1. Identité de l'application

- **Nom de l'app** : `[NomDeLApp]` (ex: KeyBox, MySafeBox, TropFlow Pro)
- **Slug technique** : `[nom-de-lapp]` (kebab-case, pour le dossier et le repo)
- **Tagline / sous-titre** : `[Phrase courte décrivant l'app en 1 ligne]`
- **Description longue** : `[2-3 phrases — pour la meta description et le README]`
- **URL de production** : `[https://nom-de-lapp.javachrist.fr]`

### 2. Identité visuelle spécifique

- **Concept du logo** : `[ex: cadenas orange, coffre vert, voiture bleue, ampoule jaune...]`
- **Couleur d'accent principale** : `[hex code, ex: #F97316]`
  > (Si différente de l'orange JavaChrist par défaut. Sinon, écrire "orange JavaChrist par défaut")
- **Mode privilégié au premier lancement** : `[ ] Dark   [ ] Light   [ ] Auto (préférence système)`
- **Ambiance** : `[ex: sécurité/confiance, productivité, sérénité, énergie...]`

### 3. Public cible

- **Utilisateurs visés** : `[ex: particuliers, freelances, salariés EDF, parents...]`
- **Niveau technique attendu** : `[ ] Débutant   [ ] Intermédiaire   [ ] Avancé`
- **Plateforme cible principale** : `[ ] Mobile   [ ] Desktop   [ ] Les deux`

### 4. Fonctionnalités principales (3 à 7 max)

1. `[Fonctionnalité 1 — ex: stocker des mots de passe]`
2. `[Fonctionnalité 2 — ex: générer des mots de passe forts]`
3. `[Fonctionnalité 3 — ex: synchronisation cloud chiffrée]`
4. `[...]`

### 5. Pages / écrans principaux

- [ ] Login / Signup
- [ ] Dashboard (page d'accueil après login)
- [ ] `[Page métier 1]`
- [ ] `[Page métier 2]`
- [ ] Paramètres (profil, sécurité, export, suppression compte)
- [ ] Mentions légales / CGU / Politique confidentialité (RGPD)
- [ ] À propos (avec avatar Christian)
- [ ] 404 / 500 / Offline

### 6. Authentification

- **Méthode** : `[ ] Email + mot de passe   [ ] Magic link   [ ] OAuth Google   [ ] OAuth GitHub`
- **2FA** : `[ ] Obligatoire (app sensible)   [ ] Optionnel   [ ] Pas de 2FA`
- **Gestion des rôles** : `[ ] Pas de rôles   [ ] Admin / User   [ ] Custom : ...]`

### 7. Sensibilité des données

- **Niveau de sensibilité** : `[ ] Standard   [ ] Sensible   [ ] Ultra-sensible (coffre-fort)`
- **Chiffrement client-side requis ?** : `[ ] Oui (AES-GCM + PBKDF2)   [ ] Non`
- **Données traitées** : `[ex: mots de passe, fichiers personnels, données bancaires, notes de frais...]`

### 8. Modèle économique

- **Type** : `[ ] Gratuit   [ ] Freemium   [ ] Payant (Mollie)   [ ] Abonnement (Mollie récurrent)`
- **Plans** (si payant) :
  - `[Nom plan 1 — prix € / mois — fonctionnalités]`
  - `[Nom plan 2 — prix € / mois — fonctionnalités]`

### 9. Emails transactionnels (Resend)

À prévoir :
- [ ] Email de bienvenue
- [ ] Email de confirmation d'inscription
- [ ] Email de réinitialisation de mot de passe
- [ ] Email de confirmation de paiement Mollie
- [ ] `[Autre email custom : ...]`

### 10. Modèle de données Supabase

Tables à créer :

| Table | Colonnes principales | RLS |
|-------|---------------------|-----|
| `[ex: passwords]` | `id, user_id, title, encrypted_data, created_at` | `auth.uid() = user_id` |
| `[...]` | `[...]` | `[...]` |

### 11. Spécificités PWA

- **Mode offline requis** : `[ ] Oui — sync queue obligatoire   [ ] Lecture seule   [ ] Pas critique`
- **Notifications push** : `[ ] Oui   [ ] Non`
- **Couleur thème PWA** (manifest) : `[hex code, généralement = couleur d'accent]`

### 12. Spécifications complémentaires

`[Tout ce qui sort du standard JavaChrist : intégrations tierces, contraintes métier, design particulier, exigences de performance spécifiques, etc.]`

---

## 🎯 CE QUE CLAUDE DOIT PRODUIRE

> Cette section décrit le livrable attendu. Claude doit s'y conformer strictement en respectant **toutes les règles du CLAUDE.md**.

### Étape 1 — Confirmation du brief
Avant de générer quoi que ce soit, Claude doit :
1. Récapituler en 5-6 lignes ce qu'il a compris du projet
2. Lister les ambiguïtés / points à clarifier (s'il y en a)
3. Attendre validation avant de coder

### Étape 2 — Génération du squelette

Créer la structure suivante dans `/[nom-de-lapp]/` :

```
[nom-de-lapp]/
├── public/
│   ├── icones/
│   │   ├── favicon.ico                  ← à générer ou placeholder
│   │   ├── logo-{16,32,48,64,96,128,256,512}.png
│   │   ├── apple-touch-icon.png
│   │   ├── apple-touch-icon-3d.png
│   │   ├── logo-javachrist.svg          ← à copier si dispo
│   │   ├── avatar-christian.png         ← à copier si dispo
│   │   └── og-image.png                 ← 1200×630
│   ├── manifest.webmanifest
│   ├── offline.html
│   └── robots.txt
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── ui/
│   │   │   ├── Button.jsx
│   │   │   ├── Modal.jsx
│   │   │   ├── ConfirmDialog.jsx
│   │   │   ├── Toast.jsx                ← wrapper sonner
│   │   │   ├── PasswordInput.jsx        ← avec toggle œil
│   │   │   ├── Input.jsx
│   │   │   └── ThemeToggle.jsx          ← Sun/Moon
│   │   ├── layout/
│   │   │   ├── Header.jsx
│   │   │   ├── Footer.jsx               ← avec logo JavaChrist + avatar
│   │   │   └── Layout.jsx
│   │   └── CookieBanner.jsx             ← maison, RGPD
│   ├── pages/
│   │   ├── Login.jsx                    ← style KeyBox
│   │   ├── Signup.jsx
│   │   ├── Dashboard.jsx
│   │   ├── Settings.jsx                 ← avec export + suppression compte
│   │   ├── About.jsx                    ← avec avatar
│   │   ├── MentionsLegales.jsx
│   │   ├── PolitiqueConfidentialite.jsx
│   │   ├── CGU.jsx
│   │   ├── NotFound.jsx
│   │   └── [pages métier...]
│   ├── hooks/
│   │   ├── useAuth.js
│   │   ├── useTheme.js                  ← localStorage javachrist-theme
│   │   ├── useOnlineStatus.js
│   │   └── [hooks métier...]
│   ├── lib/
│   │   ├── supabase.js
│   │   ├── crypto.js                    ← si chiffrement client-side
│   │   └── utils.js
│   ├── services/
│   │   ├── mollie.js                    ← si paiement
│   │   └── api.js
│   ├── contexts/
│   │   ├── AuthContext.jsx
│   │   └── ThemeContext.jsx
│   ├── locales/
│   │   └── fr/                          ← i18n prêt
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css                        ← uniquement @tailwind directives
├── supabase/
│   ├── migrations/
│   │   └── 0001_initial_schema.sql
│   └── functions/
│       ├── _shared/
│       │   └── emails/                  ← templates Resend HTML
│       ├── send-email/
│       ├── export-user-data/
│       ├── delete-user-account/
│       └── [mollie-* si paiement]
├── tests/
│   ├── unit/
│   └── e2e/
├── .github/
│   └── workflows/
│       └── ci.yml
├── .env.example                         ← rempli avec les variables JavaChrist
├── .nvmrc
├── .gitignore
├── .prettierrc.json
├── eslint.config.js
├── vercel.json                          ← headers sécurité
├── tailwind.config.js                   ← palette JavaChrist
├── postcss.config.js
├── vite.config.js                       ← + vite-plugin-pwa
├── playwright.config.js
├── vitest.config.js
├── package.json
├── README.md
├── CHANGELOG.md
├── CLAUDE.md                            ← copie du référentiel JavaChrist
└── LICENSE
```

### Étape 3 — Configuration de base

Claude doit pré-remplir :
- `tailwind.config.js` avec la palette JavaChrist (orange + dark + light)
- `vercel.json` avec les headers de sécurité (CSP, HSTS, etc.)
- `vite.config.js` avec le plugin PWA configuré
- `manifest.webmanifest` avec nom, couleur d'accent, icônes
- `index.html` avec tous les `<link rel="icon">` (16 → 512 + apple-touch)
- `.env.example` avec les variables JavaChrist standard
- `package.json` avec toutes les deps nécessaires
- Un README clair avec quickstart

### Étape 4 — Composants UI prêts

Tous les composants `src/components/ui/*` doivent être **fonctionnels** dès la génération, pas de placeholders. Claude doit également câbler :
- `<ThemeToggle />` dans le `<Header />`
- `<Footer />` avec logo JavaChrist + avatar + liens légaux
- `<CookieBanner />` activé conditionnellement
- `<Toaster />` (sonner) au niveau de `<App />`
- `<AuthProvider />` et `<ThemeProvider />` au niveau de `<App />`

### Étape 5 — Page de login style KeyBox

Implémenter une page de login dans le style **KeyBox** : fond très sombre, card centrée arrondie, inputs sombres profonds, bouton orange, lien "Créer un compte" en orange. Avec `<PasswordInput />` (toggle œil).

### Étape 6 — Schéma Supabase

Générer la migration SQL `0001_initial_schema.sql` qui crée :
- Les tables listées dans le brief (§10)
- Les politiques RLS (`auth.uid() = user_id`)
- Les triggers `updated_at` automatiques
- Une table `user_settings` (theme, onboarding_completed, etc.)

### Étape 7 — Edge Functions de base

Créer ces Edge Functions Supabase :
- `send-email` (wrapper Resend, factorise tous les envois)
- `export-user-data` (RGPD)
- `delete-user-account` (RGPD, cascade)
- `mollie-create-payment` + `mollie-webhook` (si paiement)

Avec validation **Zod** sur toutes les entrées.

### Étape 8 — Tests minimum

- Au moins 1 test Vitest par hook custom
- Au moins 1 test E2E Playwright pour le flow login → dashboard
- Au moins 1 test E2E pour le flow paiement Mollie (si applicable)

### Étape 9 — Documentation

- README avec : présentation, prérequis, installation, variables d'env, commandes utiles, déploiement
- CHANGELOG.md initialisé
- Section "Sécurité" dans le README si app sensible (mention du chiffrement client-side)

### Étape 10 — Checklist finale

Avant de me dire "c'est terminé", Claude doit cocher toutes les cases de la **§21 Definition of Done** du `CLAUDE.md`. Si une case n'est pas cochable, le signaler explicitement.

---

## 🎨 Rappel des règles non négociables (extrait du CLAUDE.md)

- **Stack** : React + Vite + Tailwind + Supabase + Mollie + Resend + Vercel + Plausible
- **UI** : pas de `alert/confirm/prompt`, modales modernes uniquement
- **Icônes** : lucide-react UNIQUEMENT, zéro emoji coloré dans l'UI
- **Mots de passe** : toggle œil **systématique**
- **Thèmes** : dark + light **toujours**, persistés en `localStorage`
- **Logo JavaChrist** : copyright et page À propos UNIQUEMENT (pas en favicon)
- **Avatar Christian** : intégration discrète (footer, 404, about)
- **Conventional Commits** : obligatoire
- **RGPD** : pages légales + export + suppression compte obligatoires
- **Sécurité** : RLS Supabase activée, validation Zod, headers `vercel.json`, 2FA si sensible
- **Performance** : Lighthouse 90+ visé

---

*Template maintenu par Christian — JavaChrist*
