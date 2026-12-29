# ChrystMaze: Find the Way. Escape the Maze

Jeu d'action et d'exploration en labyrinthe procédural jouable directement dans le navigateur (version web évoluée du projet Python/Pygame **Jeu du Labyrinthe à bulles**).

## Démarrage rapide (en local / VS Code)

Prérequis : **Node.js** (version LTS recommandée).

```bash
npm install
npm run dev
```

Puis ouvre `http://localhost:3000` dans ton navigateur.

> **Astuce si l'onglet du navigateur affiche encore un ancien nom (« Chrystorium »)** : vérifie que le fichier `index.html` de ton dossier local VS Code a bien `<title>ChrystMaze: Find the Way. Escape the Maze</title>` et vide le cache (`Ctrl + F5`).

---

## Comment jouer

1. **Choisis ton héros et la difficulté** depuis le menu principal (*Facile*, *Normale* ou *Difficile*).
2. **Explore le labyrinthe à la lueur de ta torche** : la mini-carte (en bas à gauche sur ordinateur, en haut à droite sur mobile) affiche de **petites clés dorées** indiquant la position des fragments **sans montrer le chemin**. Dès que tu approches d'une clé, elle se met à **clignoter vite** !
3. **Récupère tous les fragments de clé** (3 à 6 selon le niveau et la difficulté). Les bulles classiques servent au score et aux bonus/pouvoirs. Enchaîner deux fragments en moins de 14 s donne un bonus **Clé rapide (+60 pts)**.
4. **Dès le niveau 2, le dernier fragment est détenu par le Gardien du portail** : bats-le ou piège-le (`E`) pour le faire tomber.
5. **Une fois la clé complète**, les deux battants de la grande porte en pierre s'ouvrent sur un passage émeraude lumineux : traverse-le pour passer au niveau suivant !

Un **tutoriel interactif** se lance automatiquement lors de ta première partie pour te faire tester chaque touche. Tu peux aussi le relancer ou ouvrir le **Guide** à tout moment depuis le menu principal, le menu Pause ou le bouton `?` en jeu.

---

## Toutes les touches & contrôles

| Action | Clavier | Souris / Tactile |
| --- | --- | --- |
| Déplacement | `Flèches`, `ZQSD` (AZERTY) ou `WASD` (QWERTY) | Pavé directionnel (mobile) |
| Tirer une bulle | `Espace` | Clic gauche / Bouton viseur (mobile) |
| Poser une bulle-piège | `E` | Bouton piège violet (mobile) |
| Pouvoir actif du héros | `F` ou `Shift` | Bouton éclair (mobile) |
| Onde sonar (mode Écho) | `V` | Bouton radar cyan (mobile) |
| Afficher / masquer la carte | `M` | Bouton carte en haut à droite |
| Pause / Reprendre | `P` ou `Échap` | Bouton pause en haut à droite |
| Recommencer (en fin de partie) | `R` | Bouton Rejouer |
| Démarrer (menu titre) | `Entrée` | Bouton Commencer |

---

## Les 7 héros et leurs pouvoirs actifs

| Héros | Rôle | PV | Vitesse | Cadence | Bonus passif | Pouvoir actif (`F` / `Shift`) | Recharge |
| --- | --- | :-: | :-: | :-: | --- | --- | :-: |
| **Sorcier** | Éclaireur | 3 | 100 % | 2,1/s | Halo lumineux +45 px | **Flash solaire** — révèle largement le labyrinthe (4 s) | 9 s |
| **Archer** | Tireur rapide | 3 | 105 % | 3,6/s | Cadence rapide & tir véloce | **Flèche perforante** — traverse murs et ennemis (2 dégâts) | 6 s |
| **Mercenaire** | Agile | 3 | 118 % | 2,4/s | Vitesse +18 % | **Dash éclair** — bond rapide avec invincibilité brève | 5 s |
| **Sorcière** | Givrante | 3 | 102 % | 2,2/s | Tirs ralentissants | **Onde de givre** — gèle et blesse autour d'elle | 10 s |
| **Robot** | Blindé | 4 | 96 % | 2,6/s | 4 PV & bouclier rapide | **Impulsion** — réactive le bouclier et détruit les tirs proches | 11 s |
| **Chevalier** | Résistant | 5 | 94 % | 2,0/s | 5 PV au départ | **Charge vaillante** — fonce bouclier levé (2 dégâts) | 8 s |
| **Magicienne** | Collectrice | 3 | 104 % | 2,3/s | Aimant à bulles (96 px) | **Vortex de bulles** — attire les bulles lointaines + vitesse | 9 s |

---

## Les 6 types de bulles

| Bulle | Couleur | Points | Effet |
| --- | --- | :-: | --- |
| **Point** | Bleu ciel | +15 | Fait progresser le quota de la porte |
| **Vitesse +** | Émeraude | +25 | Accélère temporairement ton héros |
| **Ralenti** | Rouge corail | +10 | Ralentit brièvement (malus à esquiver ou prendre pour le quota) |
| **Lumière +** | Or / Ambre | +20 | Agrandit nettement le halo de ta torche |
| **Gel** | Cyan glacé | +30 | Gèle tous les ennemis pendant 4 s |
| **Piège +1** | Violet magenta | +20 | Ajoute 1 charge de bulle-piège (`E`, max 4) |

---

## Difficultés

| Niveau | Taille du labyrinthe | Ennemis de base | Lumière de torche | Quota de bulles |
| --- | :-: | :-: | :-: | :-: |
| **Facile** | 27 × 19 | 3 | 235 px | 45 % |
| **Normale** | 33 × 23 | 4 | 195 px | 55 % |
| **Difficile** | 39 × 27 | 6 | 165 px | 65 % |

À partir du **niveau 2**, un **Gardien du portail** protège la chambre devant la sortie. Utilise tes bulles-pièges (`E`), ton bouclier rechargeable et le pouvoir actif de ton héros pour le vaincre ou le contourner.

### Bulle lumineuse alliée (fusion de 5 bulles bleues)

Ramasse **5 bulles bleues** pour les fusionner et donner naissance à une bulle lumineuse expressive aux couleurs de ton héros. Elle se place **devant toi** pour éclairer les couloirs sombres, tire automatiquement sur les ennemis proches et peut se **sacrifier en urgence** pour absorber un coup (geler et repousser les ennemis proches) lorsque ton bouclier est épuisé ! Il faudra alors refusionner 5 bulles bleues pour la réveiller.

### Playlist musicale sous tension (5 pistes)

Une bande-son sombre et rythmée (nappes graves, battement de cœur sourd et arpèges en tension) accompagne l'aventure dans un décor nettement plus dark. Change de piste manuellement (`◄` / `►`) ou active l'enchaînement automatique depuis le menu principal ou le menu Pause : *Ombres du Labyrinthe*, *Traque Souterraine*, *Cœur d’Obsidienne*, *Brume Écarlate* et *Le Dernier Couloir*.

### Modes de jeu spéciaux

- **Écho / Nuit totale (+25 % pts)** : obscurité intense avec halo réduit. Envoie une **onde sonar (`V` ou bouton radar mobile)** toutes les 3,2 s pour révéler brièvement les murs, explorer la mini-carte et détecter les **ennemis (losanges rouges)** ainsi que les **fragments de clé (anneaux dorés)**. Tes tirs créent aussi de petites ondes acoustiques.
- **Contre-la-montre (+30 % pts)** : une **brume violette sombre** progresse peu à peu depuis l'entrée (visible dans le niveau et sur la mini-carte). Récupère les clés et franchis la porte avant d'être englouti pour décrocher un bonus de temps !
- **Arène / Survie** : labyrinthe ouvert avec piliers de couverture, vagues d'ennemis de plus en plus intenses (boss tous les 3 vagues) et bulles qui réapparaissent régulièrement.

### Événements aléatoires en plein niveau (10 s)

- **Pluie de bulles dorées** : des étincelles pleuvent et des bulles dorées (+40 pts) apparaissent autour de toi.
- **Extinction partielle des torches** : le halo lumineux rétrécit brièvement.
- **Frénésie des gardiens** : les ennemis accélèrent, mais chaque élimination rapporte **×2 points**.

---

## Architecture technique

- **React 19 + TypeScript + Vite** pour l'interface (menus, HUD, guide, tutoriel).
- **Canvas 2D** à 60 FPS (`src/game/engine.ts`) pour le rendu des murs, de la double porte animée, de l'éclairage torche radial et de la mini-carte.
- **Génération DFS + validation BFS** (`src/game/maze.ts`) garantissant des niveaux toujours jouables et accessibles.
- **IA ennemie A\*** (`src/game/pathfinding.ts`) avec patrouille, ligne de vue et poursuite intelligente.
- **Web Audio API** (`src/game/audio.ts`) pour la musique d'ambiance générative libre de droits et les effets sonores.
