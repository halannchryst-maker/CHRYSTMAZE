# ChrystMaze: Find the Way. Escape the Maze

Jeu d'action et d'exploration en labyrinthe procédural développé avec **React 19, TypeScript, Vite, Tailwind CSS, Canvas 2D, PWA et Capacitor Android**.

---

## 1. Présentation

Explore un labyrinthe plongé dans la pénombre à la lueur de ta torche, collecte tous les **fragments de clé dorés**, active le **pouvoir unique de ton héros**, affronte ou piège le **Gardien du portail**, et franchis la sortie vers le niveau suivant.

- **Campagne de 30 niveaux (5 chapitres)** avec boss multi-phases et **Évolution des héros (Stades I → III)**.
- **7 héros jouables** aux pouvoirs actifs et passifs uniques (`Sorcier`, `Archer`, `Mercenaire`, `Sorcière`, `Robot`, `Chevalier`, `Magicienne`).
- **4 modes de jeu** : *Classique*, *Écho · Nuit (+25 %)*, *Contre-la-montre (+30 %)*, *Arène · Survie*.
- **3 difficultés** : *Facile*, *Normale*, *Difficile*.
- **5 ambiances visuelles** : *Classique* (par défaut), *Crypte maudite*, *Glacier*, *Forge magma*, *Forêt d'émeraude*.
- **Compagnon lumineux fusionné** : collecte 5 bulles bleues pour éveiller un allié autonome qui éclaire, tire et absorbe un coup fatal.
- **Séquences cinématiques** : animation de traversée de portail (vortex émeraude/or + éclat final) et animation de défaite (choc cramoisi, chute et voile), toutes deux passables par clic/touche et respectueuses de `prefers-reduced-motion`.
- **Bande-son dynamique (9 pistes MP3 + fallback synthé)** via Web Audio API avec volumes **Musique** et **Effets** séparés.
- **Progression complète** : étoiles (1 à 3) par niveau, records par mode, statistiques globales, multi-slots de sauvegarde (export/import JSON) et **15 succès réels déblocables**.

---

## 2. Architecture du projet

```text
src/
├── App.tsx                       # Orchestration UI, cycle de vie (visibilitychange/pagehide), modales
├── main.tsx                      # Point d'entrée, Service Worker (prod uniquement)
├── utils/
│   └── saveFileIO.ts             # Export/import JSON partagé (révocation URL différée pour mobile)
├── components/
│   ├── MenuOverlay.tsx           # Menu principal & sélection de héros
│   ├── GameHud.tsx               # HUD adaptatif, contrôles tactiles personnalisables, étoiles, toast succès
│   ├── SettingsModal.tsx         # Audio (Musique/SFX), Qualité graphique, Tactile, Export/Import JSON
│   ├── SavesModal.tsx            # Gestion multi-slots, renommage, export/import JSON
│   ├── ProgressModal.tsx         # Carte des niveaux, records, stats & succès
│   ├── EvolutionModal.tsx        # Évolution des héros (Stades I → III)
│   ├── DevToolsPanel.tsx         # Outils développeur (cachés par défaut)
│   ├── GuideModal.tsx            # Guide du joueur
│   ├── TutorialOverlay.tsx       # Tutoriel interactif
│   └── PWAInstallButton.tsx      # Installation PWA
└── game/
    ├── engine.ts                 # Moteur Canvas 2D, boucle rAF, physique, caméra, rendu, cinématiques
    ├── maze.ts                   # Génération DFS reproductible par seed, validation BFS, buildMazeFromGrid (utilitaire testé)
    ├── pathfinding.ts            # A* optimisé par tas binaire (Min-Heap) + ligne de vue
    ├── audio.ts                  # Web Audio API, volumes/coupure séparés, playlist, transitions, suspend/resume
    ├── storage.ts                # Sauvegarde versionnée v3 multi-slots, migration v2/v1 sans perte, export/import JSON
    ├── achievements.ts           # Catalogue & évaluateur des 15 succès
    ├── evolution.ts              # Arbre d'évolution des héros (Stades I → III)
    ├── levels.ts                 # Campagne de 30 niveaux (5 chapitres) & gardiens
    ├── config.ts                 # Héros, difficultés, thèmes, bulles
    ├── types.ts                  # Contrats TypeScript stricts
    └── __tests__/                # Suite de tests automatisés Vitest
android/                          # Projet Android natif Capacitor 9.2 (com.chryst.maze)
scripts/apply-android-assets.mjs  # Injection de l'icône officielle & splash screen Android
.github/workflows/build-apk.yml   # CI/CD : lint → tests → build → sync → APK Debug (+ Release APK/AAB signé)
```

---

## 3. Installation & développement local

Prérequis : **Node.js 24+** recommandé (requis pour `npx cap sync android` avec Capacitor 9).

```bash
npm install --legacy-peer-deps
npm run dev
```

Ouvre `http://localhost:3000`.

---

## 4. Tests automatisés & vérifications

```bash
npm run lint        # Vérification stricte TypeScript (tsc --noEmit)
npm test            # Suite Vitest (labyrinthes, BFS, A*, sauvegarde, éditeur, succès)
npm run test:watch  # Mode watch pendant le développement
npm run verify      # Exécute lint + test + build
```

---

## 5. Build Web (PWA)

```bash
npm run build
npm run preview
```

Le bundle optimisé est généré dans `dist/`. Le Service Worker PWA est enregistré uniquement en production et nettoie automatiquement les anciens caches.

---

## 6. Build Android (Capacitor + Gradle)

```bash
npm run build
npm run android:prepare   # Applique l'icône officielle et les splash screens CHRYSTMAZE
npx cap sync android      # Nécessite Node.js 24+
```

### Compiler l'APK Debug

```bash
cd android
./gradlew assembleDebug --no-daemon
```

Sortie : `android/app/build/outputs/apk/debug/app-debug.apk`.

### Compiler l'APK Release & l'AAB signés (Google Play)

Définis les variables d'environnement suivantes sans jamais commiter le keystore :

```bash
export ANDROID_KEYSTORE_PATH=/chemin/vers/mon-keystore.jks
export ANDROID_KEYSTORE_PASSWORD="***"
export ANDROID_KEY_ALIAS="chrystmaze"
export ANDROID_KEY_PASSWORD="***"
cd android
./gradlew assembleRelease bundleRelease --no-daemon
```

Sorties :
- APK Release : `android/app/build/outputs/apk/release/app-release.apk`
- Bundle Play Store : `android/app/build/outputs/bundle/release/app-release.aab`

---

## 7. CI/CD GitHub Actions

Le workflow `.github/workflows/build-apk.yml` s'exécute à chaque push sur `main`/`master` :
1. `npm run lint` (TypeScript)
2. `npm test` (Vitest)
3. `npm run build` (Vite + PWA)
4. `node scripts/apply-android-assets.mjs` + `npx cap sync android` + vérification des icônes et splash screens
5. Build et upload de **CHRYSTMAZE.apk** (Debug) + mise à jour de la Release `latest`
6. **Si et seulement si** les 4 secrets GitHub sont configurés (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`), compile et publie aussi l'**APK Release** et l'**AAB** signés.

---

## 8. Sauvegarde de la clé de signature (IMPORTANT)

- Génère une seule fois ton keystore privé :
  ```bash
  keytool -genkey -v -keystore chrystmaze-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias chrystmaze
  ```
- **Sauvegarde ce fichier `.jks` et ses mots de passe dans au moins 2 endroits sûrs hors du dépôt Git** (ex. coffre-fort de mots de passe + stockage chiffré). Perdre cette clé empêche toute mise à jour ultérieure sur Google Play.
- Ne commite jamais de fichier `.jks`, `.keystore` ou mot de passe dans GitHub.

---

## 9. Mise à jour des versions

- **Web / PWA** : incrémente `version` dans `package.json`.
- **Android** : en local, passe `-PCHRYSTMAZE_VERSION_CODE=2 -PCHRYSTMAZE_VERSION_NAME=1.1.0` ou mets à jour `versionCode`/`versionName` dans `android/app/build.gradle`. En CI GitHub Actions, `ANDROID_VERSION_CODE` est automatiquement incrémenté via `github.run_number`.

---

## 10. Mode Développeur & Éditeur de niveaux

Le Mode Développeur est **caché de l'interface publique** et peut être activé par l'un de ces moyens :
- Paramètre URL : `?dev=1`
- Raccourci clavier : `Ctrl + Shift + D`
- Mobile / Paramètres : **5 appuis rapides** sur le numéro de version (`CHRYSTMAZE v1.0.0`) en bas de la fenêtre *Paramètres*.

Il donne accès à : saut direct vers un niveau, déblocage temporaire, invincibilité, overlays de debug (collisions, chemins A*, vision IA, coordonnées), graine personnalisée/régénération, téléportation vers la sortie, simulation victoire/défaite et **Éditeur de niveaux visuel** (validation BFS en direct, test immédiat dans le vrai moteur, sauvegarde locale et import/export JSON).

---

## 11. Commandes en jeu

| Action | Clavier | Souris / Tactile |
| --- | --- | --- |
| Déplacement | `Flèches`, `ZQSD`, `WASD` | Joystick tactile (gaucher/droitier, taille & opacité réglables) |
| Tirer | `Espace` | Clic gauche / Bouton viseur |
| Bulle-piège | `E` | Bouton piège violet |
| Pouvoir actif | `F` ou `Shift` | Bouton éclair |
| Onde sonar (mode Écho) | `V` | Bouton radar cyan |
| Mini-carte | `M` | Bouton carte |
| Pause | `P` ou `Échap` | Bouton pause (auto-pause en arrière-plan) |
