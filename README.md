# ChrystMaze: Find the Way. Escape the Maze

Version web jouable dans le navigateur du projet Python/Pygame **Jeu du Labyrinthe à bulles**.

## Fonctionnalités

- **Génération procédurale de labyrinthes vérifiés** (algorithme DFS reproductible + contrôle automatique BFS garantissant que la sortie et toutes les bulles sont accessibles à chaque niveau).
- **7 personnages jouables** avec bonus passif **et pouvoir actif unique (`F` ou `Shift`)** :
  - **Sorcier** : halo lumineux +45 px · *Flash solaire* (révèle une large zone)
  - **Archer** : cadence rapide · *Flèche perforante* (traverse les murs, 2 dégâts)
  - **Mercenaire** : vitesse +18 % · *Dash éclair* (bond rapide avec invincibilité)
  - **Sorcière** : tirs givrants · *Onde de givre* (gèle et blesse autour d'elle)
  - **Robot** : 4 PV & bouclier rapide · *Impulsion* (réactive le bouclier et détruit les tirs proches)
  - **Chevalier** : 5 PV · *Charge vaillante* (fonce bouclier levé, 2 dégâts)
  - **Magicienne** : aimant à bulles · *Vortex de bulles* (aspire les bulles lointaines + vitesse)
- **6 types de bulles** : Point, Vitesse +, Ralenti, Lumière +, Gel et Piège (+1 charge).
- **Bulle-Piège (`E`)** : immobilise un ennemi ou le Gardien du portail.
- **Bouclier rechargeable** : absorbe 1 coup et se régénère automatiquement.
- **IA ennemie avec pathfinding A\*** : patrouilleurs rapides, tireurs avec ligne de vue et **Gardien du portail** (à partir du niveau 2).
- **Éclairage torche en dégradé radial**, **mini-carte à brouillard de guerre** et **3 difficultés** (Facile / Normale / Difficile).
- **Musique d'ambiance générative libre de droits** (Web Audio API) avec contrôle du volume.

## Contrôles

| Action | Touche |
| --- | --- |
| Déplacement | Flèches / ZQSD / WASD |
| Tir | `Espace` ou Clic souris |
| Pouvoir actif du héros | `F` ou `Shift` |
| Poser une bulle-piège | `E` |
| Pause | `P` ou `Échap` |
| Recommencer | `R` |

## Lancer le projet en local

Prérequis : **Node.js** (version LTS recommandée).

```bash
npm install
npm run dev
```

Puis ouvre `http://localhost:3000` dans ton navigateur.
