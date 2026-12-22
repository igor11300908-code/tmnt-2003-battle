import React, { useEffect, useRef, useState } from 'react';
import {
  canPlayCardAt,
  computeCardPower,
  computeLocationPower,
  getEffectiveCost,
  getRemainingEnergy,
  getTurnRevealFirst,
  playerRetreat,
  playerSnap,
  previewCardScoreInLocation,
  queuePlayerCard,
  resolveTurn,
  unqueuePlayerCard,
} from '../game/engine';
import { getCardDef } from '../game/catalog';
import { FACTION_META, getFactionAbilityInfo } from '../game/factions';
import { getRankProgress } from '../game/progression';
import { QuestMetric } from '../game/quests';
import { sfx } from '../game/sound';
import { CardDef, Faction, GameState } from '../game/types';
import { CardView, HoverPayload } from './CardView';
import { BattleVfx3D, BattleVfxHandle } from './BattleVfx3D';
import { Flame, FlaskConical, Lock, RotateCcw, ShoppingBag, Sparkles, Swords, Trophy, Wind, Zap } from 'lucide-react';

export interface PvpBattleConfig {
  opponentName: string;
  waitingForOpponent: boolean;
  opponentReady: boolean;
  onSubmitTurn: () => void;
  onSnap: () => void;
  onRetreat: () => void;
  onRematch: () => void;
  onLeavePvp: () => void;
}

interface BattleArenaProps {
  game: GameState;
  setGame: React.Dispatch<React.SetStateAction<GameState>>;
  rankCubes: number;
  rankPoints: number;
  coins: number;
  onMatchEnd: (
    winner: 'player' | 'ai' | 'draw',
    cubesDelta: number,
    coinsEarned: number,
    rankPointsEarned: number
  ) => void;
  onNewMatch: () => void;
  onOpenShop: () => void;
  onOpenDeckBuilder: () => void;
  onInspectCard: (card: CardDef) => void;
  onHoverCard: (payload: HoverPayload | null) => void;
  onTrackQuest?: (deltas: Partial<Record<QuestMetric, number>>) => void;
  pvpConfig?: PvpBattleConfig | null;
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  game,
  setGame,
  rankCubes,
  rankPoints,
  coins,
  onMatchEnd,
  onNewMatch,
  onOpenShop,
  onOpenDeckBuilder,
  onInspectCard,
  onHoverCard,
  onTrackQuest,
  pvpConfig,
}) => {
  const vfxRef = useRef<BattleVfxHandle>(null);
  const locRefs = useRef<Array<HTMLElement | null>>([null, null, null]);
  const [selectedCardUid, setSelectedCardUid] = useState<string | null>(null);
  const [pointerDrag, setPointerDrag] = useState<{
    uid: string;
    startX: number;
    startY: number;
    x: number;
    y: number;
    vx: number;
    active: boolean;
    hoverLoc: number | null;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const [matchReported, setMatchReported] = useState(false);
  const [lastCoinsEarned, setLastCoinsEarned] = useState(0);
  const [lastRankEarned, setLastRankEarned] = useState(0);
  const [rankedUpFrom, setRankedUpFrom] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);
  const [hiddenRevealUids, setHiddenRevealUids] = useState<Set<string>>(() => new Set());
  const [isRevealingTurn, setIsRevealingTurn] = useState(false);
  const revealTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      revealTimersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const runSequentialReveals = (
    nextState: GameState,
    prevState: GameState,
    onAllDone?: () => void
  ) => {
    revealTimersRef.current.forEach((t) => window.clearTimeout(t));
    revealTimersRef.current = [];

    const steps = nextState.lastTurnReveals ?? [];
    if (steps.length === 0) {
      setHiddenRevealUids(new Set());
      setIsRevealingTurn(false);
      if (onAllDone) onAllDone();
      return;
    }

    // Hide all newly played cards face-down, then for EACH card:
    // 1) Flip card open cleanly first -> 2) 380ms later, trigger its compact 3D animation!
    setHiddenRevealUids(new Set(steps.map((s) => s.uid)));
    setIsRevealingTurn(true);

    const STEP_MS = 1080;
    const VFX_AFTER_OPEN_MS = 380;
    steps.forEach((step, idx) => {
      const openAt = 180 + idx * STEP_MS;
      const openTimer = window.setTimeout(() => {
        setHiddenRevealUids((prev) => {
          const copy = new Set(prev);
          copy.delete(step.uid);
          return copy;
        });
        sfx.cardFlip();
      }, openAt);
      revealTimersRef.current.push(openTimer);

      const vfxTimer = window.setTimeout(() => {
        const def = getCardDef(step.cardId);
        sfx.playForCard(def);
        vfxRef.current?.playCardAbility(step.locIndex, def);
        triggerAbilityCallout(step.locIndex, def);
        triggerCutIn(def, step.side);
      }, openAt + VFX_AFTER_OPEN_MS);
      revealTimersRef.current.push(vfxTimer);
    });

    const finishDelay = 180 + steps.length * STEP_MS + 200;
    const endTimer = window.setTimeout(() => {
      setHiddenRevealUids(new Set());
      setIsRevealingTurn(false);

      // Reveal new District (Turn 2 or 3) cleanly after cards finish
      for (let i = 0; i < 3; i++) {
        if (!prevState.locations[i].revealed && nextState.locations[i].revealed) {
          setJustRevealedLoc(i);
          window.setTimeout(() => setJustRevealedLoc(null), 900);
          vfxRef.current?.revealDistrict(i, nextState.locations[i].def.accent || '#38bdf8');
        }
      }

      // Final Round 5/5 banner
      if (
        nextState.phase === 'planning' &&
        nextState.turn === nextState.maxTurns &&
        prevState.turn < nextState.maxTurns
      ) {
        setShowFinalRoundBanner(true);
        window.setTimeout(() => setShowFinalRoundBanner(false), 1100);
      }

      if (onAllDone) onAllDone();
    }, finishDelay);
    revealTimersRef.current.push(endTimer);
  };

  const computeMatchRewards = (finalState: GameState) => {
    const wonLocations = [0, 1, 2].filter(
      (i) => computeLocationPower(finalState, i, 'player') > computeLocationPower(finalState, i, 'ai')
    ).length;
    const totalPlayerPower = [0, 1, 2].reduce(
      (sum, i) => sum + computeLocationPower(finalState, i, 'player'),
      0
    );
    const rankEarned = finalState.retreatedBy === 'player' ? 0 : wonLocations;
    const coinsEarned = Math.max(0, totalPlayerPower);
    return { wonLocations, totalPlayerPower, rankEarned, coinsEarned };
  };
  const [showKawabangaBanner, setShowKawabangaBanner] = useState(false);
  const [showFinalRoundBanner, setShowFinalRoundBanner] = useState(false);
  const [cutInCard, setCutInCard] = useState<{ card: CardDef; side: 'player' | 'ai' } | null>(null);
  const [comicBursts, setComicBursts] = useState<
    Array<{ id: number; locIndex: number; word: string; bg: string }>
  >([]);
  const [justRevealedLoc, setJustRevealedLoc] = useState<number | null>(null);
  const [abilityCallouts, setAbilityCallouts] = useState<
    Array<{ id: number; locIndex: number; label: string; color: string }>
  >([]);
  const [vfxPopups, setVfxPopups] = useState<
    Array<{ id: number; locIndex: number; text: string; tone: 'buff' | 'debuff' | 'skill' }>
  >([]);

  const triggerComicBurst = (locIndex: number, def: CardDef) => {
    const wordsByFaction: Record<string, string[]> = {
      Герой: ['КИЯ!', 'КАВАБАНГА!', 'БАМ!'],
      Злодей: ['ХРЯСЬ!', 'КРАШ!', 'УДАР!'],
      Существо: ['РЫК!', 'БУМ!', 'МУТАЦИЯ!'],
      Робот: ['БЗЗТ!', 'ЗАРЯД!', 'ВЗЛОМ!'],
      'Пурпурные драконы': ['ВЖУХ!', 'НАЛЁТ!', 'ХРЯСЬ!'],
      Бонус: ['ПРИЁМ!', 'КИЯ!', 'БУМ!'],
    };
    const list = wordsByFaction[def.faction] ?? ['БАМ!', 'ХРЯСЬ!'];
    const word = list[Math.floor(Math.random() * list.length)];
    const bg = FACTION_META[def.faction]?.color ?? '#facc15';
    const id = Date.now() + Math.floor(Math.random() * 10000);
    setComicBursts((prev) => [...prev.slice(-3), { id, locIndex, word, bg }]);
    window.setTimeout(() => {
      setComicBursts((prev) => prev.filter((b) => b.id !== id));
    }, 820);
  };

  const triggerCutIn = (card: CardDef, side: 'player' | 'ai') => {
    if (card.rarity !== 'СР' && card.rarity !== 'УР' && card.rarity !== 'СП') return;
    setCutInCard({ card, side });
    window.setTimeout(() => {
      setCutInCard((prev) => (prev?.card.id === card.id ? null : prev));
    }, 820);
  };

  const triggerAbilityCallout = (locIndex: number, def: CardDef) => {
    const fa = getFactionAbilityInfo(def.faction, def.rarity);
    const label = `${fa.abilityName}`;
    const id = Date.now() + Math.floor(Math.random() * 10000);
    setAbilityCallouts((prev) => [...prev.slice(-4), { id, locIndex, label, color: fa.color }]);
    window.setTimeout(() => {
      setAbilityCallouts((prev) => prev.filter((c) => c.id !== id));
    }, 1050);
  };

  const activeCardUid = pointerDrag?.active ? pointerDrag.uid : selectedCardUid;

  const remainingEnergy = getRemainingEnergy(game);
  const queuedIds = new Set(game.queuedPlays.map((q) => q.uid));

  const playCardIntoLocation = (uid: string, locIndex: number) => {
    if (game.phase !== 'planning' || isRevealingTurn || pvpConfig?.waitingForOpponent) return;
    if (!canPlayCardAt(game, uid, locIndex)) return;
    const inst = game.playerHand.find((c) => c.uid === uid);
    // Quiet tactile placement during planning — full 3D weapon & ability effects fire 1-by-1 on reveal!
    sfx.cardPlace();
    if (inst) {
      const def = getCardDef(inst.cardId, inst.tokenDef);
      if (onTrackQuest) {
        const deltas: Partial<Record<QuestMetric, number>> = {};
        if (def.isSkill || def.faction === 'Бонус') deltas.play_skill = 1;
        else if (def.faction === 'Герой') deltas.play_hero = 1;
        else if (def.faction === 'Злодей') deltas.play_villain = 1;
        else if (def.faction === 'Существо') deltas.play_creature = 1;
        else if (def.faction === 'Робот') deltas.play_robot = 1;
        else if (def.faction === 'Пурпурные драконы') deltas.play_dragon = 1;
        if (def.rarity !== 'О') deltas.play_rare_plus = 1;
        onTrackQuest(deltas);
      }
    }
    setGame((prev) => queuePlayerCard(prev, uid, locIndex));
    setSelectedCardUid(null);
    onHoverCard(null);
  };

  // Hit-test which District (0, 1, 2) the pointer is currently over
  const hitTestLocation = (clientX: number, clientY: number): number | null => {
    for (let i = 0; i < 3; i++) {
      const el = locRefs.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        return i;
      }
    }
    return null;
  };

  // Marvel Snap Free Pointer-Drag (press & hold card -> glide smoothly across entire board -> drop!)
  useEffect(() => {
    if (!pointerDrag) return;

    const handleMove = (e: PointerEvent) => {
      const dx = e.clientX - pointerDrag.startX;
      const dy = e.clientY - pointerDrag.startY;
      const movedEnough = pointerDrag.active || Math.hypot(dx, dy) > 6;
      if (!movedEnough) return;

      onHoverCard(null);
      const hoverLoc = hitTestLocation(e.clientX, e.clientY);
      setPointerDrag((prev) =>
        prev
          ? {
              ...prev,
              active: true,
              vx: Math.max(-28, Math.min(28, e.clientX - prev.x)),
              x: e.clientX,
              y: e.clientY,
              hoverLoc,
            }
          : null
      );
    };

    const handleUp = (e: PointerEvent) => {
      if (pointerDrag.active) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);
        const dropLoc = hitTestLocation(e.clientX, e.clientY);
        if (dropLoc !== null && canPlayCardAt(game, pointerDrag.uid, dropLoc)) {
          playCardIntoLocation(pointerDrag.uid, dropLoc);
        }
      }
      setPointerDrag(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [pointerDrag, game]);

  const handleSelectHandCard = (uid: string) => {
    if (suppressClickRef.current || game.phase !== 'planning') return;
    if (queuedIds.has(uid)) {
      setGame((prev) => unqueuePlayerCard(prev, uid));
      setSelectedCardUid(null);
      return;
    }
    setSelectedCardUid((prev) => (prev === uid ? null : uid));
  };

  const handleLocationClick = (locIndex: number) => {
    if (game.phase !== 'planning' || !selectedCardUid) return;
    playCardIntoLocation(selectedCardUid, locIndex);
  };

  // Trigger sequential 1-by-1 reveals & Victory/Defeat rewards when PvP turn resolves remotely!
  const prevGameSnapRef = useRef<GameState>(game);
  useEffect(() => {
    const prev = prevGameSnapRef.current;
    if (pvpConfig && (game.turn > prev.turn || (prev.phase !== 'finished' && game.phase === 'finished'))) {
      runSequentialReveals(game, prev, () => {
        if (game.phase === 'finished' && game.winner && !matchReported) {
          setMatchReported(true);
          if (game.winner === 'player') {
            sfx.victory();
            vfxRef.current?.victory();
          } else if (game.winner === 'ai') {
            sfx.defeat();
          }
          const delta =
            game.winner === 'player'
              ? game.cubes
              : game.winner === 'ai'
              ? -game.cubes
              : 0;
          const { rankEarned, coinsEarned } = computeMatchRewards(game);
          const beforeRank = getRankProgress(rankPoints);
          const afterRank = getRankProgress(rankPoints + rankEarned);
          setRankedUpFrom(afterRank.index > beforeRank.index ? beforeRank.name : null);
          setLastCoinsEarned(coinsEarned);
          setLastRankEarned(rankEarned);
          onMatchEnd(game.winner, delta, coinsEarned, rankEarned);
        }
      });
    }
    prevGameSnapRef.current = game;
  }, [game.phase, game.turn, game.winner, pvpConfig, matchReported]);

  const handleEndTurn = () => {
    if (game.phase !== 'planning' || isRevealingTurn) return;
    if (pvpConfig) {
      if (pvpConfig.waitingForOpponent) return;
      setSelectedCardUid(null);
      setPointerDrag(null);
      onHoverCard(null);
      pvpConfig.onSubmitTurn();
      return;
    }
    const prevState = game;
    const prevPlayerPows = [0, 1, 2].map((i) => computeLocationPower(game, i, 'player'));

    setSelectedCardUid(null);
    setPointerDrag(null);
    onHoverCard(null);
    const next = resolveTurn(game);
    setGame(next);

    // Reveal EVERY played card strictly ONE BY ONE in alternating turn order!
    runSequentialReveals(next, prevState, () => {
      const newPopups: Array<{
        id: number;
        locIndex: number;
        text: string;
        tone: 'buff' | 'debuff' | 'skill';
      }> = [];
      const now = Date.now();
      for (let i = 0; i < 3; i++) {
        const dp = computeLocationPower(next, i, 'player') - prevPlayerPows[i];
        if (dp !== 0) {
          newPopups.push({
            id: now + i * 10 + 1,
            locIndex: i,
            text: dp > 0 ? `+${dp}` : `${dp}`,
            tone: dp > 0 ? 'buff' : 'debuff',
          });
        }
      }
      if (newPopups.length > 0) {
        setVfxPopups(newPopups);
        window.setTimeout(() => setVfxPopups([]), 1050);
      }

      if (next.phase === 'finished' && next.winner && !matchReported) {
        setMatchReported(true);
        if (next.winner === 'player') {
          sfx.victory();
          vfxRef.current?.victory();
        } else if (next.winner === 'ai') {
          sfx.defeat();
        }
        const delta =
          next.winner === 'player'
            ? next.cubes
            : next.winner === 'ai'
            ? -next.cubes
            : 0;
        const { rankEarned, coinsEarned } = computeMatchRewards(next);
        const beforeRank = getRankProgress(rankPoints);
        const afterRank = getRankProgress(rankPoints + rankEarned);
        setRankedUpFrom(afterRank.index > beforeRank.index ? beforeRank.name : null);
        setLastCoinsEarned(coinsEarned);
        setLastRankEarned(rankEarned);
        onMatchEnd(next.winner, delta, coinsEarned, rankEarned);
      }
    });
  };

  const handleMutagenSurge = () => {
    sfx.kawabanga();
    vfxRef.current?.kawabanga();
    setShaking(true);
    setShowKawabangaBanner(true);
    setTimeout(() => setShaking(false), 420);
    setTimeout(() => setShowKawabangaBanner(false), 950);
    setGame((prev) => playerSnap(prev));
    if (onTrackQuest) onTrackQuest({ kawabanga_used: 1 });
    if (pvpConfig) pvpConfig.onSnap();
  };

  const handleSmokeBomb = () => {
    if (game.phase === 'finished') return;
    onHoverCard(null);
    if (pvpConfig) {
      pvpConfig.onRetreat();
    }
    const next = playerRetreat(game);
    setGame(next);
    if (!matchReported) {
      setMatchReported(true);
      const { coinsEarned } = computeMatchRewards(next);
      setRankedUpFrom(null);
      setLastCoinsEarned(coinsEarned);
      setLastRankEarned(0);
      onMatchEnd('ai', -Math.max(1, Math.floor(game.cubes / 2)), coinsEarned, 0);
    }
  };

  const handleRestart = () => {
    setSelectedCardUid(null);
    setMatchReported(false);
    onHoverCard(null);
    onNewMatch();
  };

  const selectedCardInst = game.playerHand.find((c) => c.uid === activeCardUid);
  const selectedCardDef = selectedCardInst
    ? getCardDef(selectedCardInst.cardId, selectedCardInst.tokenDef)
    : null;

  const playerLeadingCount = [0, 1, 2].filter(
    (i) => computeLocationPower(game, i, 'player') > computeLocationPower(game, i, 'ai')
  ).length;

  // Compute exact preview scores across the 3 districts when a hand card is selected
  const selectedPreviews = selectedCardDef
    ? game.locations.map((loc) =>
        loc.revealed
          ? previewCardScoreInLocation(
              selectedCardDef,
              loc.def,
              selectedCardInst?.powerModifier ?? 0
            )
          : {
              score: selectedCardDef.power + (selectedCardInst?.powerModifier ?? 0),
              hasBonus: false,
              bonusText: null,
            }
      )
    : null;
  const bestSelectedScore = selectedPreviews
    ? Math.max(...selectedPreviews.map((p) => p.score))
    : 0;

  const isFinalRound = game.turn === game.maxTurns && game.phase === 'planning';
  const speedLinesActive = showKawabangaBanner || isFinalRound || Boolean(cutInCard);
  const energyPct = Math.max(0, Math.min(100, (remainingEnergy / Math.max(1, game.maxEnergy)) * 100));

  return (
    <div
      className={`arena-root ${game.playerSnapped ? 'surge-active' : ''} ${
        isFinalRound ? 'final-round-active' : ''
      } ${shaking ? 'arena-shake' : ''}`}
    >
      {/* Comic Speed Lines Overlay (active on Kawabanga, Cut-In, or Final Round 5/5) */}
      {speedLinesActive && <div className="comic-speed-lines" aria-hidden="true" />}

      {/* Real-Time Three.js WebGL 3D VFX Layer (Shockwave Rings, Energy Beams, Sparks) */}
      <BattleVfx3D ref={vfxRef} />

      {/* 3D Comic Cut-In Splash for Super Rare / Ultra Rare / Promo Cards */}
      {cutInCard && (
        <div
          className={`comic-cutin side-${cutInCard.side}`}
          style={{ ['--cutin-color' as string]: FACTION_META[cutInCard.card.faction].color }}
          aria-hidden="true"
        >
          <div className="cutin-strip">
            <img
              src={`/cards/${encodeURIComponent(cutInCard.card.num)}.jpg`}
              alt={cutInCard.card.name}
              className="cutin-art"
            />
            <div className="cutin-info">
              <span className="cutin-tag">
                {cutInCard.side === 'player' ? 'ВАШ КОЗЫРЬ' : 'КЛАН ФУТ'} · {cutInCard.card.rarity}
              </span>
              <span className="cutin-name">{cutInCard.card.name}</span>
              <span className="cutin-ability">
                {FACTION_META[cutInCard.card.faction].abilityName}!
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 3D Comic Banner for Final Round 5/5 */}
      {showFinalRoundBanner && (
        <div className="kawabanga-3d-banner final-banner" aria-hidden="true">
          <div className="k3d-inner final-inner">
            <span className="k3d-kicker">РАУНД 5 ИЗ 5 · РЕШАЮЩИЙ ХОД</span>
            <span className="k3d-title">ФИНАЛЬНЫЙ РАУНД!</span>
          </div>
        </div>
      )}

      {/* 3D Comic Banner for "КАВАБАНГА! ×2" */}
      {showKawabangaBanner && (
        <div className="kawabanga-3d-banner" aria-hidden="true">
          <div className="k3d-inner">
            <span className="k3d-kicker">МУТАГЕН ×2 · +1 ЭНЕРГИИ</span>
            <span className="k3d-title">КАВАБАНГА!</span>
          </div>
        </div>
      )}
      {/* Clean Compact Battle HUD (Marvel Snap style — shows who reveals 1st this round!) */}
      <header className="arena-hud">
        {(() => {
          const firstSide = getTurnRevealFirst(game);
          return (
            <>
              <div className={`hud-side ${firstSide === 'player' ? 'reveal-priority' : ''}`}>
                <div className="avatar player-av">
                  <img src="/cards/5.jpg" alt="Черепашки" className="avatar-img" />
                </div>
                <div className="hud-text">
                  <div className="hud-name">
                    ВЫ {firstSide === 'player' && <span className="priority-pill">1-Й</span>}
                  </div>
                  <div className="hud-sub">Колода: {game.playerDeck.length}</div>
                </div>
              </div>

              <div className="hud-center">
                <button
                  className={`mutagen-btn ${game.playerSnapped ? 'active-surge' : ''}`}
                  onClick={handleMutagenSurge}
                  disabled={game.playerSnapped || game.phase !== 'planning' || isRevealingTurn}
                  title="1 раз за матч: удваивает мутаген на кону и даёт +1 энергии прямо сейчас!"
                >
                  <Flame size={14} />
                  <span className="mutagen-canisters">
                    <FlaskConical size={11} /> {game.cubes}
                  </span>
                  <span className="mutagen-label">
                    {game.playerSnapped ? 'РЫВОК!' : 'КАВАБАНГА! +1'}
                  </span>
                </button>
                <div className="turn-pill">
                  Р <strong>{game.turn}</strong>/{game.maxTurns} · {playerLeadingCount}/3
                </div>
              </div>

              <div className={`hud-side right ${firstSide === 'ai' ? 'reveal-priority' : ''}`}>
                <div className="hud-text">
                  <div className="hud-name">
                    {firstSide === 'ai' && <span className="priority-pill">1-Й</span>}{' '}
                    {pvpConfig ? pvpConfig.opponentName.toUpperCase() : 'КЛАН ФУТ'}
                  </div>
                  <div className="hud-sub">
                    Рука: {game.aiHand.length}
                    {pvpConfig?.opponentReady && (
                      <span className="pvp-ready-tag"> · ГОТОВ!</span>
                    )}
                    {game.aiSnapped && <span className="ai-surge-tag"> · ЯРОСТЬ!</span>}
                  </div>
                </div>
                <div className="avatar ai-av">
                  <img src="/cards/175.jpg" alt="Соперник" className="avatar-img" />
                </div>
              </div>
            </>
          );
        })()}
      </header>

      {/* 3 Locations Board */}
      <main className="board-grid">
        {game.locations.map((loc, idx) => {
          const pPower = computeLocationPower(game, idx, 'player');
          const aPower = computeLocationPower(game, idx, 'ai');
          const status =
            pPower > aPower ? 'winning' : aPower > pPower ? 'losing' : 'tied';

          const queuedHere = game.queuedPlays
            .filter((q) => q.locationIndex === idx)
            .map((q) => game.playerHand.find((c) => c.uid === q.uid))
            .filter((c): c is NonNullable<typeof c> => Boolean(c));

          const canDrop =
            activeCardUid !== null && canPlayCardAt(game, activeCardUid, idx);
          const isDragHovered = pointerDrag?.active && pointerDrag.hoverLoc === idx && canDrop;
          const locPopups = vfxPopups.filter((v) => v.locIndex === idx);

          return (
            <section
              key={loc.def.id + idx}
              ref={(el) => {
                locRefs.current[idx] = el;
              }}
              className={`location-col ${status} ${canDrop ? 'drop-ready' : ''} ${
                isDragHovered ? 'drag-over' : ''
              } ${loc.revealed ? 'loc-lit' : ''}`}
              style={
                loc.revealed
                  ? ({ ['--loc-glow' as string]: loc.def.accent } as React.CSSProperties)
                  : undefined
              }
              onClick={() => handleLocationClick(idx)}
            >
              {locPopups.map((vp) => (
                <div key={vp.id} className={`vfx-float-delta tone-${vp.tone}`}>
                  {vp.text}
                </div>
              ))}
              {comicBursts
                .filter((b) => b.locIndex === idx)
                .map((b) => (
                  <div
                    key={b.id}
                    className="comic-ono-burst"
                    style={{ ['--ono-bg' as string]: b.bg }}
                    aria-hidden="true"
                  >
                    <span>{b.word}</span>
                  </div>
                ))}
              {abilityCallouts
                .filter((c) => c.locIndex === idx)
                .map((c) => (
                  <div
                    key={c.id}
                    className="comic-ability-callout"
                    style={{ ['--callout-color' as string]: c.color }}
                  >
                    {c.label}!
                  </div>
                ))}
              {/* AI Side */}
              <div className="loc-side ai-side">
                <div className={`loc-power-badge ${aPower > pPower ? 'lead-ai' : ''}`}>
                  {aPower}
                </div>
                <div className="loc-cards-grid">
                  {loc.aiCards.map((inst) => {
                    if (hiddenRevealUids.has(inst.uid)) {
                      return (
                        <div key={inst.uid} className="board-card-facedown">
                          <img src="/packs/card_back.jpg" alt="Закрытая карта" />
                        </div>
                      );
                    }
                    const def = getCardDef(inst.cardId, inst.tokenDef);
                    return (
                      <CardView
                        key={inst.uid}
                        card={def}
                        currentPower={computeCardPower(game, idx, inst)}
                        size="xs"
                        onClick={() => onInspectCard(def)}
                        onInspect={onInspectCard}
                        onHover={onHoverCard}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Location Banner */}
              <div
                className={`loc-banner ${loc.revealed ? 'revealed has-art' : 'hidden'} ${
                  justRevealedLoc === idx ? 'just-revealed' : ''
                }`}
                style={
                  loc.revealed
                    ? {
                        borderColor: loc.def.accent,
                        backgroundImage: `linear-gradient(180deg, rgba(6, 9, 17, 0.2) 0%, rgba(6, 9, 17, 0.88) 100%), url('/locations/${loc.def.id}.jpg')`,
                      }
                    : undefined
                }
              >
                {/* Active Faction Synergy Pills overlaid inside banner corner (zero vertical space stolen!) */}
                {(() => {
                  const counts: Partial<Record<Faction, number>> = {};
                  for (const inst of loc.playerCards) {
                    const def = getCardDef(inst.cardId, inst.tokenDef);
                    if (!def.isSkill) counts[def.faction] = (counts[def.faction] ?? 0) + 1;
                  }
                  const active = (Object.entries(counts) as [Faction, number][]).filter(
                    ([, cnt]) => cnt >= 2
                  );
                  if (active.length === 0) return null;
                  return (
                    <div className="loc-synergy-row">
                      {active.map(([fac, cnt]) => (
                        <span
                          key={fac}
                          className="loc-synergy-pill"
                          style={{
                            borderColor: FACTION_META[fac].color,
                            color: FACTION_META[fac].color,
                            background: 'rgba(5, 9, 18, 0.9)',
                          }}
                        >
                          <Sparkles size={9} /> {FACTION_META[fac].short} ×{cnt}
                        </span>
                      ))}
                    </div>
                  );
                })()}

                {loc.revealed ? (
                  <>
                    <div className="loc-title">{loc.def.name}</div>
                    <div className="loc-desc">{loc.def.description}</div>
                  </>
                ) : (
                  <>
                    <div className="loc-title">
                      <Lock size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                      Закрытый район
                    </div>
                    <div className="loc-desc">Откроется в {idx + 1}-м раунде</div>
                  </>
                )}
              </div>

              {/* Player Side */}
              <div className="loc-side player-side">
                <div className="loc-cards-grid">
                  {loc.playerCards.map((inst) => {
                    if (hiddenRevealUids.has(inst.uid)) {
                      return (
                        <div key={inst.uid} className="board-card-facedown">
                          <img src="/packs/card_back.jpg" alt="Закрытая карта" />
                        </div>
                      );
                    }
                    const def = getCardDef(inst.cardId, inst.tokenDef);
                    return (
                      <CardView
                        key={inst.uid}
                        card={def}
                        currentPower={computeCardPower(game, idx, inst)}
                        size="xs"
                        onClick={() => onInspectCard(def)}
                        onInspect={onInspectCard}
                        onHover={onHoverCard}
                      />
                    );
                  })}
                  {queuedHere.map((inst) => {
                    const def = getCardDef(inst.cardId, inst.tokenDef);
                    return (
                      <CardView
                        key={`q-${inst.uid}`}
                        card={def}
                        currentPower={inst.basePower + inst.powerModifier}
                        currentCost={getEffectiveCost(inst)}
                        size="xs"
                        queued
                        onClick={() => {
                          setGame((prev) => unqueuePlayerCard(prev, inst.uid));
                        }}
                        onHover={onHoverCard}
                      />
                    );
                  })}
                </div>
                <div className={`loc-power-badge ${pPower > aPower ? 'lead-player' : ''}`}>
                  {pPower}
                </div>
              </div>
            </section>
          );
        })}
      </main>

      {/* Single-Line Crisp Event Ticker (never clips!) */}
      <div className="status-strip">
        {selectedCardDef ? (
          <div className="selected-hint">
            <strong>{selectedCardDef.name}</strong>:{' '}
            {getFactionAbilityInfo(selectedCardDef.faction, selectedCardDef.rarity).desc}
          </div>
        ) : (
          <div className="log-ticker">
            {game.logs.slice(-1).map((l) => (
              <span key={l.id} className={`log-chip tone-${l.tone}`}>
                [Р{l.turn}] {l.text}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Marvel Snap 2-Row Bottom Zone: Full-Width Hand on top, 3-Button Action Bar below! */}
      <footer className="arena-bottom-stack">
        <div className="hand-tray fanned-hand">
          {game.playerHand.map((inst, hIdx) => {
            const def = getCardDef(inst.cardId, inst.tokenDef);
            const cost = getEffectiveCost(inst);
            const isQueued = queuedIds.has(inst.uid);
            const isPlayable =
              game.phase === 'planning' && !isQueued && cost <= remainingEnergy;
            const mid = (game.playerHand.length - 1) / 2;
            const offset = hIdx - mid;
            const fanRot = offset * 2.4;
            const fanY = Math.abs(offset) * 2.5;
            const isBeingDragged = pointerDrag?.active && pointerDrag.uid === inst.uid;
            return (
              <div
                key={inst.uid}
                className={`hand-fan-slot ${isBeingDragged ? 'is-drag-ghost' : ''}`}
                style={{
                  transform: `translateY(${fanY}px) rotate(${fanRot}deg)`,
                }}
                onPointerDown={(e) => {
                  if (e.button !== 0 || !isPlayable) return;
                  e.preventDefault();
                  setPointerDrag({
                    uid: inst.uid,
                    startX: e.clientX,
                    startY: e.clientY,
                    x: e.clientX,
                    y: e.clientY,
                    vx: 0,
                    active: false,
                    hoverLoc: null,
                  });
                }}
              >
                <CardView
                  card={def}
                  currentPower={inst.basePower + inst.powerModifier}
                  currentCost={cost}
                  size="sm"
                  selected={selectedCardUid === inst.uid}
                  playable={isPlayable}
                  queued={isQueued}
                  onClick={() => handleSelectHandCard(inst.uid)}
                  onInspect={onInspectCard}
                  onHover={pointerDrag?.active ? undefined : onHoverCard}
                />
              </div>
            );
          })}
        </div>

        <div className="arena-action-bar">
          <button
            className="ctrl-btn retreat-btn"
            onClick={handleSmokeBomb}
            disabled={game.phase === 'finished'}
            title="Дымовая шашка — выйти из боя и потерять меньше мутагена"
          >
            <Wind size={15} />
            <span>Дымовая шашка</span>
          </button>

          <div
            className="energy-orb center-energy mutagen-canister"
            title="Канистра мутагена — доступная энергия в этом раунде"
          >
            <div className="canister-liquid" style={{ width: `${energyPct}%` }} />
            <div className="canister-bubbles" aria-hidden="true" />
            <div className="canister-content">
              <Zap size={15} />
              <span>
                {remainingEnergy}/{game.maxEnergy}
              </span>
            </div>
          </div>

          <button
            className="ctrl-btn end-turn-btn"
            onClick={handleEndTurn}
            disabled={
              game.phase !== 'planning' ||
              isRevealingTurn ||
              Boolean(pvpConfig?.waitingForOpponent)
            }
          >
            <Swords size={17} />
            <span>
              {isRevealingTurn
                ? 'РАСКРЫТИЕ...'
                : pvpConfig?.waitingForOpponent
                ? 'ЖДЁМ ДРУГА...'
                : game.turn === game.maxTurns
                ? 'ФИНАЛ!'
                : 'В БОЙ'}
            </span>
          </button>
        </div>
      </footer>

      {/* Floating 3D Dragged Card (Marvel Snap Free-Drag Physics!) */}
      {pointerDrag?.active &&
        (() => {
          const inst = game.playerHand.find((c) => c.uid === pointerDrag.uid);
          if (!inst) return null;
          const def = getCardDef(inst.cardId, inst.tokenDef);
          const tiltZ = Math.max(-14, Math.min(14, pointerDrag.vx * 0.7));
          const tiltY = Math.max(-22, Math.min(22, pointerDrag.vx * 1.1));
          return (
            <div
              className={`floating-drag-card ${
                pointerDrag.hoverLoc !== null ? 'over-target' : ''
              }`}
              style={{
                left: pointerDrag.x,
                top: pointerDrag.y,
                transform: `translate(-50%, -58%) perspective(700px) rotateZ(${tiltZ}deg) rotateY(${tiltY}deg) scale(${
                  pointerDrag.hoverLoc !== null ? 0.96 : 1.08
                })`,
              }}
              aria-hidden="true"
            >
              <CardView
                card={def}
                currentPower={inst.basePower + inst.powerModifier}
                currentCost={getEffectiveCost(inst)}
                size="sm"
                playable
              />
            </div>
          );
        })()}

      {/* Match Result Modal (waits until final card reveals one-by-one!) */}
      {game.phase === 'finished' && !isRevealingTurn && (
        <div className="modal-backdrop">
          <div className={`result-modal outcome-${game.winner}`}>
            <h2>
              {game.retreatedBy === 'player'
                ? 'ДЫМОВАЯ ШАШКА!'
                : game.winner === 'player'
                ? 'КАВАБАНГА! ПОБЕДА!'
                : game.winner === 'ai'
                ? 'ПОРАЖЕНИЕ'
                : 'НИЧЬЯ!'}
            </h2>
            <p className="result-cubes">
              <span className="reward-coins-tag">+{lastCoinsEarned} монет (общая сила)</span>
              {' · '}
              <span className="reward-rank-tag">+{lastRankEarned} очк. ранга</span>
            </p>
            {(() => {
              const rp = getRankProgress(rankPoints);
              return (
                <div className={`result-rank-card ${rankedUpFrom ? 'ranked-up' : ''}`}>
                  <div className="rrc-top">
                    <span className="rrc-name" style={{ color: rp.color }}>
                      {rankedUpFrom ? `ПОВЫШЕНИЕ РАНГА! ${rp.name}` : `Ранг: ${rp.name}`}
                    </span>
                    <span className="rrc-pts">
                      {rp.isMax ? 'МАКС.' : `${rp.currentInRank} / ${rp.needed}`}
                    </span>
                  </div>
                  <div className="rank-bar-track">
                    <div
                      className="rank-bar-fill"
                      style={{ width: `${rp.pct}%`, background: rp.color }}
                    />
                  </div>
                </div>
              );
            })()}
            <div className="result-summary">
              {game.locations.map((loc, i) => (
                <div key={i} className="result-loc-row">
                  <span>{loc.def.name}</span>
                  <strong>
                    {computeLocationPower(game, i, 'player')} :{' '}
                    {computeLocationPower(game, i, 'ai')}
                  </strong>
                </div>
              ))}
            </div>
            {(() => {
              let mvpDef: CardDef | null = null;
              let mvpPow = -999;
              game.locations.forEach((loc, i) => {
                loc.playerCards.forEach((inst) => {
                  const p = computeCardPower(game, i, inst);
                  if (p > mvpPow) {
                    mvpPow = p;
                    mvpDef = getCardDef(inst.cardId, inst.tokenDef);
                  }
                });
              });
              if (!mvpDef) return null;
              const def: CardDef = mvpDef;
              return (
                <div className="result-mvp-row">
                  <div className="result-mvp-badge">
                    <Trophy size={13} /> MVP МАТЧА · СИЛА {mvpPow}
                  </div>
                  <div className="result-mvp-card">
                    <CardView card={def} currentPower={mvpPow} size="xs" />
                    <div className="result-mvp-name">
                      <strong>{def.name}</strong>
                      <span>{getFactionAbilityInfo(def.faction, def.rarity).desc}</span>
                    </div>
                  </div>
                </div>
              );
            })()}
            <div className="result-actions">
              {pvpConfig ? (
                <>
                  <button
                    className="primary-btn"
                    onClick={() => {
                      setMatchReported(false);
                      pvpConfig.onRematch();
                    }}
                  >
                    <RotateCcw size={16} /> Реванш
                  </button>
                  <button className="secondary-btn" onClick={pvpConfig.onLeavePvp}>
                    Выйти из комнаты
                  </button>
                </>
              ) : (
                <>
                  <button className="primary-btn" onClick={handleRestart}>
                    <RotateCcw size={16} /> Новый бой
                  </button>
                  <button className="secondary-btn" onClick={onOpenShop}>
                    <ShoppingBag size={15} /> В Магазин
                  </button>
                  <button className="secondary-btn" onClick={onOpenDeckBuilder}>
                    Колода
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
