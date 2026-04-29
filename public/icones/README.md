# Icônes — à compléter par projet

Ce dossier doit contenir, pour chaque application JavaChrist :

```
favicon.ico
logo-16.png
logo-32.png
logo-48.png
logo-64.png
logo-96.png
logo-128.png
logo-192.png    ← requis par le manifest PWA
logo-256.png
logo-512.png    ← requis par le manifest PWA
apple-touch-icon.png        (180×180)
apple-touch-icon-3d.png     (180×180, version 3D iOS)
og-image.png                (1200×630, pour Open Graph)
logo-javachrist.svg         ← partagé entre toutes les apps
avatar-christian.png        ← partagé entre toutes les apps
```

## Génération des tailles

Astuce : partir d'un SVG ou PNG 1024×1024 et utiliser un outil comme :
- https://realfavicongenerator.net/ (gratuit, génère toutes les tailles)
- ImageMagick : `convert logo.png -resize 16x16 logo-16.png` (à répéter)
- Le script `npm run icons` (à créer si besoin) avec `sharp`

Le `logo-javachrist.svg` et `avatar-christian.png` sont fournis par défaut
dans le starter et ne doivent PAS être remplacés (signature de marque).
