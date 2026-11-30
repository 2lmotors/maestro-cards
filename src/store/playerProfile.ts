import { MAESTRO_CARDS, type MaestroCard } from '../data/cards';

export interface TeamMember {
  id: string;
  name: string;
  role: 'Capitaine' | 'Stratège' | 'Attaquant' | 'Gardien';
  level: number;
  elo: number;
}

export interface PlayerStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
  totalPointsEarned: number;
  fusionsTriggered: number;
  bestScore: number;
}

export interface TeamProfile {
  name: string;
  elo: number;
  wins: number;
  losses: number;
  members: TeamMember[];
}

export interface PlayerProfile {
  registered: boolean;
  username: string;
  avatarDataUrl?: string;
  level: number;
  xp: number;
  starShards: number;
  elo: number;
  collection: Record<string, number>;
  stats: PlayerStats;
  team: TeamProfile;
}

const STORAGE_KEY = 'maestro_cards_profile_v1';

export function getCosmicRank(level: number): string {
  if (level >= 20) return 'Grand Maestro Suprême';
  if (level >= 12) return 'Maestro Divin';
  if (level >= 6) return 'Archimage Stellaire';
  if (level >= 3) return 'Initié Cosmique';
  return 'Apprenti Astral';
}

export function xpForNextLevel(level: number): number {
  return level * 300;
}

export function createDefaultProfile(): PlayerProfile {
  const starterCollection: Record<string, number> = {};
  MAESTRO_CARDS.slice(0, 8).forEach((c) => {
    starterCollection[c.id] = 1;
  });

  return {
    registered: false,
    username: 'Maestro_Player',
    level: 1,
    xp: 80,
    starShards: 1200,
    elo: 1050,
    collection: starterCollection,
    stats: {
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      totalPointsEarned: 0,
      fusionsTriggered: 0,
      bestScore: 0,
    },
    team: {
      name: 'Les Étoiles du Maestro',
      elo: 1120,
      wins: 2,
      losses: 1,
      members: [
        { id: 'm1', name: 'Maestro_Player (Vous)', role: 'Capitaine', level: 1, elo: 1050 },
        { id: 'm2', name: 'Nova_Lyra', role: 'Stratège', level: 4, elo: 1180 },
      ],
    },
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    return JSON.parse(raw) as PlayerProfile;
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function applyMatchReward(
  profile: PlayerProfile,
  won: boolean,
  score: number,
  fusions: number
): { updated: PlayerProfile; xpGained: number; shardsGained: number } {
  const xpGained = won ? 180 + Math.floor(score / 100) : 70;
  const shardsGained = won ? 250 : 90;

  let xp = profile.xp + xpGained;
  let level = profile.level;
  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
  }

  const eloDelta = won ? 28 : -12;
  const newElo = Math.max(400, profile.elo + eloDelta);

  const updated: PlayerProfile = {
    ...profile,
    level,
    xp,
    starShards: profile.starShards + shardsGained,
    elo: newElo,
    stats: {
      gamesPlayed: profile.stats.gamesPlayed + 1,
      wins: profile.stats.wins + (won ? 1 : 0),
      losses: profile.stats.losses + (won ? 0 : 1),
      totalPointsEarned: profile.stats.totalPointsEarned + score,
      fusionsTriggered: profile.stats.fusionsTriggered + fusions,
      bestScore: Math.max(profile.stats.bestScore, score),
    },
    team: {
      ...profile.team,
      elo: Math.max(500, profile.team.elo + (won ? 18 : -8)),
      wins: profile.team.wins + (won ? 1 : 0),
      losses: profile.team.losses + (won ? 0 : 1),
      members: profile.team.members.map((m, idx) =>
        idx === 0 ? { ...m, level, elo: newElo } : m
      ),
    },
  };

  saveProfile(updated);
  return { updated, xpGained, shardsGained };
}

export function openBoosterPack(
  count: number,
  guaranteedMinRarity: 'rare' | 'epique' | 'inestimable'
): MaestroCard[] {
  const pool = MAESTRO_CARDS.filter((c) => c.rarity !== 'chef');
  const results: MaestroCard[] = [];

  for (let i = 0; i < count; i++) {
    if (i === count - 1) {
      const guaranteedPool = pool.filter((c) =>
        guaranteedMinRarity === 'inestimable'
          ? c.rarity === 'inestimable' || c.rarity === 'legendaire'
          : guaranteedMinRarity === 'epique'
          ? c.rarity === 'epique' || c.rarity === 'legendaire' || c.rarity === 'inestimable'
          : c.rarity !== 'commune'
      );
      const picked =
        guaranteedPool[Math.floor(Math.random() * guaranteedPool.length)] ?? pool[0];
      results.push(picked);
    } else {
      const picked = pool[Math.floor(Math.random() * pool.length)];
      results.push(picked);
    }
  }
  return results;
}
