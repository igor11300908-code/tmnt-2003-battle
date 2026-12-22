import React, { useMemo, useState } from 'react';
import { ALL_CARDS } from '../game/catalog';
import {
  canUpgradeCard,
  getUpgradeCost,
  MAX_CARD_LEVEL,
  PlayerProfile,
  RARITY_META,
} from '../game/progression';
import { CardDef, Faction, Rarity, SetId } from '../game/types';
import { CardView, HoverPayload } from './CardView';
import { ArrowUpCircle, Coins, Lock, Search, ShoppingBag, Sparkles, Swords } from 'lucide-react';

interface DeckBuilderProps {
  profile: PlayerProfile;
  onUpgradeCard: (cardId: string) => void;
  onStartBattle: () => void;
  onOpenShop: () => void;
  onInspectCard: (card: CardDef) => void;
  onHoverCard: (payload: HoverPayload | null) => void;
}

const FACTIONS: Array<Faction | 'ALL'> = [
  'ALL',
  'Герой',
  'Злодей',
  'Существо',
  'Робот',
  'Пурпурные драконы',
  'Бонус',
];

const RARITIES: Array<Rarity | 'ALL'> = ['ALL', 'УР', 'СР', 'Р', 'СП', 'О'];

export const DeckBuilder: React.FC<DeckBuilderProps> = ({
  profile,
  onUpgradeCard,
  onStartBattle,
  onOpenShop,
  onInspectCard,
  onHoverCard,
}) => {
  const [search, setSearch] = useState('');
  const [setFilter, setSetFilter] = useState<SetId | 'ALL'>('ALL');
  const [factionFilter, setFactionFilter] = useState<Faction | 'ALL'>('ALL');
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'ALL'>('ALL');
  const [costFilter, setCostFilter] = useState<number | 'ALL'>('ALL');
  const [onlyOwned, setOnlyOwned] = useState(true);
  const [onlySignature, setOnlySignature] = useState(false);
  const [pageSize, setPageSize] = useState(60);

  const ownedCount = Object.keys(profile.owned).length;

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = ALL_CARDS.filter((c) => {
      if (onlyOwned && !profile.owned[c.id]) return false;
      if (onlySignature && !c.signature) return false;
      if (setFilter !== 'ALL' && c.setId !== setFilter) return false;
      if (factionFilter !== 'ALL' && c.faction !== factionFilter) return false;
      if (rarityFilter !== 'ALL' && c.rarity !== rarityFilter) return false;
      if (costFilter !== 'ALL' && c.cost !== costFilter) return false;
      if (q) {
        const matchName = c.name.toLowerCase().includes(q);
        const matchNum = c.num.toLowerCase().includes(q.replace('#', '').replace('№', ''));
        const matchAb = c.abilityText.toLowerCase().includes(q);
        if (!matchName && !matchNum && !matchAb) return false;
      }
      return true;
    });
    return list.sort((a, b) => {
      const ao = profile.owned[a.id] ? 1 : 0;
      const bo = profile.owned[b.id] ? 1 : 0;
      if (ao !== bo) return bo - ao;
      return a.cost - b.cost;
    });
  }, [
    search,
    setFilter,
    factionFilter,
    rarityFilter,
    costFilter,
    onlyOwned,
    onlySignature,
    profile.owned,
  ]);

  return (
    <div className="collection-full-root">
      <header className="collection-banner">
        <div>
          <span className="menu-era-pill">КАТАЛОГ И ПРОКАЧКА</span>
          <h2>МОЯ КОЛЛЕКЦИЯ ({ownedCount} / {ALL_CARDS.length})</h2>
          <p className="shop-sub">
            Все открытые тобой карты участвуют в драфте перед каждым боем. Прокачивай бойцов за
            осколки и монеты, чтобы усиливать их в сражениях!
          </p>
        </div>
        <div className="collection-banner-actions">
          <div className="wallet-pill coins">
            <Coins size={15} /> <strong>{profile.coins}</strong>
          </div>
          <button className="secondary-btn" onClick={onOpenShop}>
            <ShoppingBag size={15} /> Открыть наборы
          </button>
          <button className="primary-btn" onClick={onStartBattle}>
            <Swords size={16} /> В бой (Драфт)
          </button>
        </div>
      </header>

      <section className="catalog-panel">
        <div className="catalog-toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Поиск среди всех 677 карточек TMNT 2003 (имя, №261, эффект)..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageSize(60);
              }}
            />
          </div>

          <button
            className={`sig-toggle ${onlyOwned ? 'active' : ''}`}
            onClick={() => setOnlyOwned((v) => !v)}
          >
            <Lock size={14} /> {onlyOwned ? `Мои карты (${ownedCount})` : 'Все 677'}
          </button>

          <button
            className={`sig-toggle ${onlySignature ? 'active' : ''}`}
            onClick={() => setOnlySignature((v) => !v)}
          >
            <Sparkles size={14} /> Фирменные
          </button>
        </div>

        <div className="filter-rows">
          <div className="filter-group">
            {[
              { id: 'ALL', label: 'Все серии' },
              { id: 'set1', label: '1. Путь ниндзя' },
              { id: 'set2', label: '2. Воины тени' },
              { id: 'set3', label: '3. Братья по оружию' },
            ].map((s) => (
              <button
                key={s.id}
                className={`chip ${setFilter === s.id ? 'active' : ''}`}
                onClick={() => setSetFilter(s.id as SetId | 'ALL')}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="filter-group">
            {RARITIES.map((r) => (
              <button
                key={r}
                className={`chip ${rarityFilter === r ? 'active' : ''}`}
                onClick={() => setRarityFilter(r)}
              >
                {r === 'ALL' ? 'Все редк.' : RARITY_META[r].full}
              </button>
            ))}
            <span className="filter-sep">|</span>
            {(['ALL', 1, 2, 3, 4, 5] as const).map((cost) => (
              <button
                key={String(cost)}
                className={`chip ${costFilter === cost ? 'active' : ''}`}
                onClick={() => setCostFilter(cost)}
              >
                {cost === 'ALL' ? 'Любая эн.' : `${cost} эн.`}
              </button>
            ))}
          </div>

          <div className="filter-group">
            {FACTIONS.map((f) => (
              <button
                key={f}
                className={`chip ${factionFilter === f ? 'active' : ''}`}
                onClick={() => setFactionFilter(f)}
              >
                {f === 'ALL' ? 'Все фракции' : f === 'Бонус' ? 'Приёмы' : f}
              </button>
            ))}
          </div>
        </div>

        <div className="catalog-count">
          Показано карточек: <strong>{filteredCards.length}</strong> (клик по карте — подробнее)
        </div>

        <div className="catalog-grid">
          {filteredCards.slice(0, pageSize).map((c) => {
            const ownedEntry = profile.owned[c.id];
            const isOwned = Boolean(ownedEntry);
            const rMeta = RARITY_META[c.rarity];
            const upCost = ownedEntry ? getUpgradeCost(ownedEntry.level) : null;
            const upgradable = isOwned && canUpgradeCard(profile, c.id);

            return (
              <div key={c.id} className="catalog-card-cell">
                <CardView
                  card={c}
                  level={ownedEntry?.level ?? 1}
                  locked={!isOwned}
                  size="md"
                  onClick={() => onInspectCard(c)}
                  onInspect={onInspectCard}
                  onHover={onHoverCard}
                />
                <div className="ccc-meta">
                  <span className="ccc-rarity" style={{ color: rMeta.color }}>
                    {rMeta.full}
                  </span>
                  {isOwned && ownedEntry ? (
                    ownedEntry.level >= MAX_CARD_LEVEL ? (
                      <span className="ccc-max">MAX Ур.5</span>
                    ) : (
                      <button
                        className={`upgrade-mini-btn ${upgradable ? 'ready' : ''}`}
                        disabled={!upgradable}
                        onClick={() => onUpgradeCard(c.id)}
                        title={`Прокачать до Ур.${ownedEntry.level + 1} (+1 к очкам в бою). Нужно: ${upCost?.shards} оск. и ${upCost?.coins} монет`}
                      >
                        <ArrowUpCircle size={12} />
                        {ownedEntry.shards}/{upCost?.shards} оск. · {upCost?.coins} м.
                      </button>
                    )
                  ) : (
                    <span className="ccc-locked-tag">В наборах</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {filteredCards.length > pageSize && (
          <div className="load-more-wrap">
            <button
              className="secondary-btn"
              onClick={() => setPageSize((s) => s + 80)}
            >
              Показать ещё ({filteredCards.length - pageSize} осталось)
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
