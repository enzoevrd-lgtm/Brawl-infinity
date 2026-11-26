# Notes d'environnement — MANGA AI STUDIO

Ce fichier ne répète pas ce que disent `package.json` et le README : il ne contient que les pièges
rencontrés en faisant tourner le projet.

## Lancement

- Deux processus : client Vite (port 3000) et API Express (port 8000). `npm run dev` les lance ensemble
  (concurrently). Le client proxifie `/api` vers `http://127.0.0.1:8000` (surchargeable par
  `API_PROXY_TARGET`, utilisé par Docker où le service s'appelle `api`).
- Docker : `docker compose -f docker-compose.base44.yml up -d --build`. Un service `deps` installe les
  dépendances dans un volume nommé (`node_modules`) avant le démarrage ; ne lancez pas `npm install` en
  parallèle dans `api` et `web`.
- Les données vivent dans `DATA_DIR` (défaut `./data`, volume `app_data` en Docker) : SQLite
  `manga.db` + `mangas/<id>/*.png` + `characters/<id>.png`.

## Points non évidents

- **Rendu des trames** : un `<pattern>` SVG répété dans chaque case fait exploser le temps de rendu
  (32 s/page mesurées). La trame est donc dessinée comme un chemin de points (`screentone` dans
  `server/render/art.ts`). Ne pas revenir à un motif SVG.
- **Résolution** : les pages sont rastérisées avec `density: 144` → 2480×3508 px (A4 300 dpi). Une page
  procédurale prend ~1 s ; 100 pages ~2 min.
- **Génération asynchrone** : `POST /api/mangas` répond immédiatement ; le client interroge
  `GET /api/mangas/:id` (1,5 s). Le statut et `progress` sont persistés à chaque page.
- **Cohérence des personnages** : la graine (`seed`) et la palette d'un personnage ne changent pas entre
  les pages. Les personnages créés par une génération sont ajoutés à la bibliothèque (réutilisation).
- **Planches de référence** : générées à la création d'un personnage et à la demande si le fichier manque
  (`GET /api/characters/:id/image`).
- **Éditeur** : la géométrie des cases est partagée via `shared/layout.ts` — toute modification doit être
  faite là pour que la surcouche cliquable reste alignée sur l'image.
- **Hôtes Vite** : `vite.config.ts` autorise le suffixe public Base44 et le domaine du bac à sable depuis
  l'environnement (`BASE44_PUBLIC_HOST_SUFFIX`, `BASE44_SANDBOX_HOST_DOMAIN`), sans valeur codée en dur.
  L'API n'a pas de contrôle d'hôte (aucune restriction CORS en dev, origine unique via le proxy).

## Vérification rapide

```bash
curl -s http://localhost:3000/api/health
curl -s -X POST http://localhost:3000/api/mangas \
  -H 'Content-Type: application/json' \
  -d '{"prompt":"Un héros de feu sauve son village des monstres","pageCount":5,"style":"shonen"}'
# puis suivre GET /api/mangas/<id> jusqu'à status=ready
```

Tests : pas de suite automatisée ; `npm run typecheck` couvre client et serveur.
