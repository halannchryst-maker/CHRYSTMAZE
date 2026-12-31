import { Clock, Compass, Heart, Moon, Swords } from 'lucide-react';
import type { DecorThemeId, GameModeId } from '../../game/types';

export const MENU_BG_URL = '/assets/menu_bg.jpg';
export const ICON_URL = '/assets/chrystmaze_icon.jpg?v=2';

export const THEME_TEXTURE_BG: Record<DecorThemeId, { image: string; gradient: string }> = {
  classic: {
    image: '/assets/wall_brick.jpg',
    gradient: 'linear-gradient(135deg, rgba(245,158,11,0.28), rgba(15,23,42,0.88))',
  },
  horror: {
    image: '/assets/wall_horror.jpg',
    gradient: 'linear-gradient(135deg, rgba(220,38,38,0.42), rgba(15,8,12,0.92))',
  },
  ice: {
    image: '/assets/floor_stone.jpg',
    gradient: 'linear-gradient(135deg, rgba(56,189,248,0.48), rgba(8,28,54,0.88))',
  },
  magma: {
    image: '/assets/wall_brick.jpg',
    gradient: 'linear-gradient(135deg, rgba(249,115,22,0.58), rgba(45,12,6,0.92))',
  },
  emerald: {
    image: '/assets/floor_stone.jpg',
    gradient: 'linear-gradient(135deg, rgba(52,211,153,0.45), rgba(6,38,28,0.90))',
  },
  cyber: {
    image: '/assets/floor_stone.jpg',
    gradient: 'linear-gradient(135deg, rgba(6,182,212,0.48), rgba(6,20,40,0.92))',
  },
  astral: {
    image: '/assets/wall_horror.jpg',
    gradient: 'linear-gradient(135deg, rgba(232,121,249,0.46), rgba(24,8,42,0.92))',
  },
};

export const GAME_MODES: {
  id: GameModeId;
  label: string;
  bonus: string;
  desc: string;
  accent: string;
  icon: typeof Compass;
}[] = [
  { id: 'classic', label: 'Classique', bonus: 'Campagne', desc: 'Explore et débloque les 30 portes', accent: '#f59e0b', icon: Compass },
  { id: 'echo', label: 'Écho · Nuit', bonus: '+25%', desc: 'Obscurité profonde, sonar actif', accent: '#38bdf8', icon: Moon },
  { id: 'timed', label: 'Chrono', bonus: '+30%', desc: 'Contre-la-montre : brume montante et score accéléré', accent: '#c084fc', icon: Clock },
  { id: 'arena', label: 'Arène · Survie', bonus: 'Vagues', desc: 'Survis face aux assauts continus', accent: '#fb7185', icon: Swords },
];

export const GOLD_BTN_CLASS =
  'relative overflow-hidden bg-gradient-to-b from-[#f8d06b] via-[#e69f1f] to-[#bd7209] text-[#140a02] font-display font-bold tracking-[0.08em] border border-amber-200/55 shadow-[0_10px_26px_rgba(245,158,11,0.28),inset_0_1px_0_rgba(255,250,235,0.65)] hover:brightness-[1.06] active:scale-[0.985] transition-[filter,transform,box-shadow] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080c17]';

export const EMERALD_BTN_CLASS =
  'relative overflow-hidden bg-gradient-to-b from-[#5eead4] via-[#10b981] to-[#059669] text-[#041b13] font-display font-bold tracking-[0.08em] border border-emerald-200/55 shadow-[0_10px_26px_rgba(16,185,129,0.26),inset_0_1px_0_rgba(236,253,245,0.6)] hover:brightness-[1.06] active:scale-[0.985] transition-[filter,transform,box-shadow] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080c17]';

export const PANEL_CLASS =
  'bg-[#0b111e]/88 backdrop-blur-md border border-white/10 shadow-[0_24px_60px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.06)]';

export const GHOST_BTN_CLASS =
  'inline-flex items-center justify-center rounded-xl bg-white/[0.045] hover:bg-white/[0.09] border border-white/12 hover:border-amber-300/40 text-slate-100 hover:text-amber-100 font-medium transition-colors duration-150 active:scale-[0.985] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';

export const SUBTLE_BTN_CLASS =
  'inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.05] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';

export const ICON_BTN_CLASS =
  'inline-flex items-center justify-center rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-amber-300/45 text-slate-200 hover:text-amber-200 transition-colors duration-150 active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';

export function EqualizerBars({ active }: { active: boolean }) {
  return (
    <span className="inline-flex items-end gap-[2px] h-3 w-3 shrink-0" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`w-[2.5px] h-full rounded-[1px] bg-amber-300/90 transition-opacity ${
            active ? 'animate-eq-beat' : 'opacity-30 scale-y-[0.28]'
          }`}
          style={{
            animationDelay: `${i * 190}ms`,
            animationDuration: `${780 + i * 160}ms`,
          }}
        />
      ))}
    </span>
  );
}

export function HeroStatRow({
  label,
  icon: Icon,
  value,
  max,
  color,
}: {
  label: string;
  icon: typeof Heart;
  value: number;
  max: number;
  color: string;
}) {
  const pct = Math.max(10, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className="flex items-center gap-2.5 text-[11px]">
      <Icon className="w-3.5 h-3.5 shrink-0 text-slate-400" />
      <span className="w-14 text-slate-300/90 font-medium shrink-0 text-left">{label}</span>
      <div className="flex-1 h-[5px] rounded-full bg-white/[0.07] overflow-hidden">
        <div
          className="h-full rounded-full transition-[width] duration-300 ease-out"
          style={{
            width: `${pct}%`,
            backgroundColor: color,
          }}
        />
      </div>
      <span className="w-6 text-right text-[10px] font-medium text-slate-400 tabular-nums shrink-0">
        {pct}
      </span>
    </div>
  );
}
