export type SetId = 'set1' | 'set2' | 'set3';
export type Faction =
  | 'Герой'
  | 'Злодей'
  | 'Существо'
  | 'Робот'
  | 'Пурпурные драконы'
  | 'Бонус';
export type Rarity = 'О' | 'Р' | 'СР' | 'УР' | 'СП';
export type AbilityType =
  | 'onReveal'
  | 'ongoing'
  | 'endOfTurn'
  | 'skill'
  | 'berserk'
  | 'ambush'
  | 'teleport'
  | 'hack'
  | 'armor'
  | 'execute'
  | 'summon'
  | 'siphon'
  | 'scout'
  | 'surge'
  | 'solo'
  | 'leader'
  | 'duel'
  | 'passive'
  | 'none';
export type Side = 'player' | 'ai';
export type StatKey = 'str' | 'agi' | 'ski' | 'wit';

export interface CardStats {
  str: number; // Сила
  agi: number; // Ловкость
  ski: number; // Мастерство
  wit: number; // Смекалка
}

export interface CardDef {
  id: string;
  num: string;
  name: string;
  setId: SetId;
  setName: string;
  faction: Faction;
  rarity: Rarity;
  cost: number;
  power: number;
  stats: CardStats;
  isSkill?: boolean;
  abilityType: AbilityType;
  abilityId: string;
  abilityText: string;
  signature: boolean;
  accentColor: string;
  emoji: string;
}

export interface CardInstance {
  uid: string;
  cardId: string;
  owner: Side;
  basePower: number;
  powerModifier: number; // permanent buffs/debuffs
  costModifier: number;
  revealed: boolean;
  playedTurn: number;
  isToken?: boolean;
  tokenDef?: CardDef;
}

export interface LocationDef {
  id: string;
  name: string;
  description: string;
  accent: string;
  emoji: string;
  stat: StatKey;
}

export interface LocationState {
  index: number;
  def: LocationDef;
  revealed: boolean;
  playerCards: CardInstance[];
  aiCards: CardInstance[];
  playerBonus: number; // temporary/location power bonus
  aiBonus: number;
}

export interface QueuedPlay {
  uid: string;
  locationIndex: number;
}

export interface LogEntry {
  id: string;
  turn: number;
  text: string;
  tone: 'info' | 'player' | 'ai' | 'snap' | 'location';
}

export interface RevealStep {
  uid: string;
  side: Side;
  locIndex: number;
  cardId: string;
  isSkill?: boolean;
}

export interface GameState {
  turn: number; // 1..5
  maxTurns: number; // 5
  phase: 'planning' | 'resolving' | 'finished';
  initialRevealFirst: Side; // Randomly chosen before Turn 1; alternates every turn!
  energy: number;
  maxEnergy: number;
  bonusEnergyNextTurn: { player: number; ai: number };
  cubes: number; // 1 -> 2 -> 4 -> 8
  playerSnapped: boolean;
  aiSnapped: boolean;
  retreatedBy: Side | null;
  winner: Side | 'draw' | null;
  locations: LocationState[];
  playerDeck: CardInstance[];
  playerHand: CardInstance[];
  aiDeck: CardInstance[];
  aiHand: CardInstance[];
  queuedPlays: QueuedPlay[];
  logs: LogEntry[];
  lastRevealEvents: string[];
  lastTurnReveals: RevealStep[];
}

export interface PresetDeck {
  id: string;
  name: string;
  subtitle: string;
  accent: string;
  cardIds: string[];
}
