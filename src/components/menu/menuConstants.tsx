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
  'relative overflow-hidden bg-gradient-to-b from-[#fcd34d] via-[#f59e0b] to-[#c26d07] text-[#140a02] font-display font-bold tracking-wider shadow-[0_6px_0_#78350f,0_14px_30px_rgba(245,158,11,0.38),inset_0_1px_0_rgba(255,255,255,0.65)] hover:brightness-110 active:translate-y-[3px] active:shadow-[0_3px_0_#78350f,0_8px_18px_rgba(245,158,11,0.3)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200';

export const PANEL_CLASS =
  'bg-gradient-to-b from-[#111827]/92 to-[#090d16]/95 border border-amber-200/18 shadow-[0_18px_40px_rgba(0,0,0,0.62),inset_0_1px_0_rgba(255,255,255,0.08)]';

export const ICON_BTN_CLASS =
  'inline-flex items-center justify-center rounded-lg bg-gradient-to-b from-slate-800/95 to-slate-950/95 border border-slate-500/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_10px_rgba(0,0,0,0.45)] hover:border-amber-300/60 hover:text-amber-200 active:translate-y-px transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';

export function EqualizerBars({ active }: { active: boolean }) {
  return (
    <span className="inline-flex items-end gap-[2px] h-3 w-3 shrink-0" aria-hidden="true">
      {[0.45, 1, 0.65].map((h, i) => (
        <span
          key={i}
          className={`w-[3px] rounded-xs bg-amber-300 transition-all ${active ? 'animate-pulse' : 'opacity-40'}`}
          style={{
            height: active ? `${Math.round(h * 100)}%` : '28%',
            animationDelay: `${i * 180}ms`,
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
  const pct = Math.max(12, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className="flex items-center gap-2 text-[11px]">
      <Icon className="w-3.5 h-3.5 shrink-0 text-slate-300" />
      <span className="w-14 text-slate-300 shrink-0 text-left">{label}</span>
      <div className="flex-1 h-2 rounded-xs bg-black/65 border border-white/10 overflow-hidden">
        <div
          className="h-full rounded-xs transition-all duration-300"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, ${color}bb, ${color})`,
            boxShadow: `0 0 8px ${color}88`,
          }}
        />
      </div>
    </div>
  );
}
