# Labyrinthe des Bulles de Chryst

Version web jouable dans le navigateur du projet Python/Pygame **Jeu du Labyrinthe à bulles**.

## Fonctionnalités

- **Génération procédurale de labyrinthes** (algorithme DFS reproductible par niveau) avec boucles tactiques et portail de sortie double case.
- **7 personnages jouables** avec leurs caractéristiques uniques :
  - **Sorcier** : halo lumineux élargi (+45 px)
  - **Archer** : cadence rapide et projectiles véloces
  - **Mercenaire** : vitesse de déplacement +18 %
  - **Sorcière** : ses tirs ralentissent temporairement les ennemis
  - **Robot** : 4 PV et recharge rapide du bouclier
  - **Chevalier** : 5 PV au départ
  - **Magicienne** : attire automatiquement les bulles proches
- **6 types de bulles** : Point, Vitesse +, Ralenti, Lumière +, Gel et Piège (+1 charge).
- **Bulle-Piège (`E`)** : pose une bulle au sol pour immobiliser un ennemi ou le Gardien.
- **Bouclier rechargeable** : absorbe 1 coup et se régénère automatiquement.
- **IA ennemie avec pathfinding A\*** : patrouilleurs rapides, tireurs avec ligne de vue et **Gardien du portail** (boss à partir du niveau 2 avec tir en éventail).
- **Éclairage torche en dégradé radial**, **mini-carte à brouillard de guerre** et **3 difficultés** (Facile / Normale / Difficile).
- **Musique d'ambiance générative libre de droits** (Web Audio API) avec contrôle du volume et bouton muet.
- **Sauvegarde locale** du meilleur score (`localStorage`) et **contrôles tactiles** sur mobile.

## Contrôles

| Action | Touche |
| --- | --- |
| Déplacement | Flèches / ZQSD / WASD |
| Tir | `Espace` ou Clic souris |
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

### Autres commandes

- `npm run lint` : vérification TypeScript
- `npm run build` : compilation de production dans `dist/`
