import { Faction, Rarity } from './types';

export type RarityTier = 1 | 2 | 3 | 4;

export function getRarityTier(rarity: Rarity): RarityTier {
  switch (rarity) {
    case 'О':
      return 1;
    case 'Р':
      return 2;
    case 'СР':
      return 3;
    case 'УР':
    case 'СП':
      return 4;
    default:
      return 1;
  }
}

export const TIER_ROMAN: Record<RarityTier, string> = {
  1: 'I (Обычная)',
  2: 'II (Редкая)',
  3: 'III (Суперредкая)',
  4: 'IV (Ультра / Промо)',
};

export interface FactionMeta {
  id: Faction;
  label: string;
  short: string;
  color: string;
  bg: string;
  abilityName: string;
  synergyName: string;
  synergyDesc: string;
  tiers: Record<RarityTier, string>;
}

export const FACTION_META: Record<Faction, FactionMeta> = {
  Герой: {
    id: 'Герой',
    label: 'Герой',
    short: 'ГЕРОЙ',
    color: '#22c55e',
    bg: 'rgba(34, 197, 94, 0.2)',
    abilityName: 'БРАТСТВО ЧЕРЕПАХ',
    synergyName: 'Братство',
    synergyDesc: '2+ Героя в одном районе дают +1 к силе каждому Герою здесь.',
    tiers: {
      1: 'При выходе: +1 к силе случайному союзнику в этом районе.',
      2: 'При выходе: +1 к силе ВСЕМ союзникам в этом районе.',
      3: 'При выходе: +2 к силе ВСЕМ союзникам в этом районе.',
      4: 'При выходе: +2 ВСЕМ союзникам здесь и +1 союзникам в соседних районах!',
    },
  },
  Злодей: {
    id: 'Злодей',
    label: 'Злодей',
    short: 'ЗЛОДЕЙ',
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.2)',
    abilityName: 'КОВАРНЫЙ УДАР',
    synergyName: 'Заговор Фут',
    synergyDesc: '2+ Злодея в одном районе дают +1 к силе каждому Злодею здесь.',
    tiers: {
      1: 'При выходе: −1 к силе случайному врагу в этом районе.',
      2: 'При выходе: −1 к силе ВСЕМ врагам в этом районе.',
      3: 'При выходе: −2 к силе ВСЕМ врагам в этом районе.',
      4: 'При выходе: −2 ВСЕМ врагам здесь и уничтожает врага с силой 3 или ниже!',
    },
  },
  Существо: {
    id: 'Существо',
    label: 'Существо',
    short: 'МУТАНТ',
    color: '#14b8a6',
    bg: 'rgba(20, 184, 166, 0.2)',
    abilityName: 'МУТАЦИЯ',
    synergyName: 'Стая мутантов',
    synergyDesc: '2+ Существа в одном районе дают +1 к силе каждому Существу здесь.',
    tiers: {
      1: 'При выходе: +1 к своей силе, если в районе уже есть союзник.',
      2: 'В конце каждого раунда: +1 к своей силе.',
      3: 'В конце каждого раунда: +2 к своей силе.',
      4: 'В конце каждого раунда: +2 себе и +1 случайному союзнику здесь!',
    },
  },
  Робот: {
    id: 'Робот',
    label: 'Робот',
    short: 'РОБОТ',
    color: '#0ea5e9',
    bg: 'rgba(14, 165, 233, 0.2)',
    abilityName: 'КИБЕР-ПРОТОКОЛ',
    synergyName: 'Кибер-сеть',
    synergyDesc: '2+ Робота в одном районе дают +1 к силе каждому Роботу здесь.',
    tiers: {
      1: 'При выходе: +1 к своей силе за каждого другого союзника здесь.',
      2: 'При выходе: призывает Мини-дрона (сила 2) в соседний район.',
      3: 'При выходе: призывает Маузера (сила 3) в соседний район и даёт +1 энергии на след. раунд.',
      4: 'При выходе: Маузер (3) в соседний район, +1 энергии на след. раунд и −1 всем врагам здесь!',
    },
  },
  'Пурпурные драконы': {
    id: 'Пурпурные драконы',
    label: 'Пурпурные драконы',
    short: 'ДРАКОН',
    color: '#a855f7',
    bg: 'rgba(168, 85, 247, 0.22)',
    abilityName: 'УЛИЧНЫЙ НАЛЁТ',
    synergyName: 'Уличная банда',
    synergyDesc: '2+ Дракона в одном районе дают +1 к силе каждому Дракону здесь.',
    tiers: {
      1: 'При выходе: крадёт 1 силы у врага здесь (если врагов нет — +1 себе).',
      2: 'При выходе: крадёт 2 силы у случайного врага здесь.',
      3: 'При выходе: крадёт 2 силы у врага здесь и добирает +1 карту из колоды.',
      4: 'При выходе: крадёт 3 силы у врага здесь, добирает +1 карту и даёт ей +2 силы!',
    },
  },
  Бонус: {
    id: 'Бонус',
    label: 'Тактический приём',
    short: 'ПРИЁМ',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.2)',
    abilityName: 'АРСЕНАЛ НИНДЗЯ',
    synergyName: 'Арсенал ниндзя',
    synergyDesc: 'Мгновенный приём: не занимает слот в районе и исчезает после применения.',
    tiers: {
      1: 'Приём: +2 силы союзнику здесь (или −2 врагу, если союзников нет).',
      2: 'Приём: +2 силы ВСЕМ вашим бойцам в этом районе.',
      3: 'Приём: +2 ВСЕМ союзникам здесь и −1 ВСЕМ врагам здесь.',
      4: 'Приём: +3 ВСЕМ союзникам здесь, −2 ВСЕМ врагам здесь и +1 энергии на след. раунд!',
    },
  },
};

export function getFactionAbilityInfo(faction: Faction, rarity: Rarity): {
  abilityName: string;
  tier: RarityTier;
  tierLabel: string;
  desc: string;
  color: string;
} {
  const meta = FACTION_META[faction] ?? FACTION_META['Герой'];
  const tier = getRarityTier(rarity);
  return {
    abilityName: meta.abilityName,
    tier,
    tierLabel: TIER_ROMAN[tier],
    desc: meta.tiers[tier],
    color: meta.color,
  };
}

export const COMBAT_FACTIONS: FactionMeta[] = [
  FACTION_META['Герой'],
  FACTION_META['Злодей'],
  FACTION_META['Существо'],
  FACTION_META['Робот'],
  FACTION_META['Пурпурные драконы'],
  FACTION_META['Бонус'],
];
