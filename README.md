# Shadowrama

Éditeur de diaporamas animés, construit comme une page web plutôt que comme un
fichier figé : blocs libres, mise en page en glisser-déposer, transitions et
animations d'entrée. Application de bureau (Electron + React + Vite).

## Démarrage

```bash
npm install
npm run dev       # mode développement (hot reload)
npm run build     # build de production (renderer + process Electron)
npm run dist      # build + packaging installateur (electron-builder)
```

## Vérifications

```bash
npm test          # tests unitaires (vitest)
npm run check     # types + lint + tests, comme l'intégration continue
```

Les tests couvrent la logique qui ne se voit pas à l'œil : historique
d'édition, presse-papiers, lecture d'un `.shma`, cycle de vie des médias. Ils
tournent sans DOM Electron et s'exécutent en quelques secondes. Le workflow
`.github/workflows/ci.yml` rejoue types, lint, tests et build à chaque
poussée.

## Format de projet

Un projet Shadowrama est un fichier `.shma` : une archive zip contenant
`manifest.json` (diapositives et blocs) et un dossier `media/` (images
embarquées en base64).

## Changelog

Dernière version : **1.4.0** (2026-12-26).

**Quatorze thèmes** — Une nouvelle galerie Thèmes habille tout le diaporama d'un clic : couleurs, polices, fond, transitions et mouvements. Minuit, Aurore, Braise, Océan, Prestige, Néon, Forêt, Tableau noir, Studio, Clarté, Papier ancien, Pastel, Solaire et Éditorial, plus un choix « Aucun » pour revenir à l'aspect par défaut. Elle s'utilise sans l'assistant IA.

**Un assistant qui soigne la mise en page** — Choisissez un style, Sobre, Dynamique ou Spectaculaire : l'assistant s'appuie sur les thèmes et sur dix-sept modèles de diapositives, puis relit la présentation pour repérer les défauts de mise en page. Les actions d'une demande sont réunies dans un bloc repliable, pour une conversation plus lisible. Le style Spectaculaire active le mode Ultra Design.

**Bloc Icône** — 82 icônes avec recherche, et 7 traits dessinés à la main : soulignement, vague, surlignage, cercle, cadre, flèche… Couleur et épaisseur se règlent au clic droit. Le bloc ne demande pas le mode Ultra Design.

> **✦ Morphing et nouvelles transitions** *(Ultra Design)*
>
> Avec le morphing, les éléments communs à deux diapositives glissent et se transforment de l'une à l'autre. S'y ajoutent cinq transitions : Iris, Rideau, Mosaïque, Cube et Volet de couleur.

> **✦ Accents et fonds vivants** *(Ultra Design)*
>
> Les accents attirent l'œil sur un bloc déjà en place : pulsation, reflet, balancement, zoom lent… Les fonds vivants animent la diapositive : aurore, vagues, rayons ou grille en perspective.

> **✦ Des particules qui forment des mots** *(Ultra Design)*
>
> Les particules peuvent se rassembler en un mot ou une icône, et la souris les écarte ou les attire. Elles gagnent aussi de la profondeur, des traînées, une éclosion à l'arrivée et la possibilité de s'effacer derrière les textes. Les ambiances lumineuses sont nettement plus fluides.

### Nouveautés
- Galerie de quatorze thèmes, enregistrés dans le projet, avec un choix « Aucun ».
- Bloc Icône : 82 icônes (issues de Lucide) et 7 traits dessinés, exportés en image dans PowerPoint.
- Assistant IA : styles Sobre, Dynamique et Spectaculaire, dix-sept modèles de diapositives et contrôle de la mise en page.
- Assistant IA : il peut régler les dégradés animés, l'image de fond, la durée d'une diapositive et les particules, et placer des icônes.
- Assistant IA : Meta (Muse) s'ajoute aux fournisseurs Anthropic et OpenAI.
- Transitions Morphing, Iris, Rideau, Mosaïque, Cube et Volet de couleur (mode Ultra Design), converties en transitions PowerPoint équivalentes à l'export.
- Entrées et sorties par masque, en 3D et avec parasites, avec côté et intensité réglables (mode Ultra Design).
- Entrées « Tracé », qui dessine une icône trait par trait, et « Compteur », qui fait défiler un nombre jusqu'à sa valeur (mode Ultra Design).
- Accents : huit mouvements à jouer une fois ou en boucle sur un bloc en place (mode Ultra Design).
- Fonds vivants : aurore, vagues, rayons et grille en perspective (mode Ultra Design).
- Particules : profondeur, éclosion, traînées, effacement derrière les textes, formation d'un mot ou d'une icône, ambiances Comètes et Profondeur (mode Ultra Design).

### Améliorations
- Particules lumineuses beaucoup plus fluides : le halo n'est plus recalculé à chaque image.
- Assistant IA : actions regroupées dans un bloc repliable, réponses plus longues possibles et message clair quand le modèle refuse une demande.
- Assistant IA : Claude Sonnet 5.6 est le modèle proposé par défaut pour Anthropic.
- Les anciens projets s'ouvrent comme avant. En revanche, un projet contenant des icônes perd ces icônes s'il est ouvert puis réenregistré avec une version antérieure à la 1.4.0.

### Corrections
- La durée d'affichage d'une diapositive était perdue à la réouverture d'un projet.
- Les animations lettre par lettre pouvaient couper un mot en fin de ligne.
- Le bas de certaines lettres était rogné sur les textes en dégradé.

Historique complet : [CHANGELOG.md](CHANGELOG.md).
