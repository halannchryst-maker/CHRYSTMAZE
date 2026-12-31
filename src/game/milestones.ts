import { CHARACTER_BY_ID } from './config';
import { checkEvolutionEligibility, getCharacterEvolutionState } from './evolution';
import { getHeroCampaign } from './heroCampaigns';
import { CAMPAIGN_LEVEL_COUNT, getChapterForLevel, getLevelSpec } from './levels';
import { levelKey } from './storage';
import type { CharacterId, DifficultyId, LevelProgress, SaveSlot } from './types';

export interface NextMilestoneGoal {
  id: 'evolution_ready' | 'evolution_shards' | 'daily_challenge' | 'chapter_boss' | 'three_stars' | 'next_level' | 'campaign_done';
  title: string;
  detail: string;
  progress: number; // 0..1
  accent: string;
  action: 'evolution' | 'daily' | 'progress' | 'play';
  ctaLabel: string;
}

export function computeNextMilestone(params: {
  character: CharacterId;
  difficulty: DifficultyId;
  activeSlot: SaveSlot | null;
  levels: Record<string, LevelProgress>;
  dailyCompletedToday: boolean;
  dailyLabel?: string;
}): NextMilestoneGoal {
  const { character, difficulty, activeSlot, levels, dailyCompletedToday, dailyLabel } = params;
  const hero = CHARACTER_BY_ID[character];
  const campaign = getHeroCampaign(character);
  const evo = activeSlot?.evolution;
  const elig = checkEvolutionEligibility(evo, character);
  const evoState = getCharacterEvolutionState(evo, character);

  // 1. Highest excitement: hero evolution is ready right now!
  if (elig.canEvolve && elig.nextStage) {
    return {
      id: 'evolution_ready',
      title: `Évolution prête pour ${hero.label}`,
      detail: `Passe au stade ${elig.nextStage === 3 ? 'III' : 'II'} dès maintenant`,
      progress: 1,
      accent: '#34d399',
      action: 'evolution',
      ctaLabel: 'Évoluer',
    };
  }

  // 2. Very close to evolving (1–4 shards missing)
  if (!elig.isMaxStage && elig.shardsNeed > 0) {
    const missingShards = Math.max(0, elig.shardsNeed - elig.shardsHave);
    if (missingShards > 0 && missingShards <= 4) {
      return {
        id: 'evolution_shards',
        title: `Plus que ${missingShards} éclat${missingShards > 1 ? 's' : ''} pour évoluer ${hero.label}`,
        detail: `${elig.shardsHave}/${elig.shardsNeed} éclats réunis · Stade ${evoState.stage === 2 ? 'II → III' : 'I → II'}`,
        progress: Math.max(0.08, Math.min(1, elig.shardsHave / elig.shardsNeed)),
        accent: hero.accent,
        action: 'evolution',
        ctaLabel: 'Voir',
      };
    }
  }

  // 3. Daily challenge available with x2 shards
  if (!dailyCompletedToday) {
    return {
      id: 'daily_challenge',
      title: 'Défi du jour disponible',
      detail: `${dailyLabel ? `${dailyLabel} · ` : ''}Éclats doublés (×2) aujourd’hui`,
      progress: 0,
      accent: '#fbbf24',
      action: 'daily',
      ctaLabel: 'Lancer',
    };
  }

  // 4. Close to chapter boss inside the hero's campaign
  if (activeSlot && activeSlot.currentLevel <= CAMPAIGN_LEVEL_COUNT) {
    const spec = getLevelSpec(activeSlot.currentLevel, character);
    const ch = getChapterForLevel(activeSlot.currentLevel, character);
    const levelsToBoss = ch.endLevel - activeSlot.currentLevel;
    if (levelsToBoss === 0) {
      return {
        id: 'chapter_boss',
        title: `Boss prêt : ${ch.bossName}`,
        detail: `Chapitre ${ch.number} · ${ch.name}`,
        progress: 5 / 6,
        accent: ch.accent,
        action: 'play',
        ctaLabel: 'Affronter',
      };
    }
    if (levelsToBoss === 1) {
      return {
        id: 'chapter_boss',
        title: `Plus que 1 niveau avant ${ch.bossName}`,
        detail: `Niv. ${spec.level} · ${spec.name}`,
        progress: 4 / 6,
        accent: ch.accent,
        action: 'play',
        ctaLabel: 'Jouer',
      };
    }
  }

  // 5. Incomplete 3-star target in current difficulty
  for (let lvl = 1; lvl <= CAMPAIGN_LEVEL_COUNT; lvl++) {
    const rec = levels[levelKey(difficulty, lvl)];
    if (rec?.completed && rec.stars < 3) {
      return {
        id: 'three_stars',
        title: `Viser 3 étoiles au niveau ${lvl}`,
        detail: `${rec.stars}/3 étoiles obtenues · ${getLevelSpec(lvl, character).name}`,
        progress: rec.stars / 3,
        accent: '#f59e0b',
        action: 'progress',
        ctaLabel: 'Chapitres',
      };
    }
  }

  // 6. General campaign progression or finale
  if (activeSlot) {
    const done = activeSlot.completedLevels.length;
    if (done >= CAMPAIGN_LEVEL_COUNT) {
      return {
        id: 'campaign_done',
        title: `${hero.label} a terminé sa saga !`,
        detail: `${campaign.sagaTitle} · Abîmes infinis ouverts`,
        progress: 1,
        accent: '#34d399',
        action: 'progress',
        ctaLabel: 'Explorer',
      };
    }
    return {
      id: 'next_level',
      title: `Prochain palier : Niveau ${activeSlot.currentLevel}`,
      detail: `${getLevelSpec(activeSlot.currentLevel, character).name} (${done}/${CAMPAIGN_LEVEL_COUNT})`,
      progress: Math.max(0.05, done / CAMPAIGN_LEVEL_COUNT),
      accent: hero.accent,
      action: 'play',
      ctaLabel: 'Jouer',
    };
  }

  return {
    id: 'next_level',
    title: `Commencer la saga de ${hero.label}`,
    detail: campaign.sagaTitle,
    progress: 0,
    accent: hero.accent,
    action: 'play',
    ctaLabel: 'Débuter',
  };
}
