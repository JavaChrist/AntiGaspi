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
- **Premium 2,99 €/mois** (Mollie) : illimité + mode famille + recettes avancées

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
| **Mollie** | Abonnements 2,99 €/mois | [mollie.com](https://mollie.com) |
| **Plausible** | Analytics RGPD-friendly | [plausible.io](https://plausible.io) |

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