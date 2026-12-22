import React, { useEffect, useMemo, useState } from 'react';
import { ALL_CARDS, getCardDef } from '../game/catalog';
import { LOCATIONS } from '../game/locations';
import { PlayerProfile, RARITY_META } from '../game/progression';
import { CardDef } from '../game/types';
import { CardView, HoverPayload } from './CardView';
import { sfx } from '../game/sound';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

interface AlbumScreenProps {
  profile: PlayerProfile;
  onInspectCard: (card: CardDef) => void;
  onHoverCard: (payload: HoverPayload | null) => void;
}

const ALBUM_CUSTOM_KEY = 'tmnt_f4_custom_album_v1';
const ALBUM_PASTED_KEY = 'tmnt_f4_journal_pasted_v1';
const TOTAL_CUSTOM_SPREADS = 20;
const CARDS_PER_PAGE = 9;
const CARDS_PER_SPREAD = 18;

export const AlbumScreen: React.FC<AlbumScreenProps> = ({
  profile,
  onInspectCard,
  onHoverCard,
}) => {
  // Default to the official numbered Journal (1..677) where clicking slot №1 inserts Card №1!
  const [mode, setMode] = useState<'numbered' | 'custom'>('numbered');
  const [spread, setSpread] = useState<number>(-1);
  const [flipDir, setFlipDir] = useState<'next' | 'prev' | null>(null);

  // Set of cardIds that the player has manually inserted into their numbered Journal pockets
  const [pastedIds, setPastedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(ALBUM_PASTED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Custom free-placement slots
  const [customSlots, setCustomSlots] = useState<Record<number, string>>(() => {
    try {
      const raw = localStorage.getItem(ALBUM_CUSTOM_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {};
  });

  const [pickingSlot, setPickingSlot] = useState<number | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');

  useEffect(() => {
    localStorage.setItem(ALBUM_PASTED_KEY, JSON.stringify(pastedIds));
  }, [pastedIds]);

  useEffect(() => {
    localStorage.setItem(ALBUM_CUSTOM_KEY, JSON.stringify(customSlots));
  }, [customSlots]);

  const pastedSet = useMemo(() => new Set(pastedIds), [pastedIds]);

  // Cards the player owns that haven't been pasted into their numbered Journal slot yet!
  const readyToPasteIndices = useMemo(() => {
    const res: number[] = [];
    ALL_CARDS.forEach((c, idx) => {
      if (profile.owned[c.id] && !pastedSet.has(c.id)) {
        res.push(idx);
      }
    });
    return res;
  }, [profile.owned, pastedSet]);

  const maxSpread =
    mode === 'custom'
      ? TOTAL_CUSTOM_SPREADS - 1
      : Math.ceil(ALL_CARDS.length / CARDS_PER_SPREAD) - 1;

  const turnPage = (dir: 'next' | 'prev') => {
    onHoverCard(null);
    if (dir === 'next' && spread < maxSpread) {
      sfx.pageTurn();
      setFlipDir('next');
      setSpread((s) => s + 1);
      setTimeout(() => setFlipDir(null), 460);
    } else if (dir === 'prev' && spread > -1) {
      sfx.pageTurn();
      setFlipDir('prev');
      setSpread((s) => s - 1);
      setTimeout(() => setFlipDir(null), 460);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (pickingSlot !== null) return;
      if (e.key === 'ArrowRight') turnPage('next');
      if (e.key === 'ArrowLeft') turnPage('prev');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handlePasteNumberedCard = (cardId: string) => {
    if (!profile.owned[cardId] || pastedSet.has(cardId)) return;
    sfx.cardPlace();
    setPastedIds((prev) => [...prev, cardId]);
  };

  const handleUnpasteNumberedCard = (cardId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPastedIds((prev) => prev.filter((id) => id !== cardId));
  };

  const handleJumpToNextReady = () => {
    if (readyToPasteIndices.length === 0) return;
    const nextIdx =
      readyToPasteIndices.find((idx) => Math.floor(idx / CARDS_PER_SPREAD) > spread) ??
      readyToPasteIndices[0];
    setMode('numbered');
    setFlipDir('next');
    setSpread(Math.floor(nextIdx / CARDS_PER_SPREAD));
    setTimeout(() => setFlipDir(null), 460);
  };

  const handlePasteAllReady = () => {
    const allOwnedIds = Object.keys(profile.owned);
    setPastedIds(allOwnedIds);
    if (spread === -1) setSpread(0);
  };

  const placedCardIds = useMemo(
    () => new Set(Object.values(customSlots)),
    [customSlots]
  );

  const availableToPlace = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return Object.keys(profile.owned)
      .filter((id) => !placedCardIds.has(id))
      .map((id) => getCardDef(id))
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.num.toLowerCase().includes(q.replace('№', ''))
        );
      });
  }, [profile.owned, placedCardIds, pickerSearch]);

  const handlePlaceCard = (slotIdx: number, cardId: string) => {
    setCustomSlots((prev) => ({ ...prev, [slotIdx]: cardId }));
    setPickingSlot(null);
    setPickerSearch('');
  };

  const handleRemoveSlot = (slotIdx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setCustomSlots((prev) => {
      const next = { ...prev };
      delete next[slotIdx];
      return next;
    });
  };

  const handleAutoFillCustom = () => {
    const ownedList = Object.keys(profile.owned).map((id) => getCardDef(id));
    const order: Record<string, number> = { УР: 0, СР: 1, Р: 2, СП: 3, О: 4 };
    ownedList.sort(
      (a, b) => (order[a.rarity] ?? 5) - (order[b.rarity] ?? 5) || a.cost - b.cost
    );
    const next: Record<number, string> = {};
    ownedList.forEach((c, idx) => {
      next[idx] = c.id;
    });
    setCustomSlots(next);
    if (spread === -1) setSpread(0);
  };

  const renderPage = (pageOffset: 0 | 1) => {
    const pageNum = spread * 2 + pageOffset + 1;
    const baseIndex = spread * CARDS_PER_SPREAD + pageOffset * CARDS_PER_PAGE;
    const spreadTheme = LOCATIONS[Math.max(0, spread) % LOCATIONS.length];
    const pageBgStyle: React.CSSProperties = {
      backgroundImage: `linear-gradient(180deg, rgba(6, 11, 22, 0.42) 0%, rgba(5, 9, 18, 0.58) 100%), url('/locations/${spreadTheme.id}.jpg')`,
    };

    return (
      <div
        className={`binder-page hd-page ${pageOffset === 0 ? 'left-page' : 'right-page'}`}
        style={pageBgStyle}
      >
        <div className="binder-page-grid">
          {Array.from({ length: CARDS_PER_PAGE }).map((_, i) => {
            const slotIdx = baseIndex + i;

            if (mode === 'numbered') {
              const card = ALL_CARDS[slotIdx];
              if (!card) {
                return <div key={slotIdx} className="binder-sleeve empty-end" />;
              }
              const ownedEntry = profile.owned[card.id];
              const isOwned = Boolean(ownedEntry);
              const isPasted = isOwned && pastedSet.has(card.id);
              const isReadyToPaste = isOwned && !isPasted;

              return (
                <div
                  key={slotIdx}
                  className={`binder-sleeve ${
                    isPasted
                      ? 'filled'
                      : isReadyToPaste
                      ? 'ready-to-paste'
                      : 'missing'
                  }`}
                  onClick={() => {
                    if (isReadyToPaste) {
                      handlePasteNumberedCard(card.id);
                    }
                  }}
                >
                  <div className="sleeve-plastic-glare" />
                  {isPasted ? (
                    <div className="sleeve-card-placed">
                      <CardView
                        card={card}
                        level={ownedEntry.level}
                        size="sm"
                        onClick={() => onInspectCard(card)}
                        onInspect={onInspectCard}
                        onHover={onHoverCard}
                      />
                      <button
                        className="sleeve-remove-btn"
                        onClick={(e) => handleUnpasteNumberedCard(card.id, e)}
                        title="Вынуть карту из кармашка"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  ) : isReadyToPaste ? (
                    <div
                      className="sleeve-ready-slot"
                      title={`Нажми, чтобы вставить карту №${card.num} (${card.name}) в этот кармашек!`}
                    >
                      <span className="srs-badge">ВСТАВИТЬ</span>
                      <span className="srs-num">№{card.num}</span>
                      <span className="srs-name">{card.name}</span>
                    </div>
                  ) : (
                    <div
                      className="sleeve-missing-slot"
                      onClick={() => onInspectCard(card)}
                      title={`Не открыта: №${card.num} ${card.name} (${RARITY_META[card.rarity].full})`}
                    >
                      <span className="sms-num">№{card.num}</span>
                      <span
                        className="sms-rarity"
                        style={{ color: RARITY_META[card.rarity].color }}
                      >
                        {RARITY_META[card.rarity].short}
                      </span>
                      <span className="sms-name">{card.name}</span>
                    </div>
                  )}
                </div>
              );
            }

            // Custom Free-Placement Album Mode
            const placedId = customSlots[slotIdx];
            const placedCard = placedId ? getCardDef(placedId) : null;
            const ownedEntry = placedId ? profile.owned[placedId] : undefined;

            return (
              <div
                key={slotIdx}
                className={`binder-sleeve ${placedCard ? 'filled' : 'open-custom'}`}
                onClick={() => {
                  if (!placedCard) {
                    setPickingSlot(slotIdx);
                  }
                }}
              >
                <div className="sleeve-plastic-glare" />
                {placedCard ? (
                  <div className="sleeve-card-placed">
                    <CardView
                      card={placedCard}
                      level={ownedEntry?.level ?? 1}
                      size="sm"
                      onClick={() => onInspectCard(placedCard)}
                      onInspect={onInspectCard}
                      onHover={onHoverCard}
                    />
                    <button
                      className="sleeve-remove-btn"
                      onClick={(e) => handleRemoveSlot(slotIdx, e)}
                      title="Вынуть карту из кармашка"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ) : (
                  <div className="sleeve-empty-prompt">
                    <Plus size={18} />
                    <span>Кармашек {slotIdx + 1}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="binder-page-num">
          Стр. {pageNum} · {spreadTheme.name}
        </div>
      </div>
    );
  };

  return (
    <div className="album-root">
      {/* Top Toolbar */}
      <header className="album-toolbar">
        <div className="album-mode-tabs">
          <button
            className={`chip ${mode === 'numbered' ? 'active' : ''}`}
            onClick={() => setMode('numbered')}
          >
            Журнал по номерам ({pastedIds.length}/{ALL_CARDS.length})
          </button>
          <button
            className={`chip ${mode === 'custom' ? 'active' : ''}`}
            onClick={() => {
              setMode('custom');
              setSpread((s) => Math.min(s, TOTAL_CUSTOM_SPREADS - 1));
            }}
          >
            Свободный альбом ({Object.keys(customSlots).length})
          </button>
        </div>

        <div className="album-actions">
          {mode === 'numbered' && readyToPasteIndices.length > 0 && (
            <>
              <button className="primary-btn compact-btn" onClick={handleJumpToNextReady}>
                <Plus size={14} /> Вставить ({readyToPasteIndices.length})
              </button>
              <button className="secondary-btn" onClick={handlePasteAllReady}>
                <Sparkles size={14} /> Вставить все
              </button>
            </>
          )}
          {mode === 'custom' && (
            <button className="secondary-btn" onClick={handleAutoFillCustom}>
              <Sparkles size={14} /> Разложить мои карты
            </button>
          )}
          <div className="album-nav-pills">
            <button
              className="secondary-btn"
              disabled={spread <= -1}
              onClick={() => turnPage('prev')}
            >
              <ChevronLeft size={16} /> Назад
            </button>
            <span className="album-spread-label">
              {spread === -1
                ? 'Обложка'
                : `Стр. ${spread * 2 + 1}–${spread * 2 + 2} / ${(maxSpread + 1) * 2}`}
            </span>
            <button
              className="secondary-btn"
              disabled={spread >= maxSpread}
              onClick={() => turnPage('next')}
            >
              Вперёд <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Main 3D Binder Stage */}
      <main className="album-stage">
        {spread === -1 ? (
          <div className="binder-closed-cover hd-cover" onClick={() => turnPage('next')}>
            <div className="binder-spine-closed">
              <span className="spine-vertical-text">TMNT 2003</span>
            </div>
            <div className="binder-cover-face">
              <img
                src="/packs/album_cover_hd.jpg"
                alt="Оригинальная обложка альбома TMNT 2003"
                className="binder-cover-bg original-cover"
              />
              <div className="binder-cover-footer-bar">
                <span className="bcf-progress">
                  Вставлено: <strong>{pastedIds.length}</strong> / {ALL_CARDS.length}
                  {readyToPasteIndices.length > 0 && (
                    <em className="ready-count-note"> · Ждут: {readyToPasteIndices.length}</em>
                  )}
                </span>
                <button className="primary-btn compact-btn">
                  <BookOpen size={15} /> Открыть
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className={`binder-open-spread ${flipDir ? `flip-${flipDir}` : ''}`}>
            {renderPage(0)}

            <div className="binder-center-spine">
              <div className="binder-ring" />
              <div className="binder-ring" />
              <div className="binder-ring" />
            </div>

            {renderPage(1)}
          </div>
        )}
      </main>

      {/* Card Picker Modal for Custom Mode */}
      {pickingSlot !== null && (
        <div className="modal-backdrop" onClick={() => setPickingSlot(null)}>
          <div className="picker-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setPickingSlot(null)}>
              <X size={18} />
            </button>
            <h3>Положить карту в кармашек №{pickingSlot + 1}</h3>
            <p className="picker-sub">
              Доступно открытых карт (ещё не в альбоме): <strong>{availableToPlace.length}</strong>
            </p>
            <div className="search-box" style={{ marginBottom: 12 }}>
              <Search size={15} />
              <input
                type="text"
                placeholder="Поиск по имени или номеру..."
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                autoFocus
              />
            </div>

            {availableToPlace.length === 0 ? (
              <div className="picker-empty">
                Все твои открытые карты уже разложены в альбоме! Открой новые наборы в Магазине.
              </div>
            ) : (
              <div className="picker-grid">
                {availableToPlace.map((c) => (
                  <div
                    key={c.id}
                    className="picker-item"
                    onClick={() => handlePlaceCard(pickingSlot, c.id)}
                  >
                    <CardView
                      card={c}
                      level={profile.owned[c.id]?.level ?? 1}
                      size="sm"
                      onHover={onHoverCard}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
