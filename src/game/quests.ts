export type QuestDifficulty = 'easy' | 'medium' | 'hard';

export type QuestMetric =
  | 'matches_played'
  | 'wins'
  | 'locations_won'
  | 'sweep_win'
  | 'total_power'
  | 'kawabanga_used'
  | 'play_hero'
  | 'play_villain'
  | 'play_creature'
  | 'play_robot'
  | 'play_dragon'
  | 'play_skill'
  | 'play_rare_plus'
  | 'packs_opened'
  | 'cards_upgraded'
  | 'pvp_matches';

export interface QuestDef {
  id: string;
  title: string;
  desc: string;
  difficulty: QuestDifficulty;
  metric: QuestMetric;
  target: number;
  reward: number;
}

export interface DailyQuestsState {
  dateKey: string; // YYYY-MM-DD
  questIds: string[]; // 5 quests for today (2 easy, 2 medium, 1 hard)
  progress: Record<string, number>;
  claimed: Record<string, boolean>;
}

export const DIFFICULTY_META: Record<
  QuestDifficulty,
  { label: string; color: string; bg: string }
> = {
  easy: { label: 'ЛЁГКОЕ', color: '#4ade80', bg: 'rgba(34, 197, 94, 0.22)' },
  medium: { label: 'СРЕДНЕЕ', color: '#38bdf8', bg: 'rgba(14, 165, 233, 0.22)' },
  hard: { label: 'СЛОЖНОЕ', color: '#facc15', bg: 'rgba(250, 204, 21, 0.24)' },
};

/** 51 unique TMNT 2003 Daily Quests across 3 Difficulty Tiers */
export const ALL_QUESTS: QuestDef[] = [
  // ==================== EASY (18 quests · 60–90 coins) ====================
  { id: 'q_e1', title: 'Разминка в канализации', desc: 'Сыграй 1 бой (против ИИ или друга)', difficulty: 'easy', metric: 'matches_played', target: 1, reward: 60 },
  { id: 'q_e2', title: 'Двойной патруль', desc: 'Сыграй 2 боя', difficulty: 'easy', metric: 'matches_played', target: 2, reward: 80 },
  { id: 'q_e3', title: 'Первая победа дня', desc: 'Победи в 1 бою', difficulty: 'easy', metric: 'wins', target: 1, reward: 85 },
  { id: 'q_e4', title: 'Захват переулка', desc: 'Выиграй 2 локации в боях', difficulty: 'easy', metric: 'locations_won', target: 2, reward: 65 },
  { id: 'q_e5', title: 'Контроль квартала', desc: 'Выиграй 3 локации в боях', difficulty: 'easy', metric: 'locations_won', target: 3, reward: 80 },
  { id: 'q_e6', title: 'Боевой клич', desc: 'Нажми «КАВАБАНГА! +1» 1 раз', difficulty: 'easy', metric: 'kawabanga_used', target: 1, reward: 65 },
  { id: 'q_e7', title: 'Напор Четвёрки', desc: 'Набери 25 общей силы за бои', difficulty: 'easy', metric: 'total_power', target: 25, reward: 70 },
  { id: 'q_e8', title: 'Удар с крыши', desc: 'Набери 40 общей силы за бои', difficulty: 'easy', metric: 'total_power', target: 40, reward: 85 },
  { id: 'q_e9', title: 'Выход Героев', desc: 'Сыграй 3 карты фракции «Герой»', difficulty: 'easy', metric: 'play_hero', target: 3, reward: 70 },
  { id: 'q_e10', title: 'Тени Клана Фут', desc: 'Сыграй 3 карты фракции «Злодей»', difficulty: 'easy', metric: 'play_villain', target: 3, reward: 70 },
  { id: 'q_e11', title: 'Зов мутантов', desc: 'Сыграй 2 карты фракции «Существо»', difficulty: 'easy', metric: 'play_creature', target: 2, reward: 70 },
  { id: 'q_e12', title: 'Запуск Маузеров', desc: 'Сыграй 2 карты фракции «Робот»', difficulty: 'easy', metric: 'play_robot', target: 2, reward: 70 },
  { id: 'q_e13', title: 'Уличный налёт', desc: 'Сыграй 2 карты «Пурпурных драконов»', difficulty: 'easy', metric: 'play_dragon', target: 2, reward: 75 },
  { id: 'q_e14', title: 'Приём ниндзя', desc: 'Примени 2 Тактических приёма (Бонус)', difficulty: 'easy', metric: 'play_skill', target: 2, reward: 75 },
  { id: 'q_e15', title: 'Редкий козырь', desc: 'Сыграй 2 редкие карты (Р / СР / УР)', difficulty: 'easy', metric: 'play_rare_plus', target: 2, reward: 75 },
  { id: 'q_e16', title: 'Свежий бустер', desc: 'Открой 1 набор в магазине', difficulty: 'easy', metric: 'packs_opened', target: 1, reward: 80 },
  { id: 'q_e17', title: 'Тренировка в Додзё', desc: 'Прокачай уровень 1 карты в коллекции', difficulty: 'easy', metric: 'cards_upgraded', target: 1, reward: 90 },
  { id: 'q_e18', title: 'Спарринг с другом', desc: 'Сыграй 1 онлайн-бой с другом', difficulty: 'easy', metric: 'pvp_matches', target: 1, reward: 90 },

  // ==================== MEDIUM (18 quests · 120–165 coins) ====================
  { id: 'q_m1', title: 'Ночная смена', desc: 'Сыграй 3 боя', difficulty: 'medium', metric: 'matches_played', target: 3, reward: 120 },
  { id: 'q_m2', title: 'Двойной триумф', desc: 'Победи в 2 боях', difficulty: 'medium', metric: 'wins', target: 2, reward: 140 },
  { id: 'q_m3', title: 'Серия побед', desc: 'Победи в 3 боях', difficulty: 'medium', metric: 'wins', target: 3, reward: 165 },
  { id: 'q_m4', title: 'Хозяин районов', desc: 'Выиграй 6 локаций за бои', difficulty: 'medium', metric: 'locations_won', target: 6, reward: 135 },
  { id: 'q_m5', title: 'Зачистка Нью-Йорка', desc: 'Выиграй 8 локаций за бои', difficulty: 'medium', metric: 'locations_won', target: 8, reward: 160 },
  { id: 'q_m6', title: 'Чистая победа', desc: 'Выиграй все 3 локации в одном бою', difficulty: 'medium', metric: 'sweep_win', target: 1, reward: 160 },
  { id: 'q_m7', title: 'Заряд мутагена', desc: 'Нажми «КАВАБАНГА! +1» 3 раза', difficulty: 'medium', metric: 'kawabanga_used', target: 3, reward: 125 },
  { id: 'q_m8', title: 'Сокрушительная мощь', desc: 'Набери 75 общей силы за бои', difficulty: 'medium', metric: 'total_power', target: 75, reward: 130 },
  { id: 'q_m9', title: 'Энергия Нексуса', desc: 'Набери 110 общей силы за бои', difficulty: 'medium', metric: 'total_power', target: 110, reward: 155 },
  { id: 'q_m10', title: 'Братство Черепах', desc: 'Сыграй 6 карт фракции «Герой»', difficulty: 'medium', metric: 'play_hero', target: 6, reward: 130 },
  { id: 'q_m11', title: 'Наступление Шреддера', desc: 'Сыграй 6 карт фракции «Злодей»', difficulty: 'medium', metric: 'play_villain', target: 6, reward: 130 },
  { id: 'q_m12', title: 'Стая мутантов', desc: 'Сыграй 5 карт фракции «Существо»', difficulty: 'medium', metric: 'play_creature', target: 5, reward: 135 },
  { id: 'q_m13', title: 'Кибер-армия Стокмана', desc: 'Сыграй 5 карт фракции «Робот»', difficulty: 'medium', metric: 'play_robot', target: 5, reward: 135 },
  { id: 'q_m14', title: 'Банда Хана', desc: 'Сыграй 5 карт «Пурпурных драконов»', difficulty: 'medium', metric: 'play_dragon', target: 5, reward: 140 },
  { id: 'q_m15', title: 'Арсенал Сплинтера', desc: 'Примени 4 Тактических приёма (Бонус)', difficulty: 'medium', metric: 'play_skill', target: 4, reward: 140 },
  { id: 'q_m16', title: 'Элитный отряд', desc: 'Сыграй 5 редких карт (Р / СР / УР)', difficulty: 'medium', metric: 'play_rare_plus', target: 5, reward: 145 },
  { id: 'q_m17', title: 'Коллекционер наборов', desc: 'Открой 2 набора в магазине', difficulty: 'medium', metric: 'packs_opened', target: 2, reward: 150 },
  { id: 'q_m18', title: 'Мастерская Донателло', desc: 'Прокачай 2 карты в коллекции', difficulty: 'medium', metric: 'cards_upgraded', target: 2, reward: 160 },

  // ==================== HARD (15 quests · 220–300 coins) ====================
  { id: 'q_h1', title: 'Марафон ниндзя', desc: 'Сыграй 6 боёв за день', difficulty: 'hard', metric: 'matches_played', target: 6, reward: 230 },
  { id: 'q_h2', title: 'Чемпион Боевого Нексуса', desc: 'Победи в 5 боях', difficulty: 'hard', metric: 'wins', target: 5, reward: 270 },
  { id: 'q_h3', title: 'Полное господство', desc: 'Выиграй 12 локаций за бои', difficulty: 'hard', metric: 'locations_won', target: 12, reward: 250 },
  { id: 'q_h4', title: 'Двойной разгром', desc: 'Выиграй все 3 локации в 2 разных боях', difficulty: 'hard', metric: 'sweep_win', target: 2, reward: 290 },
  { id: 'q_h5', title: 'Абсолютная Кавабанга', desc: 'Нажми «КАВАБАНГА! +1» 5 раз', difficulty: 'hard', metric: 'kawabanga_used', target: 5, reward: 220 },
  { id: 'q_h6', title: 'Титаническая сила', desc: 'Набери 180 общей силы за бои', difficulty: 'hard', metric: 'total_power', target: 180, reward: 260 },
  { id: 'q_h7', title: 'Сила Четверых!', desc: 'Набери 240 общей силы за бои', difficulty: 'hard', metric: 'total_power', target: 240, reward: 300 },
  { id: 'q_h8', title: 'Защитник Нью-Йорка', desc: 'Сыграй 12 карт фракции «Герой»', difficulty: 'hard', metric: 'play_hero', target: 12, reward: 240 },
  { id: 'q_h9', title: 'Повелитель Клана Фут', desc: 'Сыграй 12 карт фракции «Злодей»', difficulty: 'hard', metric: 'play_villain', target: 12, reward: 240 },
  { id: 'q_h10', title: 'Повелитель мутантов', desc: 'Сыграй 9 карт фракции «Существо»', difficulty: 'hard', metric: 'play_creature', target: 9, reward: 245 },
  { id: 'q_h11', title: 'Кибер-перегрузка', desc: 'Сыграй 9 карт фракции «Робот»', difficulty: 'hard', metric: 'play_robot', target: 9, reward: 245 },
  { id: 'q_h12', title: 'Король улиц', desc: 'Сыграй 9 карт «Пурпурных драконов»', difficulty: 'hard', metric: 'play_dragon', target: 9, reward: 250 },
  { id: 'q_h13', title: 'Грандмастер приёмов', desc: 'Примени 7 Тактических приёмов (Бонус)', difficulty: 'hard', metric: 'play_skill', target: 7, reward: 250 },
  { id: 'q_h14', title: 'Легендарный арсенал', desc: 'Сыграй 10 редких карт (Р / СР / УР)', difficulty: 'hard', metric: 'play_rare_plus', target: 10, reward: 260 },
  { id: 'q_h15', title: 'Дуэль с другом', desc: 'Сыграй 2 онлайн-боя с другом', difficulty: 'hard', metric: 'pvp_matches', target: 2, reward: 280 },
];

export const QUEST_MAP: Map<string, QuestDef> = new Map(ALL_QUESTS.map((q) => [q.id, q]));

const QUESTS_STORAGE_KEY = 'tmnt_f4_daily_quests_v1';

export function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Deterministic PRNG seeded by YYYY-MM-DD so every day picks a fresh 5-quest set */
function seededShuffle<T>(arr: T[], seedStr: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    const j = Math.abs(h) % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createDailyQuestsForDate(dateKey: string): DailyQuestsState {
  const easy = seededShuffle(
    ALL_QUESTS.filter((q) => q.difficulty === 'easy'),
    `${dateKey}-easy`
  ).slice(0, 2);
  const medium = seededShuffle(
    ALL_QUESTS.filter((q) => q.difficulty === 'medium'),
    `${dateKey}-med`
  ).slice(0, 2);
  const hard = seededShuffle(
    ALL_QUESTS.filter((q) => q.difficulty === 'hard'),
    `${dateKey}-hard`
  ).slice(0, 1);

  const chosen = [...easy, ...medium, ...hard];
  const progress: Record<string, number> = {};
  const claimed: Record<string, boolean> = {};
  for (const q of chosen) {
    progress[q.id] = 0;
    claimed[q.id] = false;
  }
  return {
    dateKey,
    questIds: chosen.map((q) => q.id),
    progress,
    claimed,
  };
}

export function loadDailyQuests(): DailyQuestsState {
  const today = getTodayKey();
  try {
    const raw = localStorage.getItem(QUESTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DailyQuestsState;
      if (parsed && parsed.dateKey === today && Array.isArray(parsed.questIds) && parsed.questIds.length === 5) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  const fresh = createDailyQuestsForDate(today);
  saveDailyQuests(fresh);
  return fresh;
}

export function saveDailyQuests(state: DailyQuestsState): void {
  try {
    localStorage.setItem(QUESTS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function incrementQuestMetrics(
  state: DailyQuestsState,
  deltas: Partial<Record<QuestMetric, number>>
): DailyQuestsState {
  const today = getTodayKey();
  const base = state.dateKey === today ? state : createDailyQuestsForDate(today);
  let changed = base !== state;
  const nextProgress = { ...base.progress };

  for (const id of base.questIds) {
    const q = QUEST_MAP.get(id);
    if (!q) continue;
    const add = deltas[q.metric];
    if (!add || add <= 0) continue;
    const cur = nextProgress[id] ?? 0;
    const updated = Math.min(q.target, cur + add);
    if (updated !== cur) {
      nextProgress[id] = updated;
      changed = true;
    }
  }

  return changed ? { ...base, progress: nextProgress } : base;
}

export function countClaimableQuests(state: DailyQuestsState): number {
  let count = 0;
  for (const id of state.questIds) {
    const q = QUEST_MAP.get(id);
    if (!q) continue;
    if (!state.claimed[id] && (state.progress[id] ?? 0) >= q.target) {
      count += 1;
    }
  }
  return count;
}
