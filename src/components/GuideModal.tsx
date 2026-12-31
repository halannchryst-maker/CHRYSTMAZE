import { useRef, useState } from 'react';
import { useModalFocus } from '../hooks/useModalFocus';
import { BookOpen, Compass, Gamepad2, Lightbulb, ShieldAlert, Sparkles, Users, X, Play } from 'lucide-react';
import { BUBBLE_META, CHARACTERS, DIFFICULTIES } from '../game/config';
import type { BubbleType } from '../game/types';

type GuideTab = 'objectif' | 'controles' | 'heros' | 'bulles' | 'ennemis' | 'astuces';

interface GuideModalProps {
  onClose: () => void;
  onStartTutorial: () => void;
}

const TABS: { id: GuideTab; label: string; icon: typeof BookOpen }[] = [
  { id: 'objectif', label: 'Objectif', icon: Compass },
  { id: 'controles', label: 'Contrôles', icon: Gamepad2 },
  { id: 'heros', label: 'Héros', icon: Users },
  { id: 'bulles', label: 'Bulles', icon: Sparkles },
  { id: 'ennemis', label: 'Ennemis', icon: ShieldAlert },
  { id: 'astuces', label: 'Astuces', icon: Lightbulb },
];

const BUBBLE_DESCRIPTIONS: { type: BubbleType; name: string; desc: string }[] = [
  { type: 'cle', name: 'Bulle-Clé (dorée)', desc: 'Contient un fragment de clé indispensable pour ouvrir la grande porte. Clignote plus vite quand tu approches !' },
  { type: 'point', name: 'Bulle Point', desc: 'Augmente ton score pour battre ton record.' },
  { type: 'bonus', name: 'Vitesse +', desc: 'Accélère fortement ton héros pendant quelques secondes.' },
  { type: 'malus', name: 'Ralenti', desc: 'Ralentit brièvement ton héros.' },
  { type: 'lumiere', name: 'Lumière +', desc: 'Agrandit nettement le halo de ta torche dans l’obscurité.' },
  { type: 'gel', name: 'Gel (4 s)', desc: 'Gèle tous les ennemis du labyrinthe pendant 4 secondes.' },
  { type: 'piege', name: 'Piège +1', desc: 'Ajoute 1 charge de bulle-piège (touche E, maximum 4).' },
];

const CONTROLS: { action: string; keyboard: string; other: string }[] = [
  { action: 'Se déplacer', keyboard: 'Flèches / ZQSD / WASD', other: 'Joystick analogique (mobile)' },
  { action: 'Tirer une bulle', keyboard: 'Espace', other: 'Clic gauche / Bouton viseur' },
  { action: 'Poser une bulle-piège', keyboard: 'E', other: 'Bouton piège violet' },
  { action: 'Pouvoir actif du héros', keyboard: 'F ou Shift', other: 'Bouton éclair' },
  { action: 'Onde sonar (mode Écho)', keyboard: 'V', other: 'Bouton radar cyan (mobile)' },
  { action: 'Afficher / masquer la carte', keyboard: 'M', other: 'Icône carte (haut droite)' },
  { action: 'Pause / Reprendre', keyboard: 'P ou Échap', other: 'Icône pause (haut droite)' },
  { action: 'Recommencer (fin de partie)', keyboard: 'R', other: 'Bouton Rejouer' },
  { action: 'Démarrer (menu titre)', keyboard: 'Entrée', other: 'Bouton Commencer' },
  { action: 'Ouvrir ce guide', keyboard: 'Bouton ?', other: 'Menu / Pause' },
];

export function GuideModal({ onClose, onStartTutorial }: GuideModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useModalFocus(true, dialogRef);
  const [tab, setTab] = useState<GuideTab>('objectif');

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#06080d]/84 backdrop-blur-sm animate-screen-fade pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90dvh] flex flex-col rounded-2xl bg-slate-900/97 ring-1 ring-slate-700/80 shadow-2xl overflow-hidden text-slate-100 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-slate-700/70 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 id="guide-modal-title" className="font-display text-lg sm:text-xl font-bold text-white truncate">
              Guide du joueur — ChrystMaze
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le guide"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto slim-scroll px-4 sm:px-7 py-2.5 border-b border-slate-800 bg-slate-950/40 shrink-0">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 min-h-[38px] py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer active:scale-95 ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain slim-scroll px-5 sm:px-7 py-5 space-y-5 text-sm leading-relaxed text-slate-300">
          {tab === 'objectif' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <h3 className="text-base font-semibold text-white">Comment gagner un niveau</h3>
                <p>
                  Explore les couloirs à la lueur de ta torche pour retrouver toutes les <span className="text-amber-300 font-medium">Bulles-Clés dorées</span>. Chaque fragment assemble la clé dans le bandeau du haut : une fois complète, la <span className="text-emerald-400 font-medium">grande double porte</span> s’ouvre ! Les bulles classiques servent au score et aux bonus.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-800/60 ring-1 ring-slate-700/60 p-4 space-y-1">
                  <div className="font-semibold text-amber-300">1. Fragments & bonus rapide</div>
                  <p className="text-xs text-slate-300">
                    Ramasse 3 à 6 fragments selon la difficulté et le niveau. Enchaîner deux fragments en moins de 14 s donne <strong>+60 pts</strong> !
                  </p>
                </div>
                <div className="rounded-xl bg-slate-800/60 ring-1 ring-slate-700/60 p-4 space-y-1">
                  <div className="font-semibold text-emerald-300">2. Ouverture</div>
                  <p className="text-xs text-slate-300">
                    Dès la clé complète, les battants s’ouvrent en grand sur un passage émeraude lumineux : traverse-le !
                  </p>
                </div>
                <div className="rounded-xl bg-slate-800/60 ring-1 ring-slate-700/60 p-4 space-y-1">
                  <div className="font-semibold text-sky-300">3. Mini-clés sur la carte</div>
                  <p className="text-xs text-slate-300">
                    De petites clés dorées montrent la <strong>position</strong> des fragments sans révéler le chemin — et se mettent à <strong>clignoter vite</strong> quand tu approches !
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-cyan-950/35 ring-1 ring-cyan-500/35 p-4 space-y-1">
                  <div className="font-semibold text-cyan-300">Bulle alliée (fusion de 5 bulles bleues)</div>
                  <p className="text-xs text-slate-300">
                    Ramasse <strong>5 bulles bleues</strong> pour les fusionner et éveiller ta bulle lumineuse ! Elle éclaire les couloirs <em>devant toi</em>, tire sur les ennemis proches et peut se <strong>sacrifier</strong> pour absorber un coup d’urgence quand ton bouclier est cassé.
                  </p>
                </div>
                <div className="rounded-xl bg-purple-950/35 ring-1 ring-purple-500/35 p-4 space-y-1">
                  <div className="font-semibold text-purple-300">Chrono (Contre-la-montre, +30 %) & Arène · Survie</div>
                  <p className="text-xs text-slate-300">
                    En <em>Chrono (Contre-la-montre)</em>, une <strong>brume sombre</strong> avance depuis l’entrée : atteins la sortie avant d’être englouti ! En <em>Arène · Survie</em>, le labyrinthe est plus ouvert avec des vagues croissantes et des bulles qui réapparaissent.
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-amber-950/30 ring-1 ring-amber-500/30 p-4 space-y-1">
                <div className="font-semibold text-amber-300">Événements aléatoires (10 s)</div>
                <p className="text-xs text-slate-300">
                  En plein niveau : <strong>Pluie de bulles dorées</strong> (+40 pts chacune), <strong>Extinction partielle des torches</strong> ou <strong>Frénésie des gardiens</strong> (ennemis plus rapides, points d’élimination <strong>×2</strong>) !
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-semibold text-white">Les 3 difficultés</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-700 text-slate-400">
                        <th className="py-2 pr-3 font-medium">Mode</th>
                        <th className="py-2 px-3 font-medium">Taille</th>
                        <th className="py-2 px-3 font-medium">Ennemis</th>
                        <th className="py-2 px-3 font-medium">Torche</th>
                        <th className="py-2 pl-3 font-medium">Quota bulles</th>
                      </tr>
                    </thead>
                    <tbody>
                      {DIFFICULTIES.map((d) => (
                        <tr key={d.id} className="border-b border-slate-800/80">
                          <td className="py-2.5 pr-3 font-semibold text-white">{d.label}</td>
                          <td className="py-2.5 px-3">{d.cols} × {d.rows}</td>
                          <td className="py-2.5 px-3">{d.baseEnemies}</td>
                          <td className="py-2.5 px-3">{d.lightRadius} px</td>
                          <td className="py-2.5 pl-3">{Math.round(d.bubbleQuotaRatio * 100)} %</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'controles' && (
            <div className="space-y-4">
              <p>
                Le jeu détecte automatiquement les claviers <strong>AZERTY</strong> (<kbd className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-300 text-xs">ZQSD</kbd>), <strong>QWERTY</strong> (<kbd className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-300 text-xs">WASD</kbd>) et les <strong>flèches directionnelles</strong>.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-700 text-slate-400">
                      <th className="py-2 pr-3 font-medium">Action</th>
                      <th className="py-2 px-3 font-medium">Clavier</th>
                      <th className="py-2 pl-3 font-medium">Souris / Mobile</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CONTROLS.map((row) => (
                      <tr key={row.action} className="border-b border-slate-800/80">
                        <td className="py-2.5 pr-3 font-medium text-white">{row.action}</td>
                        <td className="py-2.5 px-3">
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-950/90 ring-1 ring-slate-700 text-amber-300 font-mono text-xs">
                            {row.keyboard}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-slate-300">{row.other}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-400">
                Astuce visée : déplacer la souris oriente ton tir vers le curseur. Dès que tu utilises le clavier pour bouger sans bouger la souris pendant 2,5 s, la visée suit automatiquement ta direction.
              </p>
            </div>
          )}

          {tab === 'heros' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-amber-950/30 ring-1 ring-amber-500/30 px-3.5 py-2.5 text-xs text-slate-200">
                <strong className="text-amber-300">Évolution des héros (Stades I → III)</strong> : gagne de l’XP et des éclats en terminant des niveaux et en battant les Gardiens pour améliorer durablement chaque héros. Les statistiques ci-dessous correspondent au Stade I de base.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CHARACTERS.map((hero) => (
                <div
                  key={hero.id}
                  className="flex items-start gap-3.5 rounded-xl bg-slate-800/60 ring-1 ring-slate-700/60 p-3.5"
                >
                  <img
                    src={hero.image}
                    alt={hero.label}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover object-top ring-2 shrink-0"
                    style={{ borderColor: hero.accent }}
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold text-white">{hero.label}</span>
                      <span className="text-xs text-slate-400">{hero.role}</span>
                    </div>
                    <p className="text-xs text-slate-300">{hero.bonusLabel}</p>
                    <p className="text-xs text-amber-300">
                      <strong>{hero.abilityName}</strong> ({hero.abilityCooldown} s) : {hero.abilityDesc}
                    </p>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      PV {hero.maxHp} · Vitesse {Math.round(hero.speedMult * 100)} % · Cadence {(1 / hero.fireCooldown).toFixed(1)}/s
                    </div>
                  </div>
                </div>
              ))}
              </div>
            </div>
          )}

          {tab === 'bulles' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {BUBBLE_DESCRIPTIONS.map((item) => {
                  const meta = BUBBLE_META[item.type];
                  return (
                    <div
                      key={item.type}
                      className="flex items-start gap-3 rounded-xl bg-slate-800/60 ring-1 ring-slate-700/60 p-3.5"
                    >
                      <span
                        className="w-5 h-5 rounded-full shrink-0 mt-0.5 ring-2 ring-white/40"
                        style={{ backgroundColor: meta.color, boxShadow: `0 0 12px ${meta.glow}` }}
                      />
                      <div className="space-y-0.5">
                        <div className="flex items-baseline gap-2">
                          <span className="font-semibold text-white">{item.name}</span>
                          <span className="text-xs text-amber-300 tabular-nums">+{meta.points} pts</span>
                        </div>
                        <p className="text-xs text-slate-300">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="rounded-xl bg-fuchsia-950/35 ring-1 ring-fuchsia-500/30 p-4 space-y-1">
                <div className="font-semibold text-fuchsia-300">Bulles-pièges (touche E)</div>
                <p className="text-xs text-slate-300">
                  Pose une bulle violette dans un couloir : le premier ennemi (ou même le Gardien du portail) qui la touche reste immobilisé. Tu commences avec 2 charges et peux en porter jusqu’à 4 en ramassant des bulles Piège +1.
                </p>
              </div>
            </div>
          )}

          {tab === 'ennemis' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-slate-800/60 ring-1 ring-slate-700/60 p-4 space-y-1">
                <div className="font-semibold text-rose-300">Patrouilleurs & Tireurs</div>
                <p className="text-xs text-slate-300">
                  Les ennemis patrouillent dans les couloirs à vitesse constante. Dès qu’ils t’aperçoivent, ils trouvent le chemin le plus court pour te poursuivre et certains tirent des projectiles.
                </p>
              </div>
              <div className="rounded-xl bg-slate-800/60 ring-1 ring-slate-700/60 p-4 space-y-1">
                <div className="font-semibold text-amber-300">Gardien du portail (dès le niveau 2)</div>
                <p className="text-xs text-slate-300">
                  Un boss plus robuste défend la salle ouverte devant la grande porte et <strong>détient le dernier fragment de clé</strong>. Bats-le (ou piège-le avec <strong>E</strong>) pour faire tomber la Bulle-Clé dorée finale !
                </p>
              </div>
              <div className="rounded-xl bg-slate-800/60 ring-1 ring-slate-700/60 p-4 space-y-1">
                <div className="font-semibold text-sky-300">Bouclier rechargeable</div>
                <p className="text-xs text-slate-300">
                  Ton héros dispose d’un bouclier automatique qui absorbe 1 coup puis se recharge tout seul (plus vite avec le <strong>Robot</strong>). Surveille son pourcentage dans le bandeau supérieur.
                </p>
              </div>
            </div>
          )}

          {tab === 'astuces' && (
            <ul className="space-y-2.5 list-disc list-inside text-slate-300">
              <li><strong className="text-white">Garde la porte à l’œil</strong> : son point doré (puis vert) apparaît toujours sur la mini-carte même avant d’avoir exploré toute la zone.</li>
              <li><strong className="text-white">Utilise les couloirs en boucle</strong> : chaque labyrinthe possède des boucles pour contourner un poursuivant au lieu d’être coincé dans un cul-de-sac.</li>
              <li><strong className="text-white">Combo piège + pouvoir</strong> : pose un piège (<kbd className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-300 text-xs">E</kbd>) dans l’encadrement de la salle du boss pour neutraliser le Gardien sans perdre de PV.</li>
              <li><strong className="text-white">L’Archer peut tirer à travers les murs</strong> avec sa <em>Flèche perforante</em> (<kbd className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-300 text-xs">F</kbd>) : redoutable pour affaiblir un ennemi en sécurité.</li>
              <li><strong className="text-white">Le son se règle partout</strong> : ajuste le volume depuis le menu principal ou le menu Pause, ou coupe-le d’un clic en haut à droite.</li>
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 sm:px-7 py-3.5 border-t border-slate-700/70 bg-slate-950/50 shrink-0">
          <span className="text-xs text-slate-400">
            Astuce : tu peux ouvrir ce guide à tout moment via le bouton <strong className="text-slate-200">?</strong> en jeu.
          </span>
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onStartTutorial}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4" />
              Lancer le tutoriel
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
