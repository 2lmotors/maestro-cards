import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Eye,
  Flame,
  Globe,
  LogOut,
  Music,
  RefreshCw,
  ScrollText,
  ShoppingBag,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  buildPlayableDeck,
  MAESTRO_CARDS,
  pickBalancedDrawCard,
  RARITY_CONFIG,
  type MaestroCard,
} from './data/cards';
import {
  applyPlayPower,
  getFusionCard,
  hasCosmicVictory,
  resolveCombat,
  toFieldCard,
  type FieldCard,
} from './engine/gameRules';
import { CosmicArena3D, type AbsorptionVfx, type ArenaBurst } from './components/CosmicArena3D';
import { HubViews } from './components/HubViews';
import { RegistrationModal } from './components/RegistrationModal';
import { WonPileFanModal } from './components/WonPileFanModal';
import { CoinTossModal } from './components/CoinTossModal';
import {
  applyMatchReward,
  loadProfile,
  saveProfile,
  type PlayerProfile,
} from './store/playerProfile';
import { soundEngine } from './audio/soundEngine';
import { MultiplayerModal } from './components/MultiplayerModal';
import {
  confirmCheckout,
  multiplayerClient,
  type OnlineRoomState,
} from './network/multiplayerClient';

type TurnPhase =
  | 'coin_toss'
  | 'initial_draw'
  | 'setup'
  | 'draw'
  | 'play'
  | 'attack'
  | 'ai'
  | 'round_over'
  | 'gameover';
type ActiveScreen = 'arena' | 'inspect' | 'shop' | 'team' | 'leaderboard' | 'rules';

const GOAL_POINTS = 10000;
const ROUNDS_TO_WIN = 3;
const DUST_FOR_FUSION = 4;

export function App() {
  const [screen, setScreen] = useState<ActiveScreen>('arena');
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [showRegistration, setShowRegistration] = useState<boolean>(() => !loadProfile().registered);
  const [showWonFan, setShowWonFan] = useState(false);
  const [showMultiplayer, setShowMultiplayer] = useState(false);
  const [mobileLogsOpen, setMobileLogsOpen] = useState(false);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomState | null>(null);
  const [onlinePlayerId, setOnlinePlayerId] = useState<string | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [inspectedCard, setInspectedCard] = useState<MaestroCard>(MAESTRO_CARDS[1]);

  // État audio
  const [muted, setMuted] = useState(false);
  const [ambientOn, setAmbientOn] = useState(false);

  // État de la partie (35 cartes uniques pour le Joueur + 35 cartes uniques pour l'IA)
  const [playerDeck, setPlayerDeck] = useState<MaestroCard[]>([]);
  const [aiDeck, setAiDeck] = useState<MaestroCard[]>([]);
  const [playerHand, setPlayerHand] = useState<MaestroCard[]>([]);
  const [playerField, setPlayerField] = useState<FieldCard[]>([]);
  const [aiField, setAiField] = useState<FieldCard[]>([]);
  const [playerWonCards, setPlayerWonCards] = useState<MaestroCard[]>([]);
  const [aiWonCards, setAiWonCards] = useState<MaestroCard[]>([]);
  const [cosmicDust, setCosmicDust] = useState<MaestroCard[]>([]);
  const [playerScore, setPlayerScore] = useState(0);
  const [aiScore, setAiScore] = useState(0);
  const [playerRounds, setPlayerRounds] = useState(0);
  const [aiRounds, setAiRounds] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);
  const [playerStartsMatch, setPlayerStartsMatch] = useState(true);
  const [finalWinner, setFinalWinner] = useState<{
    name: string;
    scoreText: string;
    playerWon: boolean;
  } | null>(null);
  const [phase, setPhase] = useState<TurnPhase>('coin_toss');
  const [setupPlacedCount, setSetupPlacedCount] = useState(0);
  const [selectedHandIndex, setSelectedHandIndex] = useState<number | null>(null);
  const [selectedAttackerIndex, setSelectedAttackerIndex] = useState<number | null>(null);
  const [sorcererUsed, setSorcererUsed] = useState(false);
  const [fusionUsed, setFusionUsed] = useState(false);
  const [logs, setLogs] = useState<string[]>([
    'Bienvenue dans l’Arène Maestro Cards ! Objectif : 5 000 pts.',
  ]);
  const [flashColor, setFlashColor] = useState<string | null>(null);
  const [bursts, setBursts] = useState<ArenaBurst[]>([]);
  const [absorption, setAbsorption] = useState<AbsorptionVfx | null>(null);
  const [isResolvingAttack, setIsResolvingAttack] = useState(false);
  const [cinematicBanner, setCinematicBanner] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('checkout') === 'success' && params.get('session_id')) {
      const sessionId = params.get('session_id')!;
      confirmCheckout(sessionId)
        .then((res) => {
          if (res.ok && res.shardsAdded > 0) {
            setProfile((prev) => {
              const updated = { ...prev, starShards: prev.starShards + res.shardsAdded };
              saveProfile(updated);
              return updated;
            });
            setCinematicBanner(`+${res.shardsAdded} ÉCLATS CRÉDITÉS !`);
            setTimeout(() => setCinematicBanner(null), 2600);
          }
        })
        .catch(() => {})
        .finally(() => {
          window.history.replaceState({}, '', window.location.pathname);
        });
    }
  }, []);

  useEffect(() => {
    const unsubscribe = multiplayerClient.subscribe((pkt) => {
      if (pkt.type === 'connected') {
        setOnlinePlayerId(pkt.playerId);
        setOnlineError(null);
      } else if (pkt.type === 'room_state') {
        setOnlineRoom(pkt.room);
        setOnlineError(null);
      } else if (pkt.type === 'match_started') {
        setOnlineRoom(pkt.room);
        setShowMultiplayer(false);
        setScreen('arena');
        setCinematicBanner(`MATCH ${pkt.room.mode.toUpperCase()} LANCÉ !`);
        setTimeout(() => setCinematicBanner(null), 2200);
      } else if (pkt.type === 'game_action') {
        setOnlineRoom(pkt.room);
      } else if (pkt.type === 'left_room') {
        setOnlineRoom(null);
      } else if (pkt.type === 'error') {
        setOnlineError(pkt.error);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!onlineRoom || onlineRoom.status !== 'playing') return;
    multiplayerClient.send({
      type: 'game_action',
      score: playerScore,
      roundWins: playerRounds,
    });
  }, [playerScore, playerRounds, onlineRoom?.code, onlineRoom?.status]);

  const handleConnectAndOnlineAction = async (action: () => void) => {
    setOnlineError(null);
    try {
      await multiplayerClient.connect();
      setOnlinePlayerId(multiplayerClient.playerId);
      action();
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : 'Serveur WebSocket indisponible.'
      );
    }
  };

  const burstIdRef = useRef(1);
  const playerHandRef = useRef<MaestroCard[]>([]);
  const playerDeckRef = useRef<MaestroCard[]>([]);
  playerHandRef.current = playerHand;
  playerDeckRef.current = playerDeck;
  const baseSorcerer = MAESTRO_CARDS[0];
  const playerSorcerer: MaestroCard = profile.avatarDataUrl
    ? { ...baseSorcerer, image: profile.avatarDataUrl, name: profile.username }
    : baseSorcerer;

  const triggerFlash = useCallback((color: string) => {
    setFlashColor(color);
    setTimeout(() => setFlashColor(null), 350);
  }, []);

  const spawnBurst = useCallback(
    (color: string, position: [number, number, number]) => {
      const id = burstIdRef.current++;
      setBursts((prev) => [...prev, { id, color, position }]);
      setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 1300);
    },
    []
  );

  const addLog = useCallback((msg: string) => {
    setLogs((prev) => [msg, ...prev].slice(0, 22));
  }, []);

  const startRound = useCallback((nextRoundNum: number) => {
    const pDeck = buildPlayableDeck().map((c) => ({ ...c, id: `r${nextRoundNum}-p-${c.id}` }));
    const eDeck = buildPlayableDeck().map((c) => ({ ...c, id: `r${nextRoundNum}-ai-${c.id}` }));
    setPlayerDeck(pDeck);
    setAiDeck(eDeck);
    setPlayerHand([]);
    setPlayerField([]);
    setAiField([]);
    setPlayerWonCards([]);
    setAiWonCards([]);
    setCosmicDust([]);
    setPlayerScore(0);
    setAiScore(0);
    setSorcererUsed(false);
    setFusionUsed(false);
    setRoundNumber(nextRoundNum);
    setPhase('initial_draw');
    setSetupPlacedCount(0);
    setSelectedHandIndex(null);
    setSelectedAttackerIndex(null);
    setCinematicBanner(null);
    setLogs([
      `Manche ${nextRoundNum} (Meilleur des 5) : les cartes sont brassées ! Piochez vos 5 cartes au centre.`,
    ]);
  }, []);

  const startNewGame = useCallback(() => {
    setPlayerRounds(0);
    setAiRounds(0);
    setFinalWinner(null);
    startRound(1);
    setPhase('coin_toss');
    setLogs(['Tirage au sort : choisissez Soleil ou Lune pour savoir qui commence !']);
  }, [startRound]);

  useEffect(() => {
    startNewGame();
  }, [startNewGame]);

  const triggerAstralExplosion = useCallback(() => {
    soundEngine.playFusionCinematic();
    triggerFlash('#fde047');
    const colors = ['#fde047', '#38bdf8', '#f472b6', '#c084fc', '#fb923c'];
    const positions: [number, number, number][] = [
      [0, 1.2, 0],
      [-2.8, 1.5, -1.2],
      [2.8, 1.5, -1.2],
      [-2.2, 1.0, 1.5],
      [2.2, 1.0, 1.5],
    ];
    positions.forEach((pos, idx) => {
      window.setTimeout(() => {
        spawnBurst(colors[idx % colors.length], pos);
      }, idx * 140);
    });
  }, [spawnBurst, triggerFlash]);

  // Vérification de fin de MANCHE & VICTOIRE FINALE (3 manches gagnantes)
  useEffect(() => {
    if (phase === 'gameover' || phase === 'round_over' || phase === 'coin_toss') return;
    const cosmicWin = hasCosmicVictory([...playerHand, ...playerField]);
    const pointsWin = playerScore >= GOAL_POINTS;
    const aiWin = aiScore >= GOAL_POINTS;

    if (cosmicWin || pointsWin || aiWin) {
      const wonRound = cosmicWin || pointsWin;
      const nextPlayerRounds = playerRounds + (wonRound ? 1 : 0);
      const nextAiRounds = aiRounds + (wonRound ? 0 : 1);
      setPlayerRounds(nextPlayerRounds);
      setAiRounds(nextAiRounds);

      if (nextPlayerRounds >= ROUNDS_TO_WIN || nextAiRounds >= ROUNDS_TO_WIN) {
        // VICTOIRE FINALE : l'arène se vide en une énorme explosion astrale !
        setPhase('gameover');
        setPlayerHand([]);
        setPlayerField([]);
        setAiField([]);
        setPlayerWonCards([]);
        setAiWonCards([]);
        triggerAstralExplosion();

        const playerWonMatch = nextPlayerRounds >= ROUNDS_TO_WIN;
        const winnerName = playerWonMatch ? profile.username : 'IA Cosmique';
        const reward = applyMatchReward(profile, playerWonMatch, playerScore, fusionUsed ? 1 : 0);
        setProfile(reward.updated);

        setFinalWinner({
          name: winnerName,
          scoreText: `${nextPlayerRounds} - ${nextAiRounds}`,
          playerWon: playerWonMatch,
        });
        addLog(`🌟 VICTOIRE FINALE DE ${winnerName.toUpperCase()} (${nextPlayerRounds} - ${nextAiRounds}) !`);
      } else {
        // Manche terminée : on brasse et on passe à la manche suivante
        setPhase('round_over');
        setCinematicBanner(
          wonRound
            ? `MANCHE ${roundNumber} GAGNÉE ! (${nextPlayerRounds} - ${nextAiRounds})`
            : `MANCHE ${roundNumber} PERDUE... (${nextPlayerRounds} - ${nextAiRounds})`
        );
        soundEngine.playFusionCinematic();
        window.setTimeout(() => {
          startRound(roundNumber + 1);
        }, 2300);
      }
    }
  }, [
    playerScore,
    aiScore,
    playerHand,
    playerField,
    phase,
    playerRounds,
    aiRounds,
    roundNumber,
    profile,
    fusionUsed,
    addLog,
    startRound,
    triggerAstralExplosion,
  ]);

  const handleDrawFromCenterDeck = () => {
    if (phase !== 'initial_draw') return;
    if (!muted && !ambientOn) {
      setAmbientOn(soundEngine.startAmbient());
    }
    if (playerDeck.length === 0 || playerHand.length >= 5) return;

    const [drawn, ...rest] = playerDeck;
    const nextHand = [...playerHand, drawn];
    setPlayerDeck(rest);
    setPlayerHand(nextHand);
    soundEngine.playCardPlay(drawn.rarity);
    spawnBurst('#fde047', [0, 0.8, -0.25]);
    addLog(`✨ Pioche initiale (${nextHand.length}/5) : ${drawn.name} (${drawn.points} PTS).`);

    if (nextHand.length >= 5) {
      // Le paquet central disparaît et l'IA pose ses 2 cartes face cachée pour le combat
      const initialAi = aiDeck.slice(0, 2).map((c) => toFieldCard(c, false));
      setAiDeck(aiDeck.slice(2));
      setAiField(initialAi);
      triggerFlash('#38bdf8');
      setPhase('setup');
      addLog('🃏 Vos 5 cartes sont piochées ! Le paquet disparaît : choisissez 2 cartes à avancer sur le Terrain Bleu.');
    }
  };

  const handleDraw = () => {
    if (phase !== 'draw') return;
    if (!muted && !ambientOn) {
      setAmbientOn(soundEngine.startAmbient());
    }
    if (playerDeck.length === 0) {
      // On finit d'abord les cartes disponibles en main et sur le terrain !
      if (playerHand.length > 0 || playerField.length > 0) {
        setPhase(playerHand.length > 0 ? 'play' : 'attack');
        addLog('📦 Paquet de 35 cartes épuisé : finissez avec vos cartes en main / sur le terrain !');
        return;
      }

      // Seulement quand paquet + main + terrain sont vides : pioche dans les cartes gagnées
      if (playerWonCards.length > 0) {
        const picked = playerWonCards[Math.floor(Math.random() * playerWonCards.length)];
        setPlayerWonCards((prev) => prev.filter((c) => c.id !== picked.id));
        setPlayerHand([picked]);
        soundEngine.playCardPlay(picked.rarity);
        addLog(`♻️ Plus aucune carte disponible : vous piochez ${picked.name} dans vos cartes gagnées !`);
        setPhase('play');
        return;
      }

      // Aucune carte disponible nulle part -> Défaite
      setPhase('gameover');
      setCinematicBanner('DÉFAITE — PLUS DE CARTES !');
      addLog('💀 Plus aucune carte disponible (paquet, main, terrain et tas gagné vides).');
      return;
    }
    const { drawn, remainingDeck } = pickBalancedDrawCard(playerDeck, playerHand);
    setPlayerDeck(remainingDeck);
    setPlayerHand((prev) => [...prev.slice(-2), drawn]);
    soundEngine.playCardPlay(drawn.rarity);
    addLog(`✨ Vous piochez : ${drawn.name} (${drawn.points} pts).`);
    setPhase('play');
  };

  const handlePlayCard = (handIdx: number) => {
    if (phase === 'setup') {
      if (!muted && !ambientOn) {
        setAmbientOn(soundEngine.startAmbient());
      }
      const card = playerHand[handIdx];
      if (!card) return;
      const nextHand = playerHand.filter((_, i) => i !== handIdx);
      const fieldCard = toFieldCard(card);
      setPlayerHand(nextHand);
      setPlayerField((prev) => [...prev, fieldCard]);
      setPlayerScore((s) => s + card.points);
      soundEngine.playCardPlay(card.rarity);
      triggerFlash(card.accentColor);
      spawnBurst(card.accentColor, [0, 0.8, 1.05]);

      const nextCount = setupPlacedCount + 1;
      setSetupPlacedCount(nextCount);
      if (nextCount >= 2) {
        const youStartThisRound = roundNumber % 2 === 1 ? playerStartsMatch : !playerStartsMatch;
        if (youStartThisRound) {
          setPhase('attack');
          addLog(`🃏 ${card.name} posée ! À vous de commencer : sélectionnez une carte du Terrain Bleu pour attaquer !`);
        } else {
          addLog(`🃏 ${card.name} posée ! L’adversaire a l’initiative pour cette manche...`);
          runAiTurn(aiDeck, aiField, [...playerField, fieldCard], aiWonCards);
        }
      } else {
        addLog(`🃏 ${card.name} posée (${nextCount}/2). Choisissez encore 1 carte !`);
      }
      return;
    }

    if (phase !== 'play') return;
    const card = playerHand[handIdx];
    if (!card) return;

    setSelectedHandIndex(handIdx);
    const nextHand = playerHand.filter((_, i) => i !== handIdx);
    const fieldCard = toFieldCard(card);

    const result = applyPlayPower(fieldCard, playerField, aiField, playerDeck);

    let updatedHand = [...nextHand, ...result.extraDraws];
    let updatedDeck = [...result.remainingDeck];

    // Pioche automatiquement 1 carte pour garder 3 cartes en main + 2 sur le terrain = 5 total
    while (updatedHand.length < 3 && updatedDeck.length > 0) {
      const [drawn, ...restDeck] = updatedDeck;
      updatedDeck = restDeck;
      updatedHand = [...updatedHand, drawn];
      addLog(`✨ Pioche automatique : ${drawn.name} (${drawn.points} pts).`);
    }

    setPlayerHand(updatedHand.slice(0, 3));
    setPlayerField(result.ownField.slice(-2));
    setAiField(result.enemyField);
    setPlayerDeck(updatedDeck);
    if (result.destroyedEnemies.length > 0) {
      setCosmicDust((d) => [...d, ...result.destroyedEnemies]);
      setPlayerWonCards((w) => [...w, ...result.destroyedEnemies]);
    }
    setSelectedHandIndex(null);

    soundEngine.playCardPlay(card.rarity);
    triggerFlash(card.accentColor);
    spawnBurst(card.accentColor, [0, 0.8, 1.05]);

    if (card.rarity === 'inestimable') {
      setCinematicBanner(`INVOCATION : ${card.name}`);
      soundEngine.playFusionCinematic();
      setTimeout(() => setCinematicBanner(null), 2200);
    }

    const totalGain = card.points + result.bonusScore;
    setPlayerScore((s) => s + totalGain);
    addLog(`🃏 Vous avancez ${card.name} en combat (+${card.points} pts).`);
    if (result.effectLog) addLog(result.effectLog);

    runAiTurn(aiDeck, result.enemyField, result.ownField.slice(-2), aiWonCards);
  };

  const handleSorcererMagic = () => {
    if (sorcererUsed || phase === 'ai' || phase === 'gameover') return;
    const commonIdx = playerHand.findIndex((c) => c.rarity === 'commune');
    if (commonIdx === -1) {
      addLog('🧙‍♂️ Magie du Maître : Aucune carte Commune dans votre main à transformer.');
      return;
    }
    const target = playerHand[commonIdx];
    const upgraded: MaestroCard = {
      ...target,
      name: `${target.name} (Éveillée)`,
      rarity: 'rare',
      points: target.points + 250,
      accentColor: '#38bdf8',
      holoIntensity: 0.55,
    };
    setPlayerHand((prev) => prev.map((c, i) => (i === commonIdx ? upgraded : c)));
    setSorcererUsed(true);
    soundEngine.playCardPlay('chef');
    triggerFlash('#fbbf24');
    spawnBurst('#fbbf24', [-5.7, 1.0, 1.6]);
    addLog(`🧙‍♂️ Magie du Maître ! ${target.name} devient Rare (+250 pts → ${upgraded.points} PTS).`);
  };

  const handleTriggerFusion = () => {
    if (fusionUsed || cosmicDust.length < DUST_FOR_FUSION || phase !== 'play') return;
    const fusionCard = getFusionCard();
    const fieldFusion = toFieldCard(fusionCard);
    const result = applyPlayPower(fieldFusion, playerField, aiField, playerDeck);

    setPlayerField(result.ownField.slice(-4));
    setAiField(result.enemyField);
    setPlayerDeck([...result.remainingDeck, ...result.extraDraws]);
    setCosmicDust((d) => [...d.slice(DUST_FOR_FUSION), ...result.destroyedEnemies]);
    setFusionUsed(true);

    setCinematicBanner('FUSION : POUSSIÈRE COSMIQUE !');
    soundEngine.playFusionCinematic();
    triggerFlash('#e879f9');
    spawnBurst('#e879f9', [0, 1.2, 0]);
    setTimeout(() => setCinematicBanner(null), 2400);

    setPlayerScore((s) => s + fusionCard.points + result.bonusScore);
    if (result.effectLog) addLog(result.effectLog);
    setPhase('attack');
  };

  const runAiTurn = useCallback(
    (
      currentAiDeck: MaestroCard[],
      currentAiField: FieldCard[],
      currentPlayerField: FieldCard[],
      currentAiWon: MaestroCard[]
    ) => {
      setPhase('ai');
      setTimeout(() => {
        let nextAiDeck = [...currentAiDeck];
        let nextAiField = [...currentAiField];
        let nextPlayerField = [...currentPlayerField];
        let nextAiWon = [...currentAiWon];

        // L'IA maintient au minimum 2 cartes sur son terrain rouge et pioche dans son tas gagné uniquement si pioche + terrain vides
        const cardsToPlay = Math.max(1, 2 - nextAiField.length);
        for (let step = 0; step < cardsToPlay && nextAiField.length < 4; step++) {
          let drawnAiCard: MaestroCard | null = null;
          if (nextAiDeck.length > 0) {
            drawnAiCard = nextAiDeck[0];
            nextAiDeck = nextAiDeck.slice(1);
          } else if (nextAiField.length === 0 && nextAiWon.length > 0) {
            const pool = nextAiWon;
            drawnAiCard = pool[Math.floor(Math.random() * pool.length)];
            nextAiWon = nextAiWon.filter((c) => c.id !== drawnAiCard!.id);
            setAiWonCards(nextAiWon);
          }

          if (drawnAiCard) {
            const aiFieldCard = toFieldCard(drawnAiCard, false);
            const aiRes = applyPlayPower(aiFieldCard, nextAiField, nextPlayerField, nextAiDeck);
            nextAiDeck = aiRes.remainingDeck;
            nextAiField = aiRes.ownField.slice(-4);
            nextPlayerField = aiRes.enemyField;

            setAiDeck(nextAiDeck);
            setAiField(nextAiField);
            setPlayerField(nextPlayerField);
            setAiScore((s) => s + drawnAiCard.points + aiRes.bonusScore);
            if (aiRes.destroyedEnemies.length > 0) {
              setCosmicDust((d) => [...d, ...aiRes.destroyedEnemies]);
              setAiWonCards((w) => [...w, ...aiRes.destroyedEnemies]);
            }
            soundEngine.playCardPlay(drawnAiCard.rarity);
            triggerFlash('#fb7185');
            spawnBurst('#fb7185', [0, 0.8, -1.9]);
            addLog('🤖 L’IA pose une carte face cachée sur le terrain rouge.');
          }
        }

        // L'IA attaque avec animation visible contre vos cartes sur le terrain bleu
        if (nextAiField.length > 0 && nextPlayerField.length > 0) {
          const aiIdx = Math.floor(Math.random() * nextAiField.length);
          const playerIdx = Math.floor(Math.random() * nextPlayerField.length);
          const attacker = { ...nextAiField[aiIdx], revealed: true };
          const target = nextPlayerField[playerIdx];

          // 1. L'IA révèle sa carte attaquante
          nextAiField[aiIdx] = attacker;
          setAiField([...nextAiField]);
          soundEngine.playHover();
          triggerFlash('#fb7185');
          addLog(`⚔️ L’IA attaque votre ${target.name} avec ${attacker.name} (${attacker.currentPoints} PTS) !`);

          const aiX = (aiIdx - (nextAiField.length - 1) / 2) * 1.78;
          const playerX = (playerIdx - (nextPlayerField.length - 1) / 2) * 1.52;
          const aiPos: [number, number, number] = [aiX, 0.75, -1.75];
          const playerPos: [number, number, number] = [playerX, 0.75, 1.05];

          // 2. Résolution animée avec vortex d'absorption
          window.setTimeout(() => {
            const combat = resolveCombat(attacker, target);
            let finalAiField = [...nextAiField];
            let finalPlayerField = [...nextPlayerField];

            if (combat.attackerWins) {
              setAiScore((s) => s + combat.pointsGained);
              soundEngine.playAttack(false);
              triggerFlash('#fb7185');
              setAbsorption({
                id: Date.now(),
                from: playerPos,
                to: aiPos,
                color: '#fb7185',
              });
              spawnBurst('#fb7185', playerPos);

              if (combat.phoenixRevived) {
                finalPlayerField[playerIdx] = combat.phoenixRevived;
              } else if (combat.destroyedDefender) {
                setCosmicDust((d) => [...d, combat.destroyedDefender!]);
                setAiWonCards((w) => [...w, combat.destroyedDefender!]);
                finalPlayerField = nextPlayerField.filter((_, idx) => idx !== playerIdx);
              }
              // La carte IA qui a attaqué quitte aussi l'arène après l'assaut
              setCosmicDust((d) => [...d, attacker]);
              finalAiField = nextAiField.filter((_, idx) => idx !== aiIdx);
              addLog(`💥 ${attacker.name} avale votre ${target.name} (+${combat.pointsGained} pts IA) et les cartes jouées quittent l'arène !`);
            } else if (combat.blockedByShield) {
              soundEngine.playAttack(true);
              spawnBurst('#38bdf8', playerPos);
              // Les deux cartes jouées quittent l'arène après l'attaque
              finalAiField = nextAiField.filter((_, idx) => idx !== aiIdx);
              finalPlayerField = nextPlayerField.filter((_, idx) => idx !== playerIdx);
              addLog(combat.logMessage);
            } else {
              // Votre carte sur le terrain défend et avale l'attaquant IA, puis les deux quittent l'arène !
              setPlayerScore((s) => s + 120);
              soundEngine.playAttack(true);
              triggerFlash('#38bdf8');
              setAbsorption({
                id: Date.now(),
                from: aiPos,
                to: playerPos,
                color: '#38bdf8',
              });
              spawnBurst('#38bdf8', aiPos);
              setCosmicDust((d) => [...d, attacker, target]);
              setPlayerWonCards((w) => [...w, attacker]);
              finalAiField = nextAiField.filter((_, idx) => idx !== aiIdx);
              finalPlayerField = nextPlayerField.filter((_, idx) => idx !== playerIdx);
              addLog(`🛡️ Votre ${target.name} contre-attaque et avale ${attacker.name} !`);
            }

            // Toujours maintenir 2 cartes sur le Terrain Rouge de l'IA après son combat
            while (finalAiField.length < 2 && nextAiDeck.length > 0) {
              const [extraAi, ...restAi] = nextAiDeck;
              nextAiDeck = restAi;
              finalAiField.push(toFieldCard(extraAi, false));
            }
            setAiDeck(nextAiDeck);

            // Maintenir exactement 2 cartes avancées sur le Terrain Bleu + 3 cartes en main (total 5)
            let h = [...playerHandRef.current];
            let d = [...playerDeckRef.current];
            const pField = [...finalPlayerField];
            while (pField.length < 2 && h.length > 0) {
              const [promoted, ...restH] = h;
              h = restH;
              pField.push(toFieldCard(promoted));
            }
            while (h.length < 3 && d.length > 0) {
              const [drawn, ...restD] = d;
              d = restD;
              h.push(drawn);
            }
            setPlayerHand(h.slice(0, 3));
            setPlayerDeck(d);
            setPlayerField(pField.slice(0, 2));

            setAiField(finalAiField);
            window.setTimeout(() => setAbsorption(null), 800);
            setPhase(pField.length > 0 ? 'attack' : 'play');
            addLog('⚔️ À votre tour : sélectionnez une de vos 2 cartes pour attaquer !');
          }, 850);
          return;
        }

        setPhase(nextPlayerField.length > 0 ? 'attack' : 'play');
        addLog('⚔️ À votre tour : sélectionnez une de vos cartes pour attaquer !');
      }, 950);
    },
    [addLog, spawnBurst, triggerFlash]
  );

  const handleSelectAttacker = (idx: number) => {
    if (phase !== 'attack') return;
    setSelectedAttackerIndex(idx);
    soundEngine.playHover();
  };

  const handleTargetAiCard = (aiIdx: number) => {
    if (phase !== 'attack' || selectedAttackerIndex === null || isResolvingAttack) return;
    const attackerIdx = selectedAttackerIndex;
    const attacker = playerField[attackerIdx];
    const defender = aiField[aiIdx];
    if (!attacker || !defender) return;

    setIsResolvingAttack(true);
    // 1. Retourner la carte adverse pour révéler sa valeur
    const revealedAi = aiField.map((c, i) => (i === aiIdx ? { ...c, revealed: true } : c));
    setAiField(revealedAi);
    soundEngine.playHover();
    addLog(`👁️ Révélation : ${defender.name} (${defender.currentPoints} PTS) !`);

    const aiX = (aiIdx - (aiField.length - 1) / 2) * 1.78;
    const playerX = (attackerIdx - (playerField.length - 1) / 2) * 1.52;
    const aiPos: [number, number, number] = [aiX, 0.75, -1.75];
    const playerPos: [number, number, number] = [playerX, 0.75, 1.05];

    // 2. Laisser le temps de voir le retournement puis résoudre l'absorption
    window.setTimeout(() => {
      const combat = resolveCombat(attacker, defender);
      let nextAiField = [...revealedAi];
      let nextPlayerField = [...playerField];

      if (combat.attackerWins) {
        setPlayerScore((s) => s + combat.pointsGained);
        soundEngine.playAttack(true);
        triggerFlash('#38bdf8');
        setAbsorption({
          id: Date.now(),
          from: aiPos,
          to: playerPos,
          color: '#38bdf8',
        });
        spawnBurst(attacker.accentColor, aiPos);

        // Une fois utilisée en combat, la carte ne reste pas en jeu et une nouvelle carte est piochée
        nextPlayerField = playerField.filter((_, i) => i !== attackerIdx);
        setPlayerField(nextPlayerField);

        // Une fois l'attaque terminée, les deux cartes jouées quittent l'arène
        nextPlayerField = playerField.filter((_, i) => i !== attackerIdx);
        setPlayerField(nextPlayerField);

        if (combat.phoenixRevived) {
          // Même ressuscité, Phénix Stellaire reste face cachée sur le terrain adverse
          nextAiField[aiIdx] = { ...combat.phoenixRevived, revealed: false };
        } else if (combat.destroyedDefender) {
          setCosmicDust((d) => [...d, combat.destroyedDefender!]);
          setPlayerWonCards((w) => [...w, combat.destroyedDefender!]);
          nextAiField = revealedAi.filter((_, i) => i !== aiIdx);
        } else {
          nextAiField = revealedAi.filter((_, i) => i !== aiIdx);
        }
        setAiField(nextAiField);
        addLog(`🌀 ABSORPTION ! ${attacker.name} avale ${defender.name} (+${combat.pointsGained} score) puis les cartes quittent l'arène !`);
      } else if (combat.blockedByShield) {
        soundEngine.playAttack(false);
        spawnBurst('#38bdf8', aiPos);
        nextPlayerField = playerField.filter((_, i) => i !== attackerIdx);
        nextAiField = revealedAi.filter((_, i) => i !== aiIdx);
        setPlayerField(nextPlayerField);
        setAiField(nextAiField);
        addLog(combat.logMessage);
      } else {
        // Plus faible : la carte adverse avale votre carte, puis les deux quittent l'arène !
        soundEngine.playAttack(false);
        triggerFlash('#fb7185');
        setAbsorption({
          id: Date.now(),
          from: playerPos,
          to: aiPos,
          color: '#fb7185',
        });
        spawnBurst('#fb7185', playerPos);

        setCosmicDust((d) => [...d, attacker, defender]);
        setAiWonCards((w) => [...w, attacker]);
        nextAiField = revealedAi.filter((_, i) => i !== aiIdx);
        nextPlayerField = playerField.filter((_, i) => i !== attackerIdx);
        setAiField(nextAiField);
        setPlayerField(nextPlayerField);
        addLog(`🕳️ DÉVORÉE ! ${defender.name} (${defender.currentPoints} PTS) avale votre ${attacker.name} !`);
      }

      // 3. L'adversaire garde toujours 2 cartes sur son Terrain Rouge si possible
      let updatedAiDeck = [...aiDeck];
      while (nextAiField.length < 2 && updatedAiDeck.length > 0) {
        const [refillAi, ...restAiDeck] = updatedAiDeck;
        updatedAiDeck = restAiDeck;
        nextAiField = [...nextAiField, toFieldCard(refillAi, false)];
      }
      setAiDeck(updatedAiDeck);
      setAiField(nextAiField);

      window.setTimeout(() => setAbsorption(null), 800);
      setSelectedAttackerIndex(null);
      setIsResolvingAttack(false);

      // Après votre attaque, vous choisissez 1 carte de votre main pour la mettre en combat (+1 pioche auto)
      if (playerHand.length > 0) {
        setPhase('play');
        addLog('🃏 Choisissez 1 carte de votre main pour remplacer celle jouée en combat !');
      } else {
        setPhase('draw');
      }
    }, 700);
  };

  const handleSkipAttack = () => {
    if (phase !== 'attack' && phase !== 'play') return;
    setSelectedAttackerIndex(null);
    runAiTurn(aiDeck, aiField, playerField, aiWonCards);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (next) setAmbientOn(false);
  };

  const handleToggleAmbient = () => {
    if (muted) return;
    const active = soundEngine.toggleAmbient();
    setAmbientOn(active);
  };

  const canFuse = !fusionUsed && cosmicDust.length >= DUST_FOR_FUSION && phase === 'play';

  return (
    <div className="app-shell">
      <CosmicArena3D
        mode={screen === 'inspect' ? 'inspect' : 'arena'}
        phase={phase}
        playerHand={playerHand}
        playerField={playerField}
        aiField={aiField}
        playerWonCards={playerWonCards}
        aiWonCards={aiWonCards}
        playerSorcerer={playerSorcerer}
        aiSorcerer={baseSorcerer}
        playerName={profile.username}
        selectedHandIndex={selectedHandIndex}
        selectedAttackerIndex={selectedAttackerIndex}
        inspectedCard={inspectedCard}
        flashColor={flashColor}
        bursts={bursts}
        absorption={absorption}
        onDrawFromCenterDeck={handleDrawFromCenterDeck}
        onPlayCard={handlePlayCard}
        onSelectAttacker={handleSelectAttacker}
        onTargetAiCard={handleTargetAiCard}
        onOpenWonPile={() => setShowWonFan(true)}
      />

      {/* HUD SUPÉRIEUR */}
      <div className="hud-top">
        <div
          className="hud-panel"
          style={{ cursor: 'pointer' }}
          onClick={() => setShowRegistration(true)}
          title="Modifier mon pseudo et mon avatar"
        >
          <div className="brand-title">MAESTRO CARDS • {profile.username}</div>
          <div style={{ fontSize: '0.72rem', color: '#fde047', fontWeight: 700 }}>
            Niv. {profile.level} • {profile.starShards} Éclats • {profile.elo} ELO (Modifier Avatar)
          </div>
        </div>

        <div className="hud-panel score-bar-wrap">
          <div className="score-box">
            <span className="score-label">
              {profile.username} • Manches : {playerRounds}/{ROUNDS_TO_WIN}
            </span>
            <span className="score-value score-player">
              {playerScore} / {GOAL_POINTS}
            </span>
            <div className="progress-track">
              <div
                className="progress-fill-player"
                style={{ width: `${Math.min(100, (playerScore / GOAL_POINTS) * 100)}%` }}
              />
            </div>
          </div>

          <div className="score-box">
            <span className="score-label">
              IA Cosmique • Manches : {aiRounds}/{ROUNDS_TO_WIN}
            </span>
            <span className="score-value score-ai">
              {aiScore} / {GOAL_POINTS}
            </span>
            <div className="progress-track">
              <div
                className="progress-fill-ai"
                style={{ width: `${Math.min(100, (aiScore / GOAL_POINTS) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="hud-panel" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button
            className={`btn ${screen === 'arena' ? 'btn-active' : ''}`}
            onClick={() => setScreen('arena')}
          >
            <Swords size={15} /> Arène
          </button>
          <button
            className={`btn ${screen === 'inspect' ? 'btn-active' : ''}`}
            onClick={() => setScreen('inspect')}
          >
            <Eye size={15} /> Holo 3D
          </button>
          <button
            className={`btn ${screen === 'shop' ? 'btn-active' : ''}`}
            onClick={() => setScreen('shop')}
          >
            <ShoppingBag size={15} /> Boutique
          </button>
          <button
            className={`btn ${screen === 'team' ? 'btn-active' : ''}`}
            onClick={() => setScreen('team')}
          >
            <Users size={15} /> Équipe
          </button>
          <button
            className={`btn ${screen === 'leaderboard' ? 'btn-active' : ''}`}
            onClick={() => setScreen('leaderboard')}
          >
            <Trophy size={15} /> Classement
          </button>
          <button
            className={`btn ${screen === 'rules' ? 'btn-active' : ''}`}
            onClick={() => setScreen('rules')}
          >
            <BookOpen size={15} /> Règles
          </button>
          <button
            className={`btn ${onlineRoom ? 'btn-active' : ''}`}
            onClick={() => setShowMultiplayer(true)}
            title="Multijoueur en ligne 1v1 & Équipe 4v4"
          >
            <Globe size={15} color={onlineRoom ? '#4ade80' : '#38bdf8'} />
            {onlineRoom ? `${onlineRoom.code} (${onlineRoom.mode})` : 'En ligne'}
          </button>
          <button className="btn" onClick={handleToggleAmbient} title="Musique cosmique">
            <Music size={15} color={ambientOn ? '#fde047' : '#94a3b8'} />
          </button>
          <button className="btn" onClick={toggleMute} title="Son">
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
        </div>
      </div>

      {/* BANDEAU SCORE MULTIJOUEUR EN LIGNE */}
      {screen === 'arena' && onlineRoom && (
        <div
          className="hud-panel"
          style={{
            position: 'fixed',
            top: 76,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 25,
            display: 'flex',
            gap: 14,
            alignItems: 'center',
            padding: '6px 14px',
            fontSize: '0.8rem',
          }}
        >
          <span style={{ color: '#4ade80', fontWeight: 800 }}>
            🌐 {onlineRoom.mode.toUpperCase()} • {onlineRoom.code}
          </span>
          <span style={{ color: '#38bdf8', fontWeight: 700 }}>
            Équipe A : {onlineRoom.teamAScore} PTS
          </span>
          <span style={{ color: '#94a3b8' }}>vs</span>
          <span style={{ color: '#fb7185', fontWeight: 700 }}>
            Équipe B : {onlineRoom.teamBScore} PTS
          </span>
          <button
            className="btn"
            style={{ padding: '3px 8px', fontSize: '0.72rem' }}
            onClick={() => setShowMultiplayer(true)}
          >
            Salon
          </button>
        </div>
      )}

      {/* VUES HUB (Boutique, Équipe 4 max, Classements, Règles) */}
      {(screen === 'shop' || screen === 'team' || screen === 'leaderboard' || screen === 'rules') && (
        <HubViews activeTab={screen} profile={profile} onUpdateProfile={setProfile} />
      )}

      {/* MODE GALERIE HOLO 3D */}
      {screen === 'inspect' && (
        <div className="hud-panel inspect-drawer">
          <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: 4 }}>
            Catalogue ({MAESTRO_CARDS.length} cartes)
          </div>
          {MAESTRO_CARDS.map((c) => (
            <button
              key={c.id}
              className={`inspect-item ${inspectedCard.id === c.id ? 'selected' : ''}`}
              onClick={() => {
                setInspectedCard(c);
                soundEngine.playCardPlay(c.rarity);
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{c.name}</div>
                <div
                  style={{
                    fontSize: '0.7rem',
                    color: RARITY_CONFIG[c.rarity].color,
                  }}
                >
                  {RARITY_CONFIG[c.rarity].label}
                </div>
              </div>
              <span style={{ fontWeight: 800, color: '#fde047', fontSize: '0.8rem' }}>
                {c.points}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* PANNEAU DE CONTRÔLE ARÈNE */}
      {screen === 'arena' && (
        <>
          <div className={`hud-side ${mobileLogsOpen ? 'hud-side-open' : ''}`}>
            <button
              className="btn mobile-logs-toggle"
              onClick={() => setMobileLogsOpen((o) => !o)}
            >
              <ScrollText size={14} color="#fde047" />
              <span>{mobileLogsOpen ? 'Fermer Journal' : `Journal (${logs.length})`}</span>
            </button>
            <div className="hud-side-content">
              <div className="hud-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="phase-badge">
                    Phase :{' '}
                    {phase === 'initial_draw'
                      ? `Pioche initiale (${playerHand.length}/5)`
                      : phase === 'setup'
                      ? `0. Choix initial (${setupPlacedCount}/2)`
                      : phase === 'draw'
                      ? '1. Piocher'
                      : phase === 'play'
                      ? '2. Jouer une carte'
                      : phase === 'attack'
                      ? '3. Attaquer'
                      : phase === 'ai'
                      ? 'Tour de l’IA...'
                      : 'Partie Terminée'}
                  </span>
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                    Pioche : {playerDeck.length} • IA : {aiDeck.length}
                  </span>
                </div>
                <p style={{ fontSize: '0.76rem', color: '#cbd5e1', marginTop: 8 }}>
                  {phase === 'initial_draw' &&
                    `Cliquez sur le paquet central (${playerHand.length}/5) pour piocher vos 5 premières cartes !`}
                  {phase === 'setup' &&
                    `Cliquez sur ${2 - setupPlacedCount} carte(s) de votre main pour la poser sur le Terrain Bleu.`}
                  {phase === 'draw' &&
                    (playerDeck.length > 0
                      ? 'Cliquez sur « Piocher 1 carte » pour commencer votre tour.'
                      : 'Vos 35 cartes sont épuisées ! Piochez aléatoirement dans vos cartes gagnées.')}
                  {phase === 'play' &&
                    'Choisissez 1 carte de votre main en bas pour la mettre en combat (une nouvelle carte sera piochée).'}
                  {phase === 'attack' &&
                    (aiField.length === 0
                      ? 'Terrain IA vide ! Cliquez sur « Fin de tour » pour que l’IA pose de nouvelles cartes.'
                      : selectedAttackerIndex === null
                      ? 'Sélectionnez une de vos cartes sur le terrain bleu, puis cliquez sur une carte IA.'
                      : 'Ciblez maintenant une carte ennemie en haut pour lancer l’attaque !')}
                  {phase === 'ai' && 'L’IA cosmique prépare sa riposte...'}
                </p>
                <div style={{ fontSize: '0.74rem', color: '#e879f9', marginTop: 8 }}>
                  ✨ Poussière Cosmique : {cosmicDust.length} / {DUST_FOR_FUSION} pour Fusion
                </div>
              </div>

              <div className="hud-panel">
                <div style={{ fontWeight: 700, fontSize: '0.8rem', marginBottom: 6 }}>
                  Journal de Duel
                </div>
                <div className="log-list">
                  {logs.map((entry, idx) => (
                    <div key={idx} className="log-entry">
                      {entry}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="hud-bottom-controls">
            <div className="hud-panel" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                className="btn btn-primary"
                disabled={phase !== 'draw'}
                onClick={handleDraw}
              >
                <Sparkles size={16} /> Piocher 1 carte
              </button>
              <button
                className="btn"
                disabled={sorcererUsed || phase === 'ai' || phase === 'gameover'}
                onClick={handleSorcererMagic}
                title="Transforme 1 carte Commune de votre main en Rare (+250 PTS)"
              >
                <Wand2 size={16} color="#fbbf24" /> Magie du Sorcier
              </button>
              <button
                className={`btn ${canFuse ? 'btn-primary' : ''}`}
                disabled={!canFuse}
                onClick={handleTriggerFusion}
                title="Sacrifie 4 cartes de Poussière Cosmique pour invoquer la Fusion 1500 PTS"
              >
                <Flame size={16} color="#e879f9" /> Fusion ({cosmicDust.length}/{DUST_FOR_FUSION})
              </button>
              <button
                className="btn"
                disabled={phase !== 'attack' && phase !== 'play'}
                onClick={handleSkipAttack}
              >
                <Zap size={16} /> Fin de tour
              </button>
              <button className="btn" onClick={startNewGame}>
                <RefreshCw size={16} /> Rejouer
              </button>
            </div>
          </div>
        </>
      )}

      {/* BANNIÈRE CINÉMATIQUE */}
      {cinematicBanner && (
        <div className="cinematic-banner">
          <div className="cinematic-text">{cinematicBanner}</div>
        </div>
      )}

      {/* LANCER DE PIÈCE INITIAL (DÉBUT DE PARTIE) */}
      {phase === 'coin_toss' && !showRegistration && (
        <CoinTossModal
          playerName={profile.username}
          onComplete={(playerStarts) => {
            setPlayerStartsMatch(playerStarts);
            setPhase('initial_draw');
            addLog(
              playerStarts
                ? `🪙 Pile ou Face gagné ! ${profile.username} commence. Piochez vos 5 cartes au centre.`
                : '🪙 L’IA gagne le tirage ! Piochez vos 5 cartes au centre puis l’IA ouvrira le combat.'
            );
          }}
        />
      )}

      {/* ÉCRAN DE VICTOIRE FINALE (3 MANCHES GAGNANTES) */}
      {finalWinner && (
        <div className="modal-backdrop">
          <div className="final-victory-card">
            <div style={{ fontSize: '0.85rem', letterSpacing: '0.15em', color: '#38bdf8', fontWeight: 700 }}>
              FIN DU MATCH — MEILLEUR DES 5 MANCHES
            </div>
            <h1 className="cinematic-text" style={{ fontSize: '2.2rem', margin: '14px 0' }}>
              {finalWinner.playerWon ? 'VICTOIRE FINALE !' : 'DÉFAITE FINALE...'}
            </h1>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fde047', marginBottom: 8 }}>
              Vainqueur : {finalWinner.name}
            </div>
            <div style={{ fontSize: '1.05rem', color: '#cbd5e1', marginBottom: 24 }}>
              Score final des manches : <strong>{finalWinner.scoreText}</strong>
            </div>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" onClick={startNewGame}>
                <RefreshCw size={16} /> Rejouer une partie
              </button>
              <button
                className="btn"
                onClick={() => {
                  setFinalWinner(null);
                  setScreen('leaderboard');
                  soundEngine.stopAmbient();
                }}
              >
                <LogOut size={16} /> Quitter
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VISIONNEUSE EN ÉVENTAIL DES CARTES GAGNÉES */}
      {showWonFan && playerWonCards.length > 0 && (
        <WonPileFanModal
          cards={playerWonCards}
          onClose={() => setShowWonFan(false)}
        />
      )}

      {/* MODAL MULTIJOUEUR TEMPS RÉEL (1v1 & 4v4) */}
      {showMultiplayer && (
        <MultiplayerModal
          profile={profile}
          room={onlineRoom}
          playerId={onlinePlayerId}
          connectionError={onlineError}
          onClose={() => setShowMultiplayer(false)}
          onConnectAndAction={handleConnectAndOnlineAction}
        />
      )}

      {/* INSCRIPTION / AVATAR PERSONNALISÉ */}
      {showRegistration && (
        <RegistrationModal
          initialUsername={profile.username}
          initialAvatar={profile.avatarDataUrl}
          canClose={profile.registered}
          onClose={() => setShowRegistration(false)}
          onSave={(username, avatarDataUrl) => {
            const updated: PlayerProfile = {
              ...profile,
              registered: true,
              username,
              avatarDataUrl,
              team: {
                ...profile.team,
                members: profile.team.members.map((m, idx) =>
                  idx === 0 ? { ...m, name: `${username} (Vous)` } : m
                ),
              },
            };
            saveProfile(updated);
            setProfile(updated);
            setShowRegistration(false);
          }}
        />
      )}
    </div>
  );
}

export default App;
