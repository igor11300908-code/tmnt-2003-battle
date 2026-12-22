import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CardDef } from '../game/types';
import { generateRandomDeckFromOwned, getCardDef } from '../game/catalog';
import { PlayerProfile, RARITY_META } from '../game/progression';
import { CardView, HoverPayload } from './CardView';
import { sfx } from '../game/sound';
import { Eye, ShoppingBag, Swords } from 'lucide-react';

interface DraftScreenProps {
  profile: PlayerProfile;
  onCompleteDraft: (draftedCardIds: string[]) => void;
  onOpenShop: () => void;
  onCancel: () => void;
  onHoverCard: (payload: HoverPayload | null) => void;
  pvpStatus?: {
    opponentName: string;
    waitingForOpponent: boolean;
    opponentReady: boolean;
  } | null;
}

export const DraftScreen: React.FC<DraftScreenProps> = ({
  profile,
  onCompleteDraft,
  onOpenShop,
  onCancel,
  onHoverCard,
  pvpStatus,
}) => {
  const ownedIds = useMemo(() => Object.keys(profile.owned), [profile.owned]);

  // Immediately deal 10 face-down cards from the player's unlocked collection
  const [dealtIds] = useState<string[]>(() => generateRandomDeckFromOwned(ownedIds));
  const dealtCards = useMemo<CardDef[]>(
    () => dealtIds.map((id) => getCardDef(id)),
    [dealtIds]
  );

  const [revealed, setRevealed] = useState<boolean[]>(() => Array(10).fill(false));
  const [autoFlipping, setAutoFlipping] = useState(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const revealedCount = revealed.filter(Boolean).length;
  const allRevealed = revealedCount === dealtCards.length;

  const flipOne = (index: number) => {
    if (revealed[index]) return;
    const card = dealtCards[index];
    setRevealed((prev) => {
      if (prev[index]) return prev;
      const next = [...prev];
      next[index] = true;
      return next;
    });

    if (card.rarity === 'УР' || card.rarity === 'СП') {
      sfx.rareDrop();
    } else {
      sfx.cardFlip();
    }
  };

  const handleRevealAll = () => {
    if (autoFlipping || allRevealed) return;
    setAutoFlipping(true);
    const unrevealedIndices = revealed
      .map((isOpen, idx) => (isOpen ? -1 : idx))
      .filter((idx) => idx >= 0);

    unrevealedIndices.forEach((cardIdx, step) => {
      const t = window.setTimeout(() => {
        setRevealed((prev) => {
          if (prev[cardIdx]) return prev;
          const next = [...prev];
          next[cardIdx] = true;
          return next;
        });
        const card = dealtCards[cardIdx];
        if (card.rarity === 'УР' || card.rarity === 'СП') {
          sfx.rareDrop();
        } else {
          sfx.cardFlip();
        }
        if (step === unrevealedIndices.length - 1) {
          setAutoFlipping(false);
        }
      }, step * 110);
      timersRef.current.push(t);
    });
  };

  const handleStartBattle = () => {
    if (!allRevealed) return;
    onHoverCard(null);
    sfx.kawabanga();
    onCompleteDraft(dealtIds);
  };

  return (
    <div className="deal-root">
      <div className="deal-box">
        {/* Header */}
        <div className="deal-header">
          <div>
            <span className="menu-era-pill">
              {pvpStatus
                ? `ОНЛАЙН 1 НА 1 · ПРОТИВ ${pvpStatus.opponentName.toUpperCase()}`
                : 'РАЗДАЧА ОТРЯДА · 10 КАРТ'}
            </span>
            <h2>ОТКРОЙ СВОЙ ОТРЯД</h2>
            <p className="deal-sub">
              Открыто <strong>{revealedCount} / 10</strong>
              {pvpStatus?.opponentReady
                ? ' · Друг уже готов и ждёт тебя!'
                : ' · Нажимай на карты, чтобы перевернуть их перед боем'}
            </p>
          </div>
          <div className="deal-header-actions">
            <button className="secondary-btn" onClick={onOpenShop} title="Магазин наборов">
              <ShoppingBag size={14} />
            </button>
            <button className="secondary-btn" onClick={onCancel}>
              Меню
            </button>
          </div>
        </div>

        {/* 10 Face-Down Cards Grid (5x2) */}
        <div className="deal-grid">
          {dealtCards.map((card, idx) => {
            const isOpen = revealed[idx];
            const lvl = profile.owned[card.id]?.level ?? 1;
            const rarityColor = RARITY_META[card.rarity].color;

            return (
              <div
                key={`${card.id}-${idx}`}
                className={`deal-slot ${isOpen ? 'is-open' : 'is-closed'}`}
                onClick={() => flipOne(idx)}
              >
                <div className={`deal-flipper ${isOpen ? 'flipped' : ''}`}>
                  {/* Face-down Official TMNT Card Back */}
                  <div className="deal-face deal-back">
                    <img
                      src="/packs/card_back.jpg"
                      alt="Закрытая карта"
                      className="deal-back-img"
                      draggable={false}
                    />
                    <span className="deal-slot-num">{idx + 1}</span>
                  </div>

                  {/* Face-up Revealed Card */}
                  <div
                    className="deal-face deal-front"
                    style={{
                      boxShadow: isOpen ? `0 0 16px ${rarityColor}66` : undefined,
                    }}
                  >
                    <CardView
                      card={card}
                      level={lvl}
                      size="sm"
                      onHover={isOpen ? onHoverCard : undefined}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Action Bar */}
        <div className="deal-footer">
          <div className="deal-dots">
            {revealed.map((isOpen, i) => (
              <span key={i} className={`dp-dot ${isOpen ? 'filled' : ''}`} />
            ))}
          </div>

          <div className="deal-cta-row">
            {!allRevealed ? (
              <button
                className="deal-reveal-btn"
                onClick={handleRevealAll}
                disabled={autoFlipping}
              >
                <Eye size={16} />
                {autoFlipping ? 'Открываем...' : `Открыть все (${10 - revealedCount})`}
              </button>
            ) : (
              <button
                className="deal-battle-btn"
                onClick={handleStartBattle}
                disabled={Boolean(pvpStatus?.waitingForOpponent)}
              >
                <Swords size={18} />
                {pvpStatus?.waitingForOpponent ? 'ЖДЁМ ДРУГА...' : 'НАЧАТЬ БОЙ!'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
