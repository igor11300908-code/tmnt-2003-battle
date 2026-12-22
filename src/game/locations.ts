import { LocationDef, StatKey } from './types';

export const STAT_META: Record<
  StatKey,
  { label: string; short: string; emoji: string; color: string }
> = {
  str: { label: 'Сила', short: 'СИЛ', emoji: '', color: '#ef4444' },
  agi: { label: 'Ловкость', short: 'ЛОВ', emoji: '', color: '#06b6d4' },
  ski: { label: 'Мастерство', short: 'МАС', emoji: '', color: '#3b82f6' },
  wit: { label: 'Смекалка', short: 'СМЕ', emoji: '', color: '#a855f7' },
};

export const LOCATIONS: LocationDef[] = [
  {
    id: 'sewer_lair',
    name: 'Логово в канализации',
    description: 'Свой дом: все «Герои» в этом районе получают +2 к очкам.',
    accent: '#16a34a',
    emoji: '🕳️',
    stat: 'ski',
  },
  {
    id: 'foot_hq',
    name: 'Башня Клана Фут',
    description: 'Тёмная цитадель: все «Злодеи» в этом районе получают +2 к очкам.',
    accent: '#dc2626',
    emoji: '🏯',
    stat: 'str',
  },
  {
    id: 'battle_nexus',
    name: 'Арена Боевого Нексуса',
    description: 'Турнир чемпионов: бойцы стоимостью 4–5 получают +3 к очкам.',
    accent: '#eab308',
    emoji: '🏟️',
    stat: 'str',
  },
  {
    id: 'tcri_lab',
    name: 'Лаборатория Утромов (TCRI)',
    description: 'Телепорт Утромов: при открытии оба игрока берут по 1 карте.',
    accent: '#06b6d4',
    emoji: '🧬',
    stat: 'wit',
  },
  {
    id: 'ny_rooftops',
    name: 'Крыши Нью-Йорка',
    description: 'Полный отряд (4 карты здесь) приносит +4 к очкам района.',
    accent: '#3b82f6',
    emoji: '🌃',
    stat: 'agi',
  },
  {
    id: 'pizzeria',
    name: 'Пиццерия Антонио',
    description: 'Горячая пицца: все бойцы в этом районе получают +1 к очкам.',
    accent: '#f59e0b',
    emoji: '🍕',
    stat: 'agi',
  },
  {
    id: 'stockman_lab',
    name: 'Лаборатория Стокмана',
    description: 'Кибер-апгрейд: все «Роботы» и «Бонусы» здесь получают +2 к очкам.',
    accent: '#8b5cf6',
    emoji: '⚙️',
    stat: 'wit',
  },
  {
    id: 'purple_alley',
    name: 'Переулок Пурпурных Драконов',
    description: 'Засада банды: все бойцы в этом районе теряют -1 к очкам.',
    accent: '#7e22ce',
    emoji: '🐉',
    stat: 'agi',
  },
  {
    id: 'ancient_dojo',
    name: 'Древнее Додзё Сплинтера',
    description: 'Путь одиночки: если у вас здесь ровно 1 карта, она получает +4 к очкам.',
    accent: '#d97706',
    emoji: '⛩️',
    stat: 'ski',
  },
  {
    id: 'cyberspace',
    name: 'Киберпространство',
    description: 'Всплеск сети: при открытии оба игрока получают +1 энергии на этот ход.',
    accent: '#ec4899',
    emoji: '💾',
    stat: 'wit',
  },
];
