# Screenshots PWA / Play Store

Ce dossier contient les captures d'écran référencées dans le manifest
PWA (`vite.config.js → manifest.screenshots`) et utilisées sur le
Google Play Store.

## Fichiers attendus

| Nom | Format | Taille | Usage |
|---|---|---|---|
| `dashboard-mobile.png` | PNG | 1080×1920 | Manifest + Play Store |
| `recipes-mobile.png` | PNG | 1080×1920 | Manifest + Play Store |
| `menus-mobile.png` | PNG | 1080×1920 | Manifest + Play Store |
| `dashboard-desktop.png` | PNG | 1920×1080 | Manifest (form_factor wide) |

Tant que ces fichiers ne sont pas présents, le manifest fonctionne
quand même (les screenshots sont optionnels dans le navigateur), mais
le Play Store les exige avant publication.

## Comment les générer rapidement

1. Ouvre l'app dans Chrome (mode dev tools → device Pixel 7 → 1080×1920).
2. Clique sur l'icône `⋮` dans la toolbar device → **Capture full size screenshot**.
3. Enregistre dans ce dossier avec le nom exact ci-dessus.

Astuce : avant de capturer, ajoute quelques produits dans le frigo pour
que l'écran soit "vivant" plutôt qu'un empty state.

## Page Play Store — autres assets requis

À placer dans la console Google Play (pas dans ce repo) :

- **Icône** : 512×512 PNG, fond opaque (réutilise `/icones/logo-512.png`)
- **Feature graphic** : 1024×500 PNG, bandeau en-tête de la fiche
  Play Store. À créer manuellement (Figma, Canva, ou simple bandeau
  vert avec le logo + slogan "Mangez tout, jetez rien").
