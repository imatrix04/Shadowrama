# Shadowrama

Éditeur de diaporamas animés, application de bureau (Electron + React 19 + TypeScript + Vite), fonctionnant hors ligne. L'interface, les commentaires, les messages de commit et la documentation sont en **français**.

## Commandes

L'application vit dans le sous-dossier `Shadowrama/` : lancer toutes les commandes npm depuis là.

```bash
npm run dev     # développement (Vite + Electron, port 5173)
npm test        # tests unitaires (Vitest + jsdom)
npm run check   # types + lint + tests : à passer avant de considérer un travail fini
npm run build   # renderer + process Electron
```

La CI (`.github/workflows/ci.yml`) rejoue types, lint, tests et build.

## Organisation (`Shadowrama/`)

- `electron/` : process principal (`main.ts`), pont `preload.ts`, fichiers (`fileHandlers.ts`), appels IA (`ai.ts`), mises à jour
- `src/blocks/` : types de blocs (`configs/` + `registry/`, déclarés dans `index.ts`)
- `src/ai/` : assistant IA côté interface (prompt, outils, session)
- `src/charts/` : graphiques (récit en étapes, mise en scène pure, matières)
- `src/ultra/` : effets, particules et transitions du mode Ultra Design
- `src/utils/` : logique pure, dont `pptx/` (import et export PowerPoint)
- `src/pages/`, `src/components/`, `src/hooks/` : interface (styles en modules CSS, thèmes dans `src/styles/theme.css`)
- Les tests sont à côté du code (`*.test.ts(x)` dans `src/`)

## Règles à respecter

**Blocs**
- Ajouter un bloc = une config dans `blocks/configs/`, un composant dans `blocks/registry/`, puis les deux entrées dans `blocks/index.ts`. Prévoir aussi les types (`src/types.ts`), l'assistant IA (`ai/tools.ts`) et l'export/import PowerPoint.
- Les champs éditables viennent de la config, pas du projet enregistré : ne pas les dupliquer ailleurs.
- Les champs communs (opacité, rotation) sont dans `COMMON_PROPERTIES`.

**Graphiques et thèmes**
- Chaque thème (`design/themes.ts`) a sa recette de graphique, `chart`, obligatoire et différente des autres (vérifié par `themes.test.ts`). Un nouveau thème la compose avec les matières et les formes de `charts/look.ts`.
- Les couleurs et polices d'un graphique viennent du thème de la diapositive (`SlideThemeContext`), à poser partout où une diapositive est dessinée.
- Données, type, titre et chiffre à retenir se saisissent dans l'atelier (`components/editor/ChartStudio.tsx`) : un champ qui en relève porte `studio: true` dans la config et n'apparaît plus au clic droit.

**Compatibilité des projets `.shma`** (zip : `manifest.json` + `media/`)
- Les anciens fichiers doivent toujours s'ouvrir : nouveaux champs optionnels, et normalisés au chargement (`utils/fileManager.ts`).
- Les effets Ultra sont ignorés en mode simple mais conservés dans le fichier.

**Sécurité**
- Le renderer est sandboxé (`contextIsolation`, pas de `nodeIntegration`) : tout accès système passe par `preload.ts`.
- La clé API ne quitte jamais le process principal ; le consentement à l'envoi y est aussi vérifié ; les adresses des fournisseurs sont figées.
- Aucune ressource distante dans le renderer (CSP dans `vite.config.ts`) : polices et images sont embarquées.
- Ne jamais lire à voix haute, copier ni committer le contenu de `Shadowrama/.env`.

**Assistant IA**
- Chaque outil est une fonction pure `(diapositives, entrée) → (diapositives, résultat)` qui valide tout ce que le modèle envoie.

**Fonctionnalités en bêta** : clé dans `hooks/useFeatures.ts`, ligne dans `pages/Settings.tsx`, désactivées par défaut.

## Versions et publication

- `Shadowrama/changelog.json` est la source unique des notes de version (la plus récente en tête).
- `CHANGELOG.md` et la section « Changelog » du `README.md` racine sont générés par `npm run changelog` : ne pas les éditer à la main.
- Ne pas lancer `release.bat` ni `npm run release` sans demande explicite : ils poussent sur `main`, créent un tag et publient la release que reçoivent les utilisateurs.
