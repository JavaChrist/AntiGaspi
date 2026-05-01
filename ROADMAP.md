# Roadmap AntiGaspi

> Backlog d'idées pour les prochaines itérations.
> Légende effort : `XS` < 1 h, `S` 1-3 h, `M` 1/2-1 j, `L` 1-2 j, `XL` plusieurs jours.
> Légende impact : 1 = nice-to-have, 5 = critique pour la croissance.

État au 1ᵉʳ mai 2026 — version 0.2.0 livrée en production sur
[antigaspi.javachrist.fr](https://antigaspi.javachrist.fr).

---

## Phase 1 — Recommandation prioritaire (à attaquer en premier)

L'ordre est volontaire : chaque étape débloque la suivante.

| # | Feature | Effort | Impact | Note |
|---|---|---|---|---|
| ~~1~~ | ~~Landing page publique (au lieu d'arriver direct sur Login)~~ ✅ Livrée | M | 5 | Pré-requis pour toute campagne d'acquisition |
| ~~2~~ | ~~Scan ticket de caisse (OCR) → ajout en lot~~ ✅ Livré (Mistral Pixtral, 1 scan/mois Free, illimité Premium) | L | 5 | Lève le frein #1 à l'adoption (saisie manuelle) |
| ~~3~~ | ~~Plan de menus de la semaine (5-7 dîners + liste de courses auto)~~ ✅ Livré (7 dîners, 1 plan/mois Free, illimité Premium) | L | 5 | Killer feature, justifie le Premium |
| ~~4~~ | ~~Notifications push Web pour produits urgents~~ ✅ Livré (opt-in Settings, branchée sur le cron quotidien après l'email, web-push + VAPID, purge auto des endpoints morts) | M | 4 | Rétention sans email |
| ~~5~~ | ~~Programme de parrainage (code + 1 mois Premium offert × 2)~~ ✅ Livré (modèle "on payment" : 1 mois offert au parrain quand le filleul passe Premium ; lien `?ref=`, page `/parrainage`, sub gift) | M | 4 | Croissance virale |
| ~~6~~ | ~~Sentry (monitoring erreurs prod, free tier)~~ ✅ Livré (auto-désactivé sans DSN, tree-shaké du bundle) | S | 4 | On apprend les bugs avant les utilisateurs |
| ~~7~~ | ~~PWA sur Play Store via PWA Builder (TWA)~~ ✅ Préparé côté code (manifest enrichi, assetlinks.json placeholder, vercel.json content-type, doc Bubblewrap complète dans README) — il reste à publier manuellement (compte Play 25 $ + screenshots + Bubblewrap CLI) | S | 4 | Distribution + crédibilité |

---

## Phase 2 — Quick wins UX (à intercaler entre les gros chantiers)

| Idée | Effort | Impact |
|---|---|---|
| Swipe gauche/droite sur `ProductCard` (← jeter, → consommer) | S | 4 |
| Recherche / filtre dans le frigo (search + filtre catégorie) | S | 3 |
| Confetti milestones (1ᵉʳ kg, 10 €, 100 produits) via `canvas-confetti` | XS | 2 |
| Empty states illustrés (frigo vide, pas de recettes, pas de stats) | S | 3 |
| Pull-to-refresh sur Dashboard / Courses / Recettes | S | 3 |
| Page « Mon impact » partagable (image PNG générée) | M | 4 |
| Animations Framer Motion sur les transitions de page | M | 2 |
| Mode présentation full-screen frigo (à montrer au reste de la famille) | S | 1 |
| Toast unifié de retour online (rejoue les actions en attente) | M | 2 |

---

## Phase 3 — Features qui changent l'app

| Idée | Effort | Impact |
|---|---|---|
| Suggestions de recettes proactives (banner si ≥ 3 produits urgents) | S | 4 |
| Mode « vide-frigo vacances » (3-4 jours de menus avec ce qui reste) | M | 4 |
| Achievements / badges (page profil) | M | 3 |
| Historique de gaspillage par catégorie + conseils ciblés | M | 3 |
| Apport nutritionnel par recette (Nutri-Score, calories) — déjà dispo via OFF | M | 2 |
| Partage de recette par lien public (preview OG) | M | 3 |
| Commandes vocales (« j'ai mangé un yaourt ») via Web Speech API | L | 2 |
| Reconnaissance image produit (caméra → IA → produit identifié) | XL | 3 |
| Suggestion d'achats anti-gaspi (« acheter en plus petit format ») | L | 2 |

---

## Phase 4 — Croissance & marketing

| Idée | Effort | Impact |
|---|---|---|
| Page pricing comparatif Free vs Premium détaillée | S | 4 |
| OG image dynamique par page (`@vercel/og`) | S | 3 |
| Sitemap.xml + robots.txt + JSON-LD sur pages publiques | XS | 3 |
| Blog SEO : 5-10 articles « Que faire avec X qui périme ? » | XL | 5 (long terme) |
| Newsletter mensuelle automatique (récap kg sauvés, recettes du mois) | M | 3 |
| Lancement Product Hunt + r/zerowaste | M (préparation) | 4 (pic court) |
| Témoignages / reviews utilisateurs sur la landing | S | 3 |
| Widget iOS / Android (3 produits les plus urgents) | XL | 2 |
| Intégrations IFTTT / Zapier (« si DLC < 3 j → ajouter à Trello ») | L | 1 |

---

## Phase 5 — Qualité & dette technique

| Idée | Effort | Impact |
|---|---|---|
| Tests E2E Playwright : signup → ajout → recette → paiement | L | 4 |
| Couverture tests > 60 % (`useShoppingList`, `useStats`, `useHousehold`, services) | M | 3 |
| Lighthouse CI dans GitHub Actions (bloque les régressions perf) | S | 3 |
| Migration progressive vers TypeScript (commencer par `lib/` puis `services/`) | XL | 4 |
| Backup BDD Supabase périodique + dump local | S | 4 |
| Status page publique (StatusPage / Instatus) | S | 1 |
| Internationalisation `react-i18next` (anglais + espagnol après le français) | L | 3 |
| README projet à jour (quickstart, env, architecture) | S | 2 |
| Documentation technique (`/docs/architecture.md`, `/docs/decisions.md`) | M | 2 |

---

## Idées en cogitation (à valider avant de prioriser)

- Mode « tour du frigo » hebdomadaire : checklist guidée le dimanche soir
- Communauté : partager ses recettes anti-gaspi avec les autres utilisateurs
- Marketplace local : « j'ai trop de courgettes, qui veut ? » entre voisins
- Intégration Yuka / OpenFoodFacts pour scoring santé enrichi
- Mode « cuisinier débutant » : recettes < 30 min, < 5 ingrédients
- Coach budget : « tu as économisé X € depuis ton inscription »
- Export PDF des recettes (pour avoir une vraie recette imprimable)
- Synchronisation Google Calendar (DLC bloquantes ou repas planifiés)
- API publique pour intégrer AntiGaspi à d'autres outils (cuisine connectée…)
- Partenariat avec une enseigne (carte fidélité = ajout auto des courses)

---

## Choix produit à trancher (pas urgents)

- **Modèle économique** : rester à 4,99 €/mois ou ajouter 49,90 €/an avec remise ?
- **Mode famille** : limiter à 4 membres ou rester illimité ?
- **Recettes IA** : passer à Mistral Large pour les Premium (qualité supérieure) ?
- **Stockage images produit** : continuer OpenFoodFacts CDN ou migrer vers Supabase Storage (coût) ?
- **Onboarding** : forcer le scan d'au moins 1 produit avant l'arrivée sur le dashboard ?
- **Open source** : libérer le projet (sans les Edge Functions) sur GitHub ? Bon pour la marque JavaChrist
