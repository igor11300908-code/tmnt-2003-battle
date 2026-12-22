import rawCards from '../data/cards.json';
import { CardDef, PresetDeck } from './types';

export const ALL_CARDS: CardDef[] = rawCards as CardDef[];

export const CARD_MAP: Map<string, CardDef> = new Map(
  ALL_CARDS.map((c) => [c.id, c])
);

export const SIGNATURE_CARDS: CardDef[] = ALL_CARDS.filter((c) => c.signature);

export const TOKEN_DEFS: Record<string, CardDef> = {
  token_foot: {
    id: 'token_foot',
    num: '67',
    name: 'Ниндзя Фут',
    setId: 'set1',
    setName: 'Путь ниндзя',
    faction: 'Злодей',
    rarity: 'О',
    cost: 1,
    power: 2,
    stats: { str: 2, agi: 3, ski: 2, wit: 1 },
    abilityType: 'none',
    abilityId: 'none',
    abilityText: 'Призванный боец Клана Фут.',
    signature: false,
    accentColor: '#991b1b',
    emoji: '🥷',
  },
  token_mouser: {
    id: 'token_mouser',
    num: '136',
    name: 'Маузер',
    setId: 'set1',
    setName: 'Путь ниндзя',
    faction: 'Робот',
    rarity: 'О',
    cost: 1,
    power: 3,
    stats: { str: 2, agi: 3, ski: 2, wit: 4 },
    abilityType: 'none',
    abilityId: 'none',
    abilityText: 'Боевой робот Бакстера Стокмана.',
    signature: false,
    accentColor: '#0284c7',
    emoji: '🤖',
  },
  token_drone: {
    id: 'token_drone',
    num: '332',
    name: 'Мини-дрон',
    setId: 'set2',
    setName: 'Воины тени',
    faction: 'Робот',
    rarity: 'О',
    cost: 1,
    power: 2,
    stats: { str: 1, agi: 2, ski: 2, wit: 4 },
    abilityType: 'none',
    abilityId: 'none',
    abilityText: 'Призванный разведывательный дрон.',
    signature: false,
    accentColor: '#0ea5e9',
    emoji: '⚙️',
  },
};

export function getCardDef(cardId: string, tokenDef?: CardDef): CardDef {
  if (tokenDef) return tokenDef;
  const found = CARD_MAP.get(cardId) ?? TOKEN_DEFS[cardId];
  if (!found) {
    return ALL_CARDS[0];
  }
  return found;
}

export const DECK_SIZE = 10;

/**
 * Generates a balanced 10-card random deck strictly from the player's owned cards.
 * Enforces a smooth 5-round energy curve:
 *   2×(1⚡), 3×(2⚡), 2×(3⚡), 2×(4⚡), 1×(5⚡)
 * Guarantees you never get stuck with a hand full of 4–5 energy cards!
 */
export function generateRandomDeckFromOwned(ownedIds: string[]): string[] {
  const pool = ownedIds.map((id) => getCardDef(id));
  if (pool.length <= DECK_SIZE) {
    return [...pool].sort(() => Math.random() - 0.5).map((c) => c.id);
  }

  const targetCurve = [1, 1, 2, 2, 2, 3, 3, 4, 4, 5];
  const picked = new Set<string>();
  const result: CardDef[] = [];
  const unfilledTargets: number[] = [];

  // Pass 1: exact cost match per slot on the ideal energy curve
  for (const targetCost of targetCurve) {
    const candidates = pool.filter(
      (c) => c.cost === targetCost && !picked.has(c.id)
    );
    if (candidates.length > 0) {
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      picked.add(chosen.id);
      result.push(chosen);
    } else {
      unfilledTargets.push(targetCost);
    }
  }

  // Pass 2: fill any missing slots with the closest cost, capping 4-5⚡ cards at 3 max when possible
  for (const targetCost of unfilledTargets) {
    const remaining = pool.filter((c) => !picked.has(c.id));
    if (remaining.length === 0) break;

    const highCostCount = result.filter((c) => c.cost >= 4).length;
    const lowCostAvailable = remaining.filter((c) => c.cost <= 3);
    const searchPool =
      highCostCount >= 3 && lowCostAvailable.length > 0
        ? lowCostAvailable
        : remaining;

    searchPool.sort((a, b) => {
      const da = Math.abs(a.cost - targetCost);
      const db = Math.abs(b.cost - targetCost);
      if (da !== db) return da - db;
      return Math.random() - 0.5;
    });

    const chosen = searchPool[0];
    picked.add(chosen.id);
    result.push(chosen);
  }

  // Shuffle final 10 cards so the 5x2 blind-deal positions are unpredictable
  return result.sort(() => Math.random() - 0.5).map((c) => c.id);
}

/**
 * Generates 5 Draft boosters strictly from the player's owned cards.
 * Scales pack size cleanly to how many cards are unlocked (2..4 choices per pack,
 * picking 2 cards per pack -> 10 cards total, zero duplicates).
 */
export function generateDraftPacksFromOwned(ownedIds: string[]): CardDef[][] {
  const ownedCards = ownedIds
    .map((id) => getCardDef(id))
    .sort(() => Math.random() - 0.5);

  const totalOwned = ownedCards.length;
  // Determine choices per pack: 4 if 20+, 3 if 15..19, 2 if 10..14
  const perPack = totalOwned >= 20 ? 4 : totalOwned >= 15 ? 3 : 2;

  // Group lightly by cost so early packs lean lower cost and later packs lean higher cost
  const sortedByCost = [...ownedCards].sort(
    (a, b) => a.cost - b.cost + (Math.random() - 0.5) * 1.6
  );

  const packs: CardDef[][] = [];
  const used = new Set<string>();

  for (let p = 0; p < 5; p++) {
    const remaining = sortedByCost.filter((c) => !used.has(c.id));
    // Take `perPack` cards from the front slice (with slight shuffle for variety)
    const slice = remaining.slice(0, Math.min(remaining.length, perPack + 2));
    const chosen = [...slice]
      .sort(() => Math.random() - 0.5)
      .slice(0, Math.min(perPack, remaining.length));
    chosen.forEach((c) => used.add(c.id));
    packs.push(chosen);
  }

  return packs;
}

/**
 * Generates a balanced 10-card random deck from ALL 677 TMNT 2003 cards (used for AI opponents).
 */
export function generateRandomBalancedDeck(): string[] {
  const picked = new Set<string>();
  const result: string[] = [];

  for (const targetCost of [1, 1, 2, 2, 2, 3, 3, 4, 4, 5]) {
    const pool = ALL_CARDS.filter(
      (c) => c.cost === targetCost && !picked.has(c.id)
    );
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    if (chosen) {
      picked.add(chosen.id);
      result.push(chosen.id);
    }
  }
  return result;
}

export const PRESET_DECKS: PresetDeck[] = [
  {
    id: 'turtles_core',
    name: 'Боевая Четвёрка',
    subtitle: 'Черепашки, Сплинтер, Кейси и Эйприл — синергия Героев',
    accent: '#16a34a',
    cardIds: [
      'tmnt-set1-1',   // Посох бо Донателло (1/1)
      'tmnt-set2-436', // Пицца мутант (1/1)
      'tmnt-set1-12',  // Донателло (2/2)
      'tmnt-set1-17',  // Микеланджело (2/3)
      'tmnt-set1-55',  // Кейси Джонс защита (2/3)
      'tmnt-set1-5',   // Леонардо (3/4)
      'tmnt-set1-27',  // Рафаэль рычит (3/5)
      'tmnt-set1-3',   // Сплинтер (4/4)
      'tmnt-set1-20',  // Леонардо и Рафаэль (4/6)
      'tmnt-set2-261', // Сила четверых (5/4)
    ],
  },
  {
    id: 'foot_clan',
    name: 'Клан Фут и Шреддер',
    subtitle: 'Ослабление врагов, уничтожение и мощь Тенгу-Шреддера',
    accent: '#dc2626',
    cardIds: [
      'tmnt-set1-31',  // Солдат фут - мутант (1/2)
      'tmnt-set1-93',  // Офицер фут (2/2)
      'tmnt-set1-136', // Стокман - робот-паук (2/3)
      'tmnt-set1-110', // Стокман - киборг (3/3)
      'tmnt-set1-151', // Ороку - Саки (3/4)
      'tmnt-set1-203', // Карай, лидер Фут (3/4)
      'tmnt-set1-8',   // Ч'релл - Шреддер (4/6)
      'tmnt-set2-353', // Карай Леди Шреддер (4/6)
      'tmnt-set1-175', // Шреддер УР (5/8)
      'tmnt-set3-521', // Тенгу-Шреддер воскрешение УР (5/10)
    ],
  },
  {
    id: 'nexus_legends',
    name: 'Легенды Нексуса',
    subtitle: 'Усаги, Кожеголовый, Бишоп и Серебряный Страж',
    accent: '#eab308',
    cardIds: [
      'tmnt-set3-543', // Пицца Чили (1/2)
      'tmnt-set1-11',  // Кейси и Эйприл (2/3)
      'tmnt-set2-291', // Эйприл киберпространство (2/2)
      'tmnt-set1-76',  // Профессор Ханикатт (3/3)
      'tmnt-set2-299', // Усаги (3/5)
      'tmnt-set3-523', // Кожеголовый нападение под водой (3/4)
      'tmnt-set1-141', // Кожеголовый (4/8)
      'tmnt-set2-271', // Агент Бишоп (4/5)
      'tmnt-set3-522', // Серебряный Страж (4/6)
      'tmnt-set3-568', // Усаги и Леонардо УР (5/8)
    ],
  },
];
