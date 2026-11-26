# MANGA AI STUDIO

**Votre manga, écrit et dessiné à partir d’une phrase.**

MANGA AI STUDIO est une application web complète (React + TypeScript + Node/SQLite) qui transforme une
description en manga : scénario cohérent, chapitres, personnages constants, cases, bulles, couverture, puis
édition page par page et export **PNG / JPG / PDF / ZIP**.

Le projet est gratuit, open source et fonctionne **sans clé API** : les moteurs par défaut sont locaux.

---

## 1. Ce que fait réellement l’application

| Domaine | Réalisé par | Détail |
| --- | --- | --- |
| Scénario, chapitres, dialogues | **Moteur hors-ligne intégré** (par défaut) ou **LLM local** (Ollama / API compatible OpenAI) | Le moteur hors-ligne est un générateur structuré : arcs narratifs, motifs (feu, monstres, sabre, cyber…), gabarits de scènes et répliques, PRNG déterministe. Ce n’est **pas** un modèle de langage. |
| Dessin des cases | **Rendu procédural local** (par défaut) ou **Stable Diffusion WebUI local** | Le rendu procédural dessine réellement des images SVG/PNG (personnages, décors, effets, trames). Ce n’est **pas** un modèle de diffusion. Quand un serveur Stable Diffusion est configuré, ce sont les images du modèle qui sont intégrées dans les cases. |
| Cohérence des personnages | Référence visuelle persistée | Chaque personnage a prénom, nom, apparence, coiffure, tenue, personnalité, pouvoirs, palette et graine de rendu. La même graine + la même palette = le même visage et les mêmes vêtements sur toutes les pages. Avec Stable Diffusion, la graine et la description détaillée du personnage sont injectées dans chaque prompt. |
| Export | Serveur + navigateur | Pages PNG générées côté serveur, conversion JPG dans le navigateur, PDF (jsPDF) et ZIP (JSZip) assemblés côté client. |

> **Transparence** : aucun crédit gratuit n’est inventé, aucune image n’est « simulée ». L’interface indique pour
> chaque manga quel moteur a écrit le scénario (`engineText`) et quel moteur a dessiné les cases (`engineImage`).
> Sans moteur externe, tout fonctionne : rendu procédural + moteur hors-ligne.

---

## 2. Architecture

```
.
├── index.html
├── package.json
├── vite.config.ts            # dev server (port 3000) + proxy /api -> :8000
├── docker-compose.base44.yml # environnement de dev conteneurisé
├── shared/                   # code partagé client + serveur
│   ├── types.ts              # types Manga, Page, Panel, Bubble, Character…
│   └── layout.ts             # géométrie des planches (identique serveur/éditeur)
├── src/                      # client React + TypeScript
│   ├── App.tsx               # routes
│   ├── styles.css            # design system (noir / blanc / violet / bleu)
│   ├── components/Layout.tsx
│   ├── lib/api.ts            # client HTTP typé
│   ├── lib/export.ts         # PDF, ZIP, PNG, JPG
│   └── pages/
│       ├── Home.tsx          # accueil
│       ├── Create.tsx        # création + suivi de génération
│       ├── MyMangas.tsx      # mes mangas
│       ├── Characters.tsx    # bibliothèque de personnages
│       ├── Editor.tsx        # éditeur de pages
│       └── Settings.tsx      # moteurs IA
└── server/                   # API Express + TypeScript
    ├── index.ts              # routes HTTP
    ├── db.ts                 # SQLite (better-sqlite3), stockage images
    ├── repo.ts               # persistance mangas / personnages
    ├── settings.ts           # réglages des moteurs
    ├── generator.ts          # pipeline de génération (scénario → planches)
    ├── engines/
    │   ├── story.ts          # choix du moteur de texte
    │   ├── offlineStory.ts   # moteur hors-ligne (arcs, beats, dialogues)
    │   ├── llmStory.ts       # client LLM local (Ollama / OpenAI-compatible)
    │   ├── image.ts          # client Stable Diffusion / API images
    │   └── script.ts         # types du scénario
    └── render/
        ├── art.ts            # dessin des personnages, décors, effets, trames
        ├── page.ts           # composition des planches + bulles
        └── index.ts          # rastérisation PNG (sharp) + planche de référence
```

**Flux de génération**

1. `POST /api/mangas` crée un manga (`draft`) et lance la génération en tâche de fond.
2. Le moteur de texte produit un scénario structuré (titre, synopsis, personnages, chapitres, pages, cases, dialogues).
3. Les personnages sont créés ou réutilisés depuis la bibliothèque (référence visuelle conservée).
4. Chaque page est composée en SVG (décors, personnages, effets, bulles) puis rastérisée en PNG (sharp).
5. La couverture est dessinée, le statut passe à `ready`, la progression est suivie par le client (polling).

**Base de données** : SQLite (`data/manga.db`), images dans `data/mangas/<id>/`. Aucune donnée ne quitte la machine.

---

## 3. Installation et lancement

### Option A — Localement dans VS Code (recommandé)

Prérequis : **Node.js 20+** (22 conseillé) et npm.

```bash
# 1. Installer les dépendances
npm install

# 2. (optionnel) copier la configuration
cp .env.example .env

# 3. Lancer le client (port 3000) et l'API (port 8000) ensemble
npm run dev
```

Ouvrez <http://localhost:3000>.

Autres commandes :

```bash
npm run dev:web      # client seul (Vite)
npm run dev:api      # API seule (tsx watch)
npm run build        # vérification TypeScript + build client
npm run typecheck    # vérification des types client et serveur
npm run start:api    # API sans rechargement (production locale)
```

En production locale, `npm run build` puis `npm run start:api` : l’API sert aussi le client compilé
(`dist/`) sur <http://localhost:8000>.

### Option B — Docker Compose

```bash
docker compose -f docker-compose.base44.yml up -d --build
```

- Client : <http://localhost:3000> (rechargement à chaud)
- API : <http://localhost:8000>
- Données : volume `app_data` (SQLite + images)

Le compose monte le code source dans les conteneurs (aucune image préconstruite) : les modifications sont
visibles immédiatement.

---

## 4. Installer un moteur IA local (optionnel)

L’application fonctionne sans ces moteurs. Ils améliorent la qualité du scénario et des illustrations.

### 4.1 Scénario — Ollama (gratuit, open source)

```bash
# https://ollama.com/download
ollama pull llama3.2      # ~2 Go, tourne sans GPU (7B quantifié : 8 Go de RAM conseillés)
ollama serve              # http://127.0.0.1:11434
```

Puis dans **Paramètres** : moteur `Ollama`, URL `http://127.0.0.1:11434`, modèle `llama3.2`.
Tout serveur compatible OpenAI (LM Studio, llama.cpp `server`, vLLM) fonctionne aussi via les champs
« URL compatible OpenAI ».

> Sous Docker, remplacez `127.0.0.1` par `host.docker.internal` pour joindre Ollama installé sur votre machine.

### 4.2 Images — Stable Diffusion WebUI (gratuit, open source)

```bash
# https://github.com/AUTOMATIC1111/stable-diffusion-webui
./webui.sh --api --listen          # http://127.0.0.1:7860
# modèles : https://civitai.com (SD 1.5 ou SDXL, licences à vérifier)
```

Dans **Paramètres** : moteur `Stable Diffusion WebUI`, URL `http://127.0.0.1:7860`, puis « Tester ».

**Matériel** : SD 1.5 demande ~6 Go de VRAM (ou un CPU, très lent) ; SDXL ~10 Go. Sans GPU, gardez le
rendu procédural (instantané, gratuit, aucune installation).

---

## 5. Guide d’utilisation

1. **Accueil** — présentation du studio.
2. **Créer un manga** — décrivez l’histoire, choisissez 5 / 10 / 20 / 30 / 50 / 100 pages, un style
   (noir & blanc, couleur, shonen, shojo, seinen, anime, fantastique, futuriste, humoristique), les
   personnages de la bibliothèque (facultatif) et les moteurs.
3. La génération affiche sa progression page par page, puis ouvre l’éditeur.
4. **Éditeur** :
   - cliquez sur une case pour modifier son décor, son effet, son cadrage, son émotion et ses personnages ;
   - éditez les bulles (type, personnage, texte, position) et **faites-les glisser** sur la planche ;
   - ajoutez / supprimez des cases, changez le découpage ;
   - réorganisez les pages (↑ / ↓) ;
   - **Régénérer cette case** (nouvelle graine, ou nouvelle image Stable Diffusion) ;
   - **Enregistrer et redessiner** pour reconstruire la planche.
5. **Bibliothèque de personnages** — créez un personnage (apparence, coiffure, tenue, pouvoirs, palette) :
   une planche de référence est dessinée et réutilisée dans tous les mangas.
6. **Mes mangas** — ouvrez, exportez en PDF ou ZIP, supprimez.
7. **Paramètres** — moteurs, URL, modèles, test de disponibilité.

### Export

- **Page PNG** / **Page JPG** depuis l’éditeur ;
- **Manga PDF** (A4, une page par planche) ;
- **Archive ZIP** (toutes les planches + `manga.txt` avec le synopsis et les moteurs utilisés).

---

## 6. API HTTP

| Méthode | Route | Description |
| --- | --- | --- |
| GET | `/api/health` | état du service |
| GET / POST | `/api/characters` | lister / créer-modifier un personnage |
| GET | `/api/characters/:id/image` | planche de référence (générée à la demande) |
| DELETE | `/api/characters/:id` | supprimer |
| GET / POST | `/api/mangas` | lister / créer et lancer la génération |
| GET / PUT / DELETE | `/api/mangas/:id` | lire / mettre à jour (pages, titre…) / supprimer |
| POST | `/api/mangas/:id/generate` | relancer la génération |
| POST | `/api/mangas/:id/pages/:pageId/render` | redessiner une page |
| POST | `/api/mangas/:id/pages/:pageId/panels/:panelId/regenerate` | régénérer une case |
| GET | `/api/mangas/:id/files/:file` | image de page ou couverture |
| GET / PUT | `/api/settings` | réglages des moteurs |
| GET | `/api/engines/status` | disponibilité Ollama / Stable Diffusion |

---

## 7. Dépannage

| Symptôme | Cause / solution |
| --- | --- |
| « Serveur LLM injoignable » | Ollama n’est pas lancé (`ollama serve`) ou l’URL est fausse. Le moteur hors-ligne prend le relais. |
| « Moteur de diffusion indisponible » | Stable Diffusion doit être lancé avec `--api`. Le rendu procédural est utilisé en attendant. |
| Génération lente en 100 pages | Chaque page est dessinée et écrite sur disque ; comptez ~1 s par page en procédural, plusieurs minutes avec Stable Diffusion. |
| `better-sqlite3` ne s’installe pas | Utilisez Node 20/22 et `npm rebuild better-sqlite3`. |
| Images absentes | Vérifiez que `data/` est accessible en écriture (ou `DATA_DIR`). |

---

## 8. Licence et philosophie

- Code : libre d’utilisation et de modification (ajoutez votre licence préférée, par ex. MIT).
- Moteurs : Ollama et Stable Diffusion sont open source ; vérifiez la licence de chaque **modèle**
  téléchargé (SD 1.5 CreativeML OpenRAIL-M, Llama 3 communauté, etc.).
- Vie privée : scénarios, personnages et images restent sur votre machine ; aucun compte, aucun envoi
  vers un service tiers.
