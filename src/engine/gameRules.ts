import { MAESTRO_CARDS, type MaestroCard } from '../data/cards';

export interface FieldCard extends MaestroCard {
  currentPoints: number;
  shielded: boolean;
  buffedThisTurn: boolean;
  rebornUsed?: boolean;
  revealed?: boolean;
}

export interface CombatResolution {
  attackerWins: boolean;
  blockedByShield: boolean;
  weaknessTriggered: boolean;
  pointsGained: number;
  destroyedDefender: FieldCard | null;
  phoenixRevived: FieldCard | null;
  logMessage: string;
}

export function toFieldCard(card: MaestroCard, revealed = true): FieldCard {
  return {
    ...card,
    currentPoints: card.points,
    shielded: card.id.startsWith('diamant-cosmique'),
    buffedThisTurn: false,
    rebornUsed: false,
    revealed,
  };
}

/**
 * Applique le pouvoir d'invocation d'une carte posée sur le terrain.
 */
export function applyPlayPower(
  played: FieldCard,
  ownField: FieldCard[],
  enemyField: FieldCard[],
  deck: MaestroCard[]
): {
  ownField: FieldCard[];
  enemyField: FieldCard[];
  extraDraws: MaestroCard[];
  remainingDeck: MaestroCard[];
  bonusScore: number;
  destroyedEnemies: FieldCard[];
  effectLog: string | null;
} {
  let nextOwn = ownField.map((c) => ({ ...c }));
  let nextEnemy = enemyField.map((c) => ({ ...c }));
  let remainingDeck = [...deck];
  const extraDraws: MaestroCard[] = [];
  const destroyedEnemies: FieldCard[] = [];
  let bonusScore = 0;
  let effectLog: string | null = null;

  const baseId = played.id.replace(/-\d+$/, '');

  if (baseId === 'maestro-divin') {
    nextOwn = nextOwn.map((c) => ({
      ...c,
      currentPoints: c.currentPoints + 200,
      buffedThisTurn: true,
    }));
    effectLog = '✨ Chant Divin : Tous vos alliés gagnent +200 PTS ce tour !';
  } else if (baseId === 'diamant-cosmique') {
    played.shielded = true;
    effectLog = '💎 Bouclier Diamant activé : bloque la prochaine attaque !';
  } else if (baseId === 'poussiere-cosmique-fusion') {
    const targets = nextEnemy.slice(0, 3);
    destroyedEnemies.push(...targets);
    nextEnemy = nextEnemy.slice(3);
    bonusScore += 1000;
    const drawCount = Math.min(2, remainingDeck.length);
    extraDraws.push(...remainingDeck.slice(0, drawCount));
    remainingDeck = remainingDeck.slice(drawCount);
    effectLog = `🌌 DÉSINTÉGRATION COSMIQUE ! ${targets.length} carte(s) adverse(s) réduites en poussière, +1000 PTS et +${drawCount} carte(s) !`;
  } else if (baseId === 'big-bang') {
    bonusScore += 200;
    effectLog = '💥 Onde Primordiale : +200 PTS bonus !';
  } else if (baseId === 'galaxie-or') {
    bonusScore += 150;
    effectLog = '🌟 Symphonie Dorée : +150 PTS bonus !';
  } else if (baseId === 'aurore-cosmique') {
    bonusScore += 120;
    effectLog = '🌌 Voile Spectral : +120 PTS Maestro !';
  } else if (baseId === 'etoile-filante' && remainingDeck.length > 0) {
    extraDraws.push(remainingDeck[0]);
    remainingDeck = remainingDeck.slice(1);
    effectLog = '🌠 Vœu Stellaire : Vous piochez 1 carte supplémentaire !';
  } else if (baseId === 'lune-bleue' && nextEnemy.length > 0) {
    nextEnemy[0] = {
      ...nextEnemy[0],
      currentPoints: Math.max(50, nextEnemy[0].currentPoints - 100),
    };
    effectLog = `🌙 Mélodie Lunaire : ${nextEnemy[0].name} perd 100 PTS !`;
  } else if (baseId === 'trou-noir' && nextEnemy.length > 0) {
    nextEnemy[0] = {
      ...nextEnemy[0],
      currentPoints: Math.max(50, nextEnemy[0].currentPoints - 150),
    };
    played.currentPoints += 150;
    effectLog = `🕳️ Singularité : Trou Noir aspire 150 PTS à ${nextEnemy[0].name} !`;
  } else if (baseId === 'tempete-solaire') {
    played.currentPoints += 100;
    effectLog = '☀️ Éruption Stellaire : +100 PTS de puissance d’attaque !';
  }

  return {
    ownField: [...nextOwn, played],
    enemyField: nextEnemy,
    extraDraws,
    remainingDeck,
    bonusScore,
    destroyedEnemies,
    effectLog,
  };
}

/**
 * Résout un duel entre une carte attaquante et une carte défenseuse,
 * incluant les faiblesses triangulaires, le Bouclier Diamant et la Renaissance du Phénix.
 */
export function resolveCombat(
  attacker: FieldCard,
  defender: FieldCard
): CombatResolution {
  const attackerBase = attacker.id.replace(/-\d+$/, '');
  const defenderBase = defender.id.replace(/-\d+$/, '');

  // Bouclier Diamant
  if (defender.shielded) {
    defender.shielded = false;
    return {
      attackerWins: false,
      blockedByShield: true,
      weaknessTriggered: false,
      pointsGained: 0,
      destroyedDefender: null,
      phoenixRevived: null,
      logMessage: `💎 Bouclier Diamant ! ${defender.name} bloque totalement l'attaque de ${attacker.name} !`,
    };
  }

  // Faiblesse triangulaire : Maestro Divin <-> Diamant Cosmique <-> Phénix Stellaire
  const weaknessTriggered = defender.weakness === attackerBase;
  const effectiveAttack = attacker.currentPoints + (weaknessTriggered ? 350 : 0);

  if (effectiveAttack >= defender.currentPoints) {
    // Indestructible : Fusion Poussière Cosmique
    if (defenderBase === 'poussiere-cosmique-fusion') {
      return {
        attackerWins: false,
        blockedByShield: false,
        weaknessTriggered,
        pointsGained: 0,
        destroyedDefender: null,
        phoenixRevived: null,
        logMessage: `♾️ ${defender.name} est INDESTRUCTIBLE !`,
      };
    }

    const diff = Math.max(100, effectiveAttack - defender.currentPoints);

    // Renaissance de Feu du Phénix Stellaire
    if (defenderBase === 'phenix-stellaire' && !defender.rebornUsed) {
      const revived: FieldCard = {
        ...defender,
        currentPoints: defender.points + 300,
        rebornUsed: true,
      };
      return {
        attackerWins: true,
        blockedByShield: false,
        weaknessTriggered,
        pointsGained: diff,
        destroyedDefender: null,
        phoenixRevived: revived,
        logMessage: `🔥 ${attacker.name} bat ${defender.name} (+${diff} pts), mais RENAISSANCE DE FEU le ressuscite avec ${revived.currentPoints} PTS !`,
      };
    }

    return {
      attackerWins: true,
      blockedByShield: false,
      weaknessTriggered,
      pointsGained: diff,
      destroyedDefender: defender,
      phoenixRevived: null,
      logMessage: weaknessTriggered
        ? `⚡ FAIBLESSE EXPLOITÉE ! ${attacker.name} pulvérise ${defender.name} (+${diff} pts) !`
        : `⚔️ ${attacker.name} détruit ${defender.name} (+${diff} pts) → Poussière Cosmique !`,
    };
  }

  return {
    attackerWins: false,
    blockedByShield: false,
    weaknessTriggered: false,
    pointsGained: 0,
    destroyedDefender: null,
    phoenixRevived: null,
    logMessage: `🛡️ ${defender.name} (${defender.currentPoints} PTS) résiste à ${attacker.name} (${effectiveAttack} PTS).`,
  };
}

/**
 * Vérifie la condition de Victoire Cosmique (Grand Maestro) :
 * posséder les 3 Inestimables de base + la Fusion en main ou sur le terrain.
 */
export function hasCosmicVictory(cards: MaestroCard[]): boolean {
  const ids = new Set(cards.map((c) => c.id.replace(/-\d+$/, '')));
  return (
    ids.has('maestro-divin') &&
    ids.has('diamant-cosmique') &&
    ids.has('phenix-stellaire') &&
    ids.has('poussiere-cosmique-fusion')
  );
}

/**
 * Retourne la carte Fusion officielle pour le bouton de Fusion Cosmique.
 */
export function getFusionCard(): MaestroCard {
  return (
    MAESTRO_CARDS.find((c) => c.id === 'poussiere-cosmique-fusion') ??
    MAESTRO_CARDS[4]
  );
}
