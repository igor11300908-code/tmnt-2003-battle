import { ALL_CARDS } from './catalog';
import { CardDef, Rarity } from './types';

export const RARITY_META: Record<
  Rarity,
  { short: string; full: string; color: string; bg: string; glow: string }
> = {
  О: {
    short: 'О',
    full: 'Обычная',
    color: '#94a3b8',
    bg: '#334155',
    glow: 'rgba(148, 163, 184, 0.35)',
  },
  Р: {
    short: 'Р',
    full: 'Редкая',
    color: '#38bdf8',
    bg: '#0284c7',
    glow: 'rgba(56, 189, 248, 0.5)',
  },
  СР: {
    short: 'СР',
    full: 'Суперредкая',
    color: '#c084fc',
    bg: '#7e22ce',
    glow: 'rgba(192, 132, 252, 0.55)',
  },
  УР: {
    short: 'УР',
    full: 'Ультраредкая',
    color: '#facc15',
    bg: '#ca8a04',
    glow: 'rgba(250, 204, 21, 0.65)',
  },
  СП: {
    short: 'СП',
    full: 'Серебряная промо',
    color: '#e2e8f0',
    bg: '#64748b',
    glow: 'rgba(226, 232, 240, 0.55)',
  },
};

export const STARTER_CARD_IDS: string[] = [
  'tmnt-set1-1',  // №1 (О, 1⚡) Посох бо Донателло (Приём)
  'tmnt-set1-26', // №26 (О, 1⚡) Леонардо - медведь - оборотень
  'tmnt-set1-2',  // №2 (О, 2⚡) Донателло, злобная ухмылка
  'tmnt-set1-7',  // №7 (О, 2⚡) Сплинтер
  'tmnt-set1-11', // №11 (О, 2⚡) Кейси и Эйприл
  'tmnt-set1-22', // №22 (О, 3⚡) Сплинтер в атаке
  'tmnt-set1-27', // №27 (О, 3⚡) Рафаэль рычит
  'tmnt-set1-35', // №35 (О, 3⚡) Рафаэль в канализационном скафандре
  'tmnt-set1-9',  // №9 (О, 4⚡) Микеланджело с нунчаками
  'tmnt-set1-20', // №20 (О, 4⚡) Леонардо и Рафаэль
];

export interface OwnedCardState {
  level: number;  // 1..5 (each level above 1 gives +1 bonus power in battle!)
  shards: number; // duplicate upgrade points
}

export interface PlayerProfile {
  coins: number;
  mutagen: number;
  rankPoints: number;
  wins: number;
  matches: number;
  owned: Record<string, OwnedCardState>;
  giftCount: number;
}

export const RANK_POINTS_PER_TIER = 10;

export interface RankDef {
  name: string;
  color: string;
  arenaArt: string;
}

export const RANKS: RankDef[] = [
  { name: 'Ученик', color: '#94a3b8', arenaArt: '/locations/sewer_lair.jpg' },
  { name: 'Новичок Додзё', color: '#4ade80', arenaArt: '/locations/sewer_lair.jpg' },
  { name: 'Ниндзя', color: '#38bdf8', arenaArt: '/locations/ny_rooftops.jpg' },
  { name: 'Воин Тени', color: '#818cf8', arenaArt: '/locations/ny_rooftops.jpg' },
  { name: 'Сэнсэй', color: '#c084fc', arenaArt: '/locations/ancient_dojo.jpg' },
  { name: 'Мастер', color: '#f59e0b', arenaArt: '/locations/ancient_dojo.jpg' },
  { name: 'Грандмастер', color: '#fb7185', arenaArt: '/locations/foot_hq.jpg' },
  { name: 'Чемпион Нексуса', color: '#facc15', arenaArt: '/locations/battle_nexus.jpg' },
  { name: 'Легенда Нью-Йорка', color: '#22c55e', arenaArt: '/locations/battle_nexus.jpg' },
];

export interface RankProgress {
  index: number;
  name: string;
  nextName: string | null;
  color: string;
  arenaArt: string;
  currentInRank: number;
  needed: number;
  isMax: boolean;
  pct: number;
  totalPoints: number;
}

export function getRankProgress(rankPoints: number): RankProgress {
  const safePts = Math.max(0, Math.floor(rankPoints || 0));
  const maxIdx = RANKS.length - 1;
  const idx = Math.min(maxIdx, Math.floor(safePts / RANK_POINTS_PER_TIER));
  const isMax = idx >= maxIdx;
  const currentInRank = isMax ? RANK_POINTS_PER_TIER : safePts % RANK_POINTS_PER_TIER;
  const rank = RANKS[idx];
  return {
    index: idx,
    name: rank.name,
    nextName: isMax ? null : RANKS[idx + 1].name,
    color: rank.color,
    arenaArt: rank.arenaArt,
    currentInRank,
    needed: RANK_POINTS_PER_TIER,
    isMax,
    pct: isMax ? 100 : Math.round((currentInRank / RANK_POINTS_PER_TIER) * 100),
    totalPoints: safePts,
  };
}

export const MAX_CARD_LEVEL = 5;

export function getUpgradeCost(level: number): { shards: number; coins: number } {
  return {
    shards: level,      // 1, 2, 3, 4 shards
    coins: level * 60,  // 60, 120, 180, 240 coins
  };
}

export function canUpgradeCard(
  profile: PlayerProfile,
  cardId: string
): boolean {
  const entry = profile.owned[cardId];
  if (!entry || entry.level >= MAX_CARD_LEVEL) return false;
  const cost = getUpgradeCost(entry.level);
  return entry.shards >= cost.shards && profile.coins >= cost.coins;
}

export function upgradeCard(
  profile: PlayerProfile,
  cardId: string
): PlayerProfile {
  if (!canUpgradeCard(profile, cardId)) return profile;
  const entry = profile.owned[cardId];
  const cost = getUpgradeCost(entry.level);
  return {
    ...profile,
    coins: profile.coins - cost.coins,
    owned: {
      ...profile.owned,
      [cardId]: {
        level: entry.level + 1,
        shards: entry.shards - cost.shards,
      },
    },
  };
}

export function createStarterProfile(): PlayerProfile {
  const owned: Record<string, OwnedCardState> = {};
  for (const id of STARTER_CARD_IDS) {
    owned[id] = { level: 1, shards: 0 };
  }
  return {
    coins: 200,
    mutagen: 10,
    rankPoints: 0,
    wins: 0,
    matches: 0,
    owned,
    giftCount: 0,
  };
}

const PROFILE_STORAGE_KEY = 'tmnt_f4_profile_v2';

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      if (parsed && parsed.owned && Object.keys(parsed.owned).length >= 10) {
        return {
          coins: parsed.coins ?? 200,
          mutagen: parsed.mutagen ?? 10,
          rankPoints: parsed.rankPoints ?? 0,
          wins: parsed.wins ?? 0,
          matches: parsed.matches ?? 0,
          owned: parsed.owned,
          giftCount: parsed.giftCount ?? 0,
        };
      }
    }
  } catch {
    // ignore
  }
  return createStarterProfile();
}

export function saveProfile(profile: PlayerProfile): void {
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

export interface ShopPackDef {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  cardCount: number;
  accent: string;
  coverImg: string;
  badge: string;
  isTin?: boolean;
  weights: Record<Rarity, number>;
  guaranteedMinRarity?: Rarity;
  bonusCoinsRange: [number, number];
  bonusMutagen: number;
}

export const SHOP_PACKS: ShopPackDef[] = [
  {
    id: 'street_pack',
    name: 'Набор «Путь Ниндзя»',
    subtitle: '3 карты (от Обычной до Ультраредкой) + бонус монет',
    price: 100,
    cardCount: 3,
    accent: '#22c55e',
    coverImg: '/packs/pack1.jpg',
    badge: 'СЕРИЯ 1 · 3 КАРТЫ',
    weights: { О: 62, Р: 25, СР: 9, УР: 2, СП: 2 },
    bonusCoinsRange: [15, 40],
    bonusMutagen: 1,
  },
  {
    id: 'shadow_pack',
    name: 'Набор «Воины Тени»',
    subtitle: '5 карт · Гарантированно минимум Редкая + высокий шанс на СР/УР',
    price: 250,
    cardCount: 5,
    accent: '#a855f7',
    coverImg: '/packs/pack2.jpg',
    badge: 'СЕРИЯ 2 · 5 КАРТ',
    weights: { О: 35, Р: 37, СР: 18, УР: 6, СП: 4 },
    guaranteedMinRarity: 'Р',
    bonusCoinsRange: [30, 75],
    bonusMutagen: 3,
  },
  {
    id: 'nexus_chest',
    name: 'Набор «Братья по Оружию»',
    subtitle: '5 карт · ГАРАНТИЯ Суперредкой или Ультраредкой + гора усилений!',
    price: 500,
    cardCount: 5,
    accent: '#facc15',
    coverImg: '/packs/pack3.jpg',
    badge: 'СЕРИЯ 3 · ПРЕМИУМ',
    weights: { О: 15, Р: 35, СР: 30, УР: 14, СП: 6 },
    guaranteedMinRarity: 'СР',
    bonusCoinsRange: [60, 120],
    bonusMutagen: 6,
  },
  {
    id: 'mega_tin',
    name: 'Мега-Сундучок TMNT 2003',
    subtitle: '10 АБСОЛЮТНО РАЗНЫХ КАРТ · Гарантия 1 Ультраредкой + 2 Суперредких + 10 мутагена!',
    price: 850,
    cardCount: 10,
    accent: '#0ea5e9',
    coverImg: '/packs/mega_tin.png',
    badge: 'МЕГА НАБОР · 10 РАЗНЫХ КАРТ',
    isTin: true,
    weights: { О: 15, Р: 40, СР: 27, УР: 12, СП: 6 },
    guaranteedMinRarity: 'УР',
    bonusCoinsRange: [100, 180],
    bonusMutagen: 10,
  },
];

export interface PackDropItem {
  card: CardDef;
  isNew: boolean;
  shardsGained: number;
}

export interface PackOpenResult {
  pack: ShopPackDef;
  drops: PackDropItem[];
  bonusCoins: number;
  bonusMutagen: number;
  updatedProfile: PlayerProfile;
}

function rollRarity(weights: Record<Rarity, number>): Rarity {
  const entries = Object.entries(weights) as Array<[Rarity, number]>;
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [rar, w] of entries) {
    r -= w;
    if (r <= 0) return rar;
  }
  return 'О';
}

function pickCardByRarity(
  rarity: Rarity,
  owned: Record<string, OwnedCardState>,
  excludeIds: Set<string>
): CardDef {
  const allOfRarity = ALL_CARDS.filter(
    (c) => c.rarity === rarity && !excludeIds.has(c.id)
  );
  // 65% chance to favor an unowned card if available so collection progresses nicely!
  const unowned = allOfRarity.filter((c) => !owned[c.id]);
  const pool =
    unowned.length > 0 && Math.random() < 0.65
      ? unowned
      : allOfRarity.length > 0
      ? allOfRarity
      : ALL_CARDS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function openShopPack(
  profile: PlayerProfile,
  pack: ShopPackDef
): PackOpenResult | null {
  if (profile.coins < pack.price) return null;

  const nextOwned: Record<string, OwnedCardState> = { ...profile.owned };
  const drops: PackDropItem[] = [];
  const usedInPack = new Set<string>();

  for (let i = 0; i < pack.cardCount; i++) {
    let rarity: Rarity;
    if (pack.isTin) {
      // Mega Tin guarantees: slot 9 = УР, slots 7 & 8 = СР, others weighted (all 10 strictly unique!)
      if (i === pack.cardCount - 1) {
        rarity = 'УР';
      } else if (i >= pack.cardCount - 3) {
        rarity = 'СР';
      } else {
        rarity = rollRarity(pack.weights);
      }
    } else if (i === pack.cardCount - 1 && pack.guaranteedMinRarity) {
      if (pack.guaranteedMinRarity === 'СР') {
        rarity = Math.random() < 0.35 ? 'УР' : 'СР';
      } else {
        const r = Math.random();
        rarity = r < 0.12 ? 'УР' : r < 0.4 ? 'СР' : 'Р';
      }
    } else {
      rarity = rollRarity(pack.weights);
    }

    const card = pickCardByRarity(rarity, nextOwned, usedInPack);
    usedInPack.add(card.id);

    const alreadyOwned = Boolean(nextOwned[card.id]);
    if (!alreadyOwned) {
      nextOwned[card.id] = { level: 1, shards: 0 };
      drops.push({ card, isNew: true, shardsGained: 0 });
    } else {
      const shardsGain = rarity === 'УР' ? 3 : rarity === 'СР' ? 2 : 1;
      nextOwned[card.id] = {
        ...nextOwned[card.id],
        shards: nextOwned[card.id].shards + shardsGain,
      };
      drops.push({ card, isNew: false, shardsGained: shardsGain });
    }
  }

  const [minC, maxC] = pack.bonusCoinsRange;
  const bonusCoins = minC + Math.floor(Math.random() * (maxC - minC + 1));

  const updatedProfile: PlayerProfile = {
    ...profile,
    coins: profile.coins - pack.price + bonusCoins,
    mutagen: profile.mutagen + pack.bonusMutagen,
    owned: nextOwned,
  };

  return {
    pack,
    drops,
    bonusCoins,
    bonusMutagen: pack.bonusMutagen,
    updatedProfile,
  };
}
