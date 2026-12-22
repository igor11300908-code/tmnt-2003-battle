import { getCardDef, PRESET_DECKS, TOKEN_DEFS } from './catalog';
import { getRarityTier } from './factions';
import { LOCATIONS } from './locations';
import {
  CardInstance,
  GameState,
  LocationDef,
  LocationState,
  LogEntry,
  QueuedPlay,
  Side,
} from './types';

let uidSeq = 1;
function nextUid(prefix = 'c'): string {
  uidSeq += 1;
  return `${prefix}-${uidSeq}-${Math.random().toString(36).slice(2, 6)}`;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeInstance(cardId: string, owner: Side): CardInstance {
  const def = getCardDef(cardId);
  return {
    uid: nextUid(owner),
    cardId: def.id,
    owner,
    basePower: def.power,
    powerModifier: 0,
    costModifier: 0,
    revealed: false,
    playedTurn: 0,
  };
}

function makeToken(tokenKey: keyof typeof TOKEN_DEFS, owner: Side, turn: number): CardInstance {
  const def = TOKEN_DEFS[tokenKey];
  return {
    uid: nextUid('tok'),
    cardId: def.id,
    owner,
    basePower: def.power,
    powerModifier: 0,
    costModifier: 0,
    revealed: true,
    playedTurn: turn,
    isToken: true,
    tokenDef: def,
  };
}

function addLog(
  logs: LogEntry[],
  turn: number,
  text: string,
  tone: LogEntry['tone'] = 'info'
): LogEntry[] {
  return [...logs.slice(-30), { id: nextUid('log'), turn, text, tone }];
}

export function getEffectiveCost(inst: CardInstance): number {
  const def = getCardDef(inst.cardId, inst.tokenDef);
  return Math.max(0, def.cost + inst.costModifier);
}

/**
 * Returns a card's strongest specialization stat key (Сила / Ловкость / Мастерство / Смекалка).
 */
export function getBestStatKey(def: ReturnType<typeof getCardDef>): 'str' | 'agi' | 'ski' | 'wit' {
  const entries: Array<['str' | 'agi' | 'ski' | 'wit', number]> = [
    ['str', def.stats.str],
    ['agi', def.stats.agi],
    ['ski', def.stats.ski],
    ['wit', def.stats.wit],
  ];
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}

/**
 * Computes the immediate power a card will bring to a given District
 * (base power + modifier + static District faction/cost bonus).
 */
export function previewCardScoreInLocation(
  def: ReturnType<typeof getCardDef>,
  locDef: LocationDef,
  powerModifier = 0
): { score: number; hasBonus: boolean; bonusText: string | null } {
  let score = def.power + powerModifier;
  let hasBonus = false;
  let bonusText: string | null = null;

  switch (locDef.id) {
    case 'sewer_lair':
      if (def.faction === 'Герой') {
        score += 2;
        hasBonus = true;
        bonusText = '+2 Герой';
      }
      break;
    case 'foot_hq':
      if (def.faction === 'Злодей') {
        score += 2;
        hasBonus = true;
        bonusText = '+2 Злодей';
      }
      break;
    case 'battle_nexus':
      if (def.cost >= 4) {
        score += 3;
        hasBonus = true;
        bonusText = '+3 (4–5⚡)';
      }
      break;
    case 'pizzeria':
      score += 1;
      hasBonus = true;
      bonusText = '+1 Пицца';
      break;
    case 'stockman_lab':
      if (def.faction === 'Робот' || def.faction === 'Бонус') {
        score += 2;
        hasBonus = true;
        bonusText = '+2 Тех';
      }
      break;
    case 'purple_alley':
      score = Math.max(0, score - 1);
      bonusText = '-1 Засада';
      break;
  }

  return { score: Math.max(0, score), hasBonus, bonusText };
}

/**
 * Computes the effective power of a single card in a District,
 * including permanent modifiers, Faction Synergy, Ongoing auras, and District effects.
 */
export function computeCardPower(
  state: GameState,
  locIndex: number,
  inst: CardInstance
): number {
  const def = getCardDef(inst.cardId, inst.tokenDef);
  const loc = state.locations[locIndex];
  let power = inst.basePower + inst.powerModifier;

  const alliesHere = inst.owner === 'player' ? loc.playerCards : loc.aiCards;
  const revealedAlliesHere = alliesHere.filter((c) => c.revealed);

  // Faction Synergy: 2+ revealed fighters of the same Faction in this District give +1 to each!
  if (inst.revealed && !def.isSkill) {
    const sameFactionCount = revealedAlliesHere.filter((c) => {
      const cd = getCardDef(c.cardId, c.tokenDef);
      return !cd.isSkill && cd.faction === def.faction;
    }).length;
    if (sameFactionCount >= 2) {
      power += 1;
    }
  }

  // Location static modifiers (only when location is revealed)
  if (loc.revealed) {
    switch (loc.def.id) {
      case 'sewer_lair':
        if (def.faction === 'Герой') power += 2;
        break;
      case 'foot_hq':
        if (def.faction === 'Злодей') power += 2;
        break;
      case 'battle_nexus':
        if (def.cost >= 4) power += 3;
        break;
      case 'pizzeria':
        power += 1;
        break;
      case 'stockman_lab':
        if (def.faction === 'Робот' || def.faction === 'Бонус') power += 2;
        break;
      case 'purple_alley':
        power -= 1;
        break;
      case 'ancient_dojo':
        if (revealedAlliesHere.length === 1 && inst.revealed) power += 4;
        break;
      case 'epf_base':
        if (def.cost <= 2) power += 2;
        break;
    }
  }

  return Math.max(0, power);
}

/**
 * Computes total power of a side at a given location (including adjacent auras & location bonuses).
 */
export function computeLocationPower(
  state: GameState,
  locIndex: number,
  side: Side,
  skipAdjacent = false
): number {
  const loc = state.locations[locIndex];
  const cards = (side === 'player' ? loc.playerCards : loc.aiCards).filter(
    (c) => c.revealed
  );

  let total = side === 'player' ? loc.playerBonus : loc.aiBonus;
  let maxSingle = -1;

  for (const c of cards) {
    const p = computeCardPower(state, locIndex, c);
    total += p;
    if (p > maxSingle) maxSingle = p;
  }

  // Hudson Docks: strongest card +3
  if (loc.revealed && loc.def.id === 'hudson_docks' && cards.length > 0) {
    total += 3;
  }

  // NY Rooftops: 4 cards = +4 bonus
  if (loc.revealed && loc.def.id === 'ny_rooftops' && cards.length >= 4) {
    total += 4;
  }

  // Adjacent ongoing bonuses (Leonardo / Silver Sentry: +2 to adjacent locations if leading)
  if (!skipAdjacent) {
    for (const adjIndex of [locIndex - 1, locIndex + 1]) {
      if (adjIndex < 0 || adjIndex > 2) continue;
      const adjLoc = state.locations[adjIndex];
      const adjSideCards = (side === 'player' ? adjLoc.playerCards : adjLoc.aiCards).filter(
        (c) => c.revealed
      );
      const hasAdjacentAura = adjSideCards.some(
        (c) => getCardDef(c.cardId, c.tokenDef).abilityId === 'ongoing_adjacent_2'
      );
      if (hasAdjacentAura) {
        const myAdj = computeLocationPower(state, adjIndex, side, true);
        const oppAdj = computeLocationPower(
          state,
          adjIndex,
          side === 'player' ? 'ai' : 'player',
          true
        );
        if (myAdj > oppAdj) {
          total += 2;
        }
      }
    }
  }

  return total;
}

export function getLeader(state: GameState): Side | 'draw' {
  let pWins = 0;
  let aWins = 0;
  let pTotal = 0;
  let aTotal = 0;

  for (let i = 0; i < 3; i++) {
    const p = computeLocationPower(state, i, 'player');
    const a = computeLocationPower(state, i, 'ai');
    pTotal += p;
    aTotal += a;
    if (p > a) pWins++;
    else if (a > p) aWins++;
  }

  if (pWins > aWins) return 'player';
  if (aWins > pWins) return 'ai';
  if (pTotal > aTotal) return 'player';
  if (aTotal > pTotal) return 'ai';
  return 'draw';
}

export function pickMatchLocations(): LocationDef[] {
  return shuffle(LOCATIONS).slice(0, 3);
}

export function getTurnRevealFirst(state: GameState): Side {
  const first = state.initialRevealFirst ?? 'player';
  // Turn 1, 3, 5 -> initialRevealFirst; Turn 2, 4 -> opposite side!
  return state.turn % 2 === 1 ? first : first === 'player' ? 'ai' : 'player';
}

export function createInitialGame(
  playerCardIds: string[],
  aiDeckCardIds?: string[],
  preselectedLocations?: LocationDef[],
  playerCardLevels?: Record<string, number>,
  aiCardLevels?: Record<string, number>
): GameState {
  const chosenLocations =
    preselectedLocations && preselectedLocations.length === 3
      ? preselectedLocations
      : pickMatchLocations();
  const aiPreset =
    aiDeckCardIds ??
    PRESET_DECKS[Math.floor(Math.random() * PRESET_DECKS.length)].cardIds;

  const pDeck = shuffle(playerCardIds.slice(0, 10)).map((id) => {
    const inst = makeInstance(id, 'player');
    const lvl = playerCardLevels?.[id] ?? 1;
    if (lvl > 1 && !getCardDef(id).isSkill) {
      inst.powerModifier += lvl - 1;
    }
    return inst;
  });
  const aDeck = shuffle(aiPreset.slice(0, 10)).map((id) => {
    const inst = makeInstance(id, 'ai');
    const lvl = aiCardLevels?.[id] ?? 1;
    if (lvl > 1 && !getCardDef(id).isSkill) {
      inst.powerModifier += lvl - 1;
    }
    return inst;
  });

  // Draw 3 starting cards + 1 for Turn 1 = 4 cards in hand on Turn 1
  const playerHand = pDeck.splice(0, 4);
  const aiHand = aDeck.splice(0, 4);

  const locations: LocationState[] = chosenLocations.map((def, index) => ({
    index,
    def,
    revealed: index === 0,
    playerCards: [],
    aiCards: [],
    playerBonus: 0,
    aiBonus: 0,
  }));

  const initialRevealFirst: Side = Math.random() < 0.5 ? 'player' : 'ai';

  let state: GameState = {
    turn: 1,
    maxTurns: 5,
    phase: 'planning',
    initialRevealFirst,
    energy: 1,
    maxEnergy: 1,
    bonusEnergyNextTurn: { player: 0, ai: 0 },
    cubes: 1,
    playerSnapped: false,
    aiSnapped: false,
    retreatedBy: null,
    winner: null,
    locations,
    playerDeck: pDeck,
    playerHand,
    aiDeck: aDeck,
    aiHand,
    queuedPlays: [],
    logs: [],
    lastRevealEvents: [],
    lastTurnReveals: [],
  };

  state.logs = addLog(
    state.logs,
    1,
    `Бой начался! В 1-м раунде первыми раскрываются карты: ${
      initialRevealFirst === 'player' ? 'ВАШИ' : 'СОПЕРНИКА'
    }.`,
    'location'
  );

  // Trigger Turn 1 Location On-Reveal if applicable
  state = triggerLocationReveal(state, 0);

  return state;
}

function triggerLocationReveal(state: GameState, locIndex: number): GameState {
  const next = structuredClone(state);
  const loc = next.locations[locIndex];
  if (!loc.revealed) return next;

  if (loc.def.id === 'tcri_lab') {
    if (next.playerDeck.length > 0 && next.playerHand.length < 7) {
      next.playerHand.push(next.playerDeck.shift()!);
    }
    if (next.aiDeck.length > 0 && next.aiHand.length < 7) {
      next.aiHand.push(next.aiDeck.shift()!);
    }
    next.logs = addLog(next.logs, next.turn, `${loc.def.name}: оба игрока берут по карте!`, 'location');
  } else if (loc.def.id === 'cyberspace') {
    next.energy += 1;
    next.maxEnergy += 1;
    next.logs = addLog(next.logs, next.turn, `${loc.def.name}: +1 энергии на этот ход!`, 'location');
  }
  return next;
}

export function getSpentEnergy(state: GameState): number {
  let spent = 0;
  for (const qp of state.queuedPlays) {
    const card = state.playerHand.find((c) => c.uid === qp.uid);
    if (card) spent += getEffectiveCost(card);
  }
  return spent;
}

export function getRemainingEnergy(state: GameState): number {
  return Math.max(0, state.energy - getSpentEnergy(state));
}

export function canPlayCardAt(
  state: GameState,
  cardUid: string,
  locIndex: number
): boolean {
  if (state.phase !== 'planning') return false;
  if (state.queuedPlays.some((q) => q.uid === cardUid)) return false;
  const card = state.playerHand.find((c) => c.uid === cardUid);
  if (!card) return false;
  if (getEffectiveCost(card) > getRemainingEnergy(state)) return false;

  const def = getCardDef(card.cardId, card.tokenDef);
  // Skills (Приёмы) do NOT occupy a board slot — playable even in a full 4-fighter District!
  if (def.isSkill) return true;

  const existingHere = state.locations[locIndex].playerCards.length;
  const queuedFightersHere = state.queuedPlays.filter((q) => {
    if (q.locationIndex !== locIndex) return false;
    const qc = state.playerHand.find((c) => c.uid === q.uid);
    return qc ? !getCardDef(qc.cardId, qc.tokenDef).isSkill : true;
  }).length;
  return existingHere + queuedFightersHere < 4;
}

export function queuePlayerCard(
  state: GameState,
  cardUid: string,
  locIndex: number
): GameState {
  if (!canPlayCardAt(state, cardUid, locIndex)) return state;
  return {
    ...state,
    queuedPlays: [...state.queuedPlays, { uid: cardUid, locationIndex: locIndex }],
  };
}

export function unqueuePlayerCard(state: GameState, cardUid: string): GameState {
  if (state.phase !== 'planning') return state;
  return {
    ...state,
    queuedPlays: state.queuedPlays.filter((q) => q.uid !== cardUid),
  };
}

export function playerSnap(state: GameState): GameState {
  if (state.phase !== 'planning' || state.playerSnapped) return state;
  const nextCubes = Math.min(8, state.cubes * 2);
  return {
    ...state,
    playerSnapped: true,
    cubes: nextCubes,
    energy: state.energy + 1,
    maxEnergy: state.maxEnergy + 1,
    logs: addLog(
      state.logs,
      state.turn,
      `КАВАБАНГА! Выброс мутагена: +1 энергия на этот ход и ставка ×2 (${nextCubes} канистр)!`,
      'snap'
    ),
  };
}

export function playerRetreat(state: GameState): GameState {
  if (state.phase === 'finished') return state;
  return {
    ...state,
    phase: 'finished',
    retreatedBy: 'player',
    winner: 'ai',
    logs: addLog(
      state.logs,
      state.turn,
      `Дымовая шашка! Вы скрылись в тени (−${Math.max(1, Math.floor(state.cubes / 2))} канистр мутагена).`,
      'snap'
    ),
  };
}

/**
 * Smart AI planner: evaluates energy combinations and places cards where they maximize winning locations.
 */
function planAiTurn(state: GameState): QueuedPlay[] {
  let availableEnergy = state.turn + state.bonusEnergyNextTurn.ai;
  // Also add Cyberspace bonus if revealed this turn
  if (state.locations.some((l, idx) => idx === state.turn - 1 && l.def.id === 'cyberspace')) {
    availableEnergy += 1;
  }

  const hand = [...state.aiHand].sort((a, b) => {
    const da = getCardDef(a.cardId);
    const db = getCardDef(b.cardId);
    return db.cost - da.cost || db.power - da.power;
  });

  const plays: QueuedPlay[] = [];
  const addedPerLoc = [0, 0, 0];

  for (const card of hand) {
    const cost = getEffectiveCost(card);
    if (cost > availableEnergy) continue;

    // Score each location for this card
    let bestLoc = -1;
    let bestScore = -999;

    for (let i = 0; i < 3; i++) {
      const loc = state.locations[i];
      const def = getCardDef(card.cardId);
      if (!def.isSkill && loc.aiCards.length + addedPerLoc[i] >= 4) continue;

      const pPow = computeLocationPower(state, i, 'player');
      const aPow = computeLocationPower(state, i, 'ai');
      const diff = aPow - pPow;

      let score = Math.random() * 2;
      if (def.isSkill) {
        // Smart Skill targeting
        if (def.abilityId.includes('ally') || def.abilityId.includes('buff_all_here')) {
          score += loc.aiCards.length * 4;
        } else if (def.abilityId.includes('enemy') || def.abilityId.includes('afflict') || def.abilityId.includes('destroy')) {
          score += loc.playerCards.length * 5;
        } else {
          score += 4;
        }
      } else {
        // Prefer contested or slightly losing locations
        if (diff >= -5 && diff <= 2) score += 6;
        else if (diff > 6) score -= 3;
        else if (diff < -10) score -= 2;

        // Location synergy
        if (loc.revealed) {
          if (loc.def.id === 'foot_hq' && def.faction === 'Злодей') score += 5;
          if (loc.def.id === 'sewer_lair' && def.faction === 'Герой') score += 5;
          if (loc.def.id === 'battle_nexus' && def.cost >= 4) score += 5;
          if (loc.def.id === 'stockman_lab' && (def.faction === 'Робот' || def.faction === 'Бонус')) score += 4;
          if (loc.def.id === 'epf_base' && def.cost <= 2) score += 4;
          if (loc.def.id === 'purple_alley') score -= 3;
          if (loc.def.id === 'ancient_dojo' && loc.aiCards.length + addedPerLoc[i] === 0) score += 4;
          if (loc.def.id === 'ancient_dojo' && loc.aiCards.length + addedPerLoc[i] >= 1) score -= 6;
        }
      }

      // On-reveal enemy interaction synergy
      if (
        (def.abilityId.includes('enemy') || def.abilityId.includes('steal') || def.abilityId.includes('destroy')) &&
        loc.playerCards.length > 0
      ) {
        score += 5;
      }

      if (score > bestScore) {
        bestScore = score;
        bestLoc = i;
      }
    }

    if (bestLoc !== -1) {
      plays.push({ uid: card.uid, locationIndex: bestLoc });
      if (!getCardDef(card.cardId).isSkill) {
        addedPerLoc[bestLoc] += 1;
      }
      availableEnergy -= cost;
    }
  }

  return plays;
}

function isProtectedFromDestroy(state: GameState, locIndex: number): boolean {
  const loc = state.locations[locIndex];
  const all = [...loc.playerCards, ...loc.aiCards].filter((c) => c.revealed);
  return all.some((c) => {
    const id = getCardDef(c.cardId, c.tokenDef).abilityId;
    return id === 'ongoing_armor_plus2' || id === 'ongoing_armor_plus1';
  });
}

function executeOnReveal(
  state: GameState,
  locIndex: number,
  card: CardInstance,
  _enemyPlayedHereThisTurn: boolean
): void {
  const def = getCardDef(card.cardId, card.tokenDef);
  const loc = state.locations[locIndex];
  const side = card.owner;
  const oppSide: Side = side === 'player' ? 'ai' : 'player';
  const alliesHere = (side === 'player' ? loc.playerCards : loc.aiCards).filter(
    (c) => c.revealed && c.uid !== card.uid
  );
  const enemiesHere = (side === 'player' ? loc.aiCards : loc.playerCards).filter(
    (c) => c.revealed
  );
  const who = side === 'player' ? 'Ваш' : 'Вражеский';
  const tone = side === 'player' ? 'player' : 'ai';
  const tier = getRarityTier(def.rarity);

  const pickRandom = <T,>(arr: T[]): T | null =>
    arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;

  const drawOne = (bonusPower = 0) => {
    const deck = side === 'player' ? state.playerDeck : state.aiDeck;
    const hand = side === 'player' ? state.playerHand : state.aiHand;
    if (deck.length > 0 && hand.length < 7) {
      const drawn = deck.shift()!;
      if (bonusPower > 0) drawn.powerModifier += bonusPower;
      hand.push(drawn);
      return true;
    }
    return false;
  };

  const spawnInAdjacent = (tokenKey: keyof typeof TOKEN_DEFS) => {
    const adj = state.locations.filter((l) => {
      const arr = side === 'player' ? l.playerCards : l.aiCards;
      return Math.abs(l.index - locIndex) === 1 && arr.length < 4;
    });
    const dest = pickRandom(adj);
    if (dest) {
      const arr = side === 'player' ? dest.playerCards : dest.aiCards;
      arr.push(makeToken(tokenKey, side, state.turn));
      return dest.def.name;
    }
    return null;
  };

  // Pure Faction Ability System — scales cleanly with Card Rarity (О -> Р -> СР -> УР/СП)!
  if (def.isSkill || def.faction === 'Бонус') {
    if (tier === 1) {
      const ally = pickRandom(alliesHere);
      if (ally) {
        ally.powerModifier += 2;
        state.logs = addLog(state.logs, state.turn, `ПРИЁМ «${def.name}»: +2 силы союзнику здесь!`, tone);
      } else {
        const enemy = pickRandom(enemiesHere);
        if (enemy) {
          enemy.powerModifier -= 2;
          state.logs = addLog(state.logs, state.turn, `ПРИЁМ «${def.name}»: −2 силы врагу здесь!`, tone);
        }
      }
    } else if (tier === 2) {
      alliesHere.forEach((c) => (c.powerModifier += 2));
      state.logs = addLog(state.logs, state.turn, `ПРИЁМ «${def.name}»: +2 ВСЕМ союзникам здесь!`, tone);
    } else if (tier === 3) {
      alliesHere.forEach((c) => (c.powerModifier += 2));
      enemiesHere.forEach((c) => (c.powerModifier -= 1));
      state.logs = addLog(state.logs, state.turn, `ПРИЁМ «${def.name}»: +2 союзникам и −1 врагам здесь!`, tone);
    } else {
      alliesHere.forEach((c) => (c.powerModifier += 3));
      enemiesHere.forEach((c) => (c.powerModifier -= 2));
      state.bonusEnergyNextTurn[side] += 1;
      state.logs = addLog(state.logs, state.turn, `ПРИЁМ «${def.name}» (УР): +3 союзникам, −2 врагам и +1 энергии!`, tone);
    }
    return;
  }

  switch (def.faction) {
    case 'Герой': {
      if (tier === 1) {
        const ally = pickRandom(alliesHere);
        if (ally) {
          ally.powerModifier += 1;
          state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Герой): +1 союзнику здесь!`, tone);
        }
      } else if (tier === 2) {
        alliesHere.forEach((c) => (c.powerModifier += 1));
        if (alliesHere.length > 0) {
          state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Герой): +1 ВСЕМ союзникам здесь!`, tone);
        }
      } else if (tier === 3) {
        alliesHere.forEach((c) => (c.powerModifier += 2));
        if (alliesHere.length > 0) {
          state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Герой СР): +2 ВСЕМ союзникам здесь!`, tone);
        }
      } else {
        alliesHere.forEach((c) => (c.powerModifier += 2));
        for (const l of state.locations) {
          if (Math.abs(l.index - locIndex) === 1) {
            const adjArr = side === 'player' ? l.playerCards : l.aiCards;
            adjArr.filter((c) => c.revealed).forEach((c) => (c.powerModifier += 1));
          }
        }
        state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Герой УР): +2 союзникам здесь и +1 в соседних районах!`, tone);
      }
      break;
    }

    case 'Злодей': {
      if (tier === 1) {
        const enemy = pickRandom(enemiesHere);
        if (enemy) {
          enemy.powerModifier -= 1;
          state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Злодей): −1 врагу здесь!`, tone);
        }
      } else if (tier === 2) {
        enemiesHere.forEach((c) => (c.powerModifier -= 1));
        if (enemiesHere.length > 0) {
          state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Злодей): −1 ВСЕМ врагам здесь!`, tone);
        }
      } else if (tier === 3) {
        enemiesHere.forEach((c) => (c.powerModifier -= 2));
        if (enemiesHere.length > 0) {
          state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Злодей СР): −2 ВСЕМ врагам здесь!`, tone);
        }
      } else {
        enemiesHere.forEach((c) => (c.powerModifier -= 2));
        const oppArr = oppSide === 'player' ? loc.playerCards : loc.aiCards;
        const weakIdx = oppArr.findIndex(
          (c) => c.revealed && computeCardPower(state, locIndex, c) <= 3
        );
        if (weakIdx !== -1) {
          const [victim] = oppArr.splice(weakIdx, 1);
          const vDef = getCardDef(victim.cardId, victim.tokenDef);
          state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Злодей УР): −2 врагам и уничтожает «${vDef.name}»!`, tone);
        } else if (enemiesHere.length > 0) {
          state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Злодей УР): −2 ВСЕМ врагам здесь!`, tone);
        }
      }
      break;
    }

    case 'Существо': {
      if (tier === 1 && alliesHere.length > 0) {
        card.powerModifier += 1;
        state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Существо): мутация +1 к силе!`, tone);
      } else if (tier >= 2) {
        state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Существо): запущена мутация каждый раунд!`, tone);
      }
      break;
    }

    case 'Робот': {
      if (tier === 1) {
        if (alliesHere.length > 0) {
          card.powerModifier += alliesHere.length;
          state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Робот): +${alliesHere.length} за союзников здесь!`, tone);
        }
      } else if (tier === 2) {
        const dest = spawnInAdjacent('token_drone');
        if (dest) {
          state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Робот): призвал Мини-дрона (2) в «${dest}»!`, tone);
        }
      } else if (tier === 3) {
        const dest = spawnInAdjacent('token_mouser');
        state.bonusEnergyNextTurn[side] += 1;
        state.logs = addLog(
          state.logs,
          state.turn,
          `${who} ${def.name} (Робот СР): +1 энергии на след. раунд${dest ? ` и Маузер (3) в «${dest}»` : ''}!`,
          tone
        );
      } else {
        const dest = spawnInAdjacent('token_mouser');
        state.bonusEnergyNextTurn[side] += 1;
        enemiesHere.forEach((c) => (c.powerModifier -= 1));
        state.logs = addLog(
          state.logs,
          state.turn,
          `${who} ${def.name} (Робот УР): Маузер${dest ? ` в «${dest}»` : ''}, +1 энергии и −1 врагам!`,
          tone
        );
      }
      break;
    }

    case 'Пурпурные драконы': {
      const target = pickRandom(enemiesHere);
      if (tier === 1) {
        if (target) {
          target.powerModifier -= 1;
          card.powerModifier += 1;
          state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Дракон): украл 1 силы у врага!`, tone);
        } else {
          card.powerModifier += 1;
          state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Дракон): налёт +1 силы!`, tone);
        }
      } else if (tier === 2) {
        if (target) {
          target.powerModifier -= 2;
          card.powerModifier += 2;
          state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Дракон): украл 2 силы у врага!`, tone);
        }
      } else if (tier === 3) {
        if (target) {
          target.powerModifier -= 2;
          card.powerModifier += 2;
        }
        drawOne(0);
        state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Дракон СР): украл 2 силы и добрал карту!`, tone);
      } else {
        if (target) {
          target.powerModifier -= 3;
          card.powerModifier += 3;
        }
        drawOne(2);
        state.logs = addLog(state.logs, state.turn, `${who} ${def.name} (Дракон УР): украл 3 силы и добрал усиленную (+2) карту!`, tone);
      }
      break;
    }
  }
}
export function resolveTurn(
  state: GameState,
  opponentPlaysOverride?: QueuedPlay[],
  opponentSnappedOverride?: boolean
): GameState {
  if (state.phase !== 'planning') return state;

  let next = structuredClone(state);
  const playerRemainingEnergy = getRemainingEnergy(state);

  if (opponentSnappedOverride && !next.aiSnapped) {
    next.aiSnapped = true;
    next.cubes = Math.min(8, next.cubes * 2);
  }

  // 1. Plan opponent plays (real friend in PvP, or AI in solo mode)
  const aiPlays = opponentPlaysOverride ?? planAiTurn(next);
  let aiSpentEnergy = 0;
  for (const ap of aiPlays) {
    const c = next.aiHand.find((x) => x.uid === ap.uid);
    if (c) aiSpentEnergy += getEffectiveCost(c);
  }
  const aiRemainingEnergy = Math.max(0, next.turn + next.bonusEnergyNextTurn.ai - aiSpentEnergy);

  // Reset bonus energy consumed this turn
  next.bonusEnergyNextTurn = { player: 0, ai: 0 };

  // 2. Determine alternating reveal priority (random on Turn 1, alternates every round!)
  const firstSide = getTurnRevealFirst(next);
  const revealOrder: Side[] = firstSide === 'player' ? ['player', 'ai'] : ['ai', 'player'];
  next.lastTurnReveals = [];

  // Track which locations each side played into this turn
  const playerPlayedLocs = new Set(next.queuedPlays.map((q) => q.locationIndex));
  const aiPlayedLocs = new Set(aiPlays.map((q) => q.locationIndex));

  // 3. Place cards onto board (unrevealed first, then reveal in order)
  const placedThisTurn: Array<{ side: Side; locIndex: number; uid: string }> = [];

  for (const qp of next.queuedPlays) {
    const idx = next.playerHand.findIndex((c) => c.uid === qp.uid);
    if (idx !== -1) {
      const isSkill = getCardDef(next.playerHand[idx].cardId).isSkill;
      if (isSkill || next.locations[qp.locationIndex].playerCards.length < 4) {
        const [card] = next.playerHand.splice(idx, 1);
        card.playedTurn = next.turn;
        card.revealed = false;
        next.locations[qp.locationIndex].playerCards.push(card);
        placedThisTurn.push({ side: 'player', locIndex: qp.locationIndex, uid: card.uid });
      }
    }
  }
  next.queuedPlays = [];

  for (const ap of aiPlays) {
    const idx = next.aiHand.findIndex((c) => c.uid === ap.uid);
    if (idx !== -1) {
      const isSkill = getCardDef(next.aiHand[idx].cardId).isSkill;
      if (isSkill || next.locations[ap.locationIndex].aiCards.length < 4) {
        const [card] = next.aiHand.splice(idx, 1);
        card.playedTurn = next.turn;
        card.revealed = false;
        next.locations[ap.locationIndex].aiCards.push(card);
        placedThisTurn.push({ side: 'ai', locIndex: ap.locationIndex, uid: card.uid });
      }
    }
  }

  // 4. Reveal cards in priority order & execute On Reveal (banish Skills after resolving!)
  for (const side of revealOrder) {
    const sidePlays = placedThisTurn.filter((p) => p.side === side);
    for (const p of sidePlays) {
      const loc = next.locations[p.locIndex];
      const arr = side === 'player' ? loc.playerCards : loc.aiCards;
      const card = arr.find((c) => c.uid === p.uid);
      if (!card) continue;
      card.revealed = true;
      const enemyPlayedHere =
        side === 'player'
          ? aiPlayedLocs.has(p.locIndex)
          : playerPlayedLocs.has(p.locIndex);
      const def = getCardDef(card.cardId, card.tokenDef);
      next.lastTurnReveals.push({
        uid: card.uid,
        side,
        locIndex: p.locIndex,
        cardId: card.cardId,
        isSkill: def.isSkill,
      });
      executeOnReveal(next, p.locIndex, card, enemyPlayedHere);

      // Skill cards banish immediately after firing their effect, freeing the slot!
      if (def.isSkill) {
        const banishIdx = arr.findIndex((c) => c.uid === card.uid);
        if (banishIdx !== -1) arr.splice(banishIdx, 1);
      }
    }
  }

  // 5. End of Turn Faction Abilities — Существо («Мутация») scales with Rarity!
  for (let i = 0; i < 3; i++) {
    const loc = next.locations[i];
    for (const side of ['player', 'ai'] as Side[]) {
      const cards = (side === 'player' ? loc.playerCards : loc.aiCards).filter((c) => c.revealed);
      for (const c of cards) {
        const def = getCardDef(c.cardId, c.tokenDef);
        if (def.isSkill || def.faction !== 'Существо') continue;
        const tier = getRarityTier(def.rarity);
        if (tier === 2) {
          c.powerModifier += 1;
        } else if (tier === 3) {
          c.powerModifier += 2;
        } else if (tier === 4) {
          c.powerModifier += 2;
          const otherAllies = cards.filter((a) => a.uid !== c.uid);
          if (otherAllies.length > 0) {
            const ally = otherAllies[Math.floor(Math.random() * otherAllies.length)];
            ally.powerModifier += 1;
          }
        }
      }
    }
  }

  // 6. Check if match finished (after Turn 5)
  if (next.turn >= next.maxTurns) {
    next.phase = 'finished';
    next.winner = getLeader(next);
    const msg =
      next.winner === 'player'
        ? `КАВАБАНГА! Победа — вы забрали ${next.cubes} канистр мутагена!`
        : next.winner === 'ai'
        ? `ПОРАЖЕНИЕ! Клан Фут забрал ${next.cubes} канистр мутагена.`
        : `НИЧЬЯ! Силы в районах равны.`;
    next.logs = addLog(next.logs, next.turn, msg, 'snap');
    return next;
  }

  // 7. Advance to next turn
  next.turn += 1;
  next.maxEnergy = next.turn + next.bonusEnergyNextTurn.player;
  next.energy = next.maxEnergy;

  // Draw 1 card each
  if (next.playerDeck.length > 0 && next.playerHand.length < 7) {
    next.playerHand.push(next.playerDeck.shift()!);
  }
  if (next.aiDeck.length > 0 && next.aiHand.length < 7) {
    next.aiHand.push(next.aiDeck.shift()!);
  }

  // Reveal Location 2 on Turn 2, Location 3 on Turn 3
  if (next.turn === 2 || next.turn === 3) {
    const locIdx = next.turn - 1;
    next.locations[locIdx].revealed = true;
    next.logs = addLog(
      next.logs,
      next.turn,
      `Открыт новый район: ${next.locations[locIdx].def.name}!`,
      'location'
    );
    next = triggerLocationReveal(next, locIdx);
  }

  // AI occasionally triggers Foot Surge on turn 3 or 4 if winning (Solo vs AI only!)
  if (
    !opponentPlaysOverride &&
    !next.aiSnapped &&
    (next.turn === 3 || next.turn === 4) &&
    getLeader(next) === 'ai' &&
    Math.random() < 0.45
  ) {
    next.aiSnapped = true;
    next.cubes = Math.min(8, next.cubes * 2);
    next.bonusEnergyNextTurn.ai += 1;
    next.logs = addLog(
      next.logs,
      next.turn,
      `ЯРОСТЬ КЛАНА ФУТ! Бот удвоил ставку до ${next.cubes} канистр мутагена!`,
      'snap'
    );
  }

  return next;
}

/**
 * Mirrors an authoritative Host GameState so the Guest (Player 2) sees
 * their own cards at the bottom ('player') and Host's cards at the top ('ai').
 */
export function mirrorGameStateForGuest(state: GameState): GameState {
  const flipSide = (s: Side): Side => (s === 'player' ? 'ai' : 'player');
  const flipCards = (arr: CardInstance[]): CardInstance[] =>
    arr.map((c) => ({ ...structuredClone(c), owner: flipSide(c.owner) }));

  const next = structuredClone(state);
  const guestEnergy = next.turn + next.bonusEnergyNextTurn.ai;

  return {
    ...next,
    initialRevealFirst: flipSide(next.initialRevealFirst ?? 'player'),
    energy: guestEnergy,
    maxEnergy: guestEnergy,
    bonusEnergyNextTurn: {
      player: next.bonusEnergyNextTurn.ai,
      ai: next.bonusEnergyNextTurn.player,
    },
    playerSnapped: next.aiSnapped,
    aiSnapped: next.playerSnapped,
    retreatedBy: next.retreatedBy ? flipSide(next.retreatedBy) : null,
    winner:
      next.winner === 'player'
        ? 'ai'
        : next.winner === 'ai'
        ? 'player'
        : next.winner,
    playerDeck: flipCards(next.aiDeck),
    playerHand: flipCards(next.aiHand),
    aiDeck: flipCards(next.playerDeck),
    aiHand: flipCards(next.playerHand),
    queuedPlays: [],
    lastTurnReveals: (next.lastTurnReveals ?? []).map((r) => ({
      ...r,
      side: flipSide(r.side),
    })),
    locations: next.locations.map((loc) => ({
      ...loc,
      playerCards: flipCards(loc.aiCards),
      aiCards: flipCards(loc.playerCards),
      playerBonus: loc.aiBonus,
      aiBonus: loc.playerBonus,
    })),
  };
}

export function opponentRetreat(state: GameState): GameState {
  if (state.phase === 'finished') return state;
  const next = structuredClone(state);
  next.phase = 'finished';
  next.retreatedBy = 'ai';
  next.winner = 'player';
  next.logs = addLog(
    next.logs,
    next.turn,
    'Соперник бросил Дымовую шашку и отступил! Победа за вами!',
    'snap'
  );
  return next;
}
