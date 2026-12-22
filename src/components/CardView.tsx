import React, { useEffect, useState } from 'react';
import { CardDef } from '../game/types';
import { Lock, Zap } from 'lucide-react';

export interface HoverPayload {
  card: CardDef;
  currentPower?: number;
  currentCost?: number;
  rect: DOMRect;
}

interface CardViewProps {
  card: CardDef;
  currentPower?: number;
  currentCost?: number;
  level?: number;
  locked?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  selected?: boolean;
  playable?: boolean;
  queued?: boolean;
  inDeck?: boolean;
  draggableCard?: boolean;
  onDragStartCard?: () => void;
  onDragEndCard?: () => void;
  onClick?: () => void;
  onInspect?: (card: CardDef) => void;
  onHover?: (payload: HoverPayload | null) => void;
}

const RARITY_STYLES: Record<
  string,
  { border: string; badgeBg: string; label: string; foil: boolean }
> = {
  О: { border: '#64748b', badgeBg: '#334155', label: 'О', foil: false },
  Р: { border: '#38bdf8', badgeBg: '#0284c7', label: 'Р', foil: true },
  СР: { border: '#c084fc', badgeBg: '#7e22ce', label: 'СР', foil: true },
  УР: { border: '#facc15', badgeBg: '#ca8a04', label: 'УР', foil: true },
  СП: { border: '#e2e8f0', badgeBg: '#64748b', label: 'СП', foil: true },
};

export const CardView: React.FC<CardViewProps> = ({
  card,
  currentPower,
  currentCost,
  level = 1,
  locked = false,
  size = 'md',
  selected = false,
  playable = false,
  queued = false,
  inDeck = false,
  draggableCard = false,
  onDragStartCard,
  onDragEndCard,
  onClick,
  onInspect,
  onHover,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; gx: number; gy: number } | null>(
    null
  );

  useEffect(() => {
    setImgFailed(false);
  }, [card.id]);

  const power = currentPower ?? card.power;
  const cost = currentCost ?? card.cost;
  const rarityStyle = RARITY_STYLES[card.rarity] ?? RARITY_STYLES['О'];

  const powerClass =
    power > card.power
      ? 'card-power buffed'
      : power < card.power
      ? 'card-power debuffed'
      : 'card-power';

  const imgSrc = `/cards/${encodeURIComponent(card.num)}.jpg`;

  const maxDeg = size === 'lg' ? 22 : size === 'md' ? 18 : 16;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (locked) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 2 * maxDeg;
    const rx = (0.5 - py) * 2 * maxDeg;
    setTilt({ rx, ry, gx: px * 100, gy: py * 100 });
  };

  const handleMouseLeave = () => {
    setTilt(null);
    if (onHover) onHover(null);
  };

  const liftScale =
    size === 'lg'
      ? 1.03
      : selected
      ? 1.08
      : size === 'xs'
      ? 1.14
      : 1.1;

  const dynamicStyle: React.CSSProperties = {
    ['--accent' as string]: card.accentColor,
    ['--rarity-border' as string]: rarityStyle.border,
    ...(tilt
      ? {
          transform: `perspective(700px) rotateX(${tilt.rx.toFixed(
            1
          )}deg) rotateY(${tilt.ry.toFixed(1)}deg) scale(${liftScale})`,
          zIndex: 30,
        }
      : {}),
  };

  return (
    <div
      className={`tmnt-card size-${size} lvl-${Math.min(5, Math.max(1, level))} rar-${card.rarity} ${
        selected ? 'selected' : ''
      } ${playable ? 'playable' : ''} ${queued ? 'queued' : ''} ${
        inDeck ? 'in-deck' : ''
      } ${rarityStyle.foil ? 'foil' : ''} ${!imgFailed ? 'has-scan' : ''} ${
        locked ? 'is-locked' : ''
      } ${tilt ? 'is-tilting' : ''}`}
      style={dynamicStyle}
      draggable={draggableCard}
      onDragStart={(e) => {
        if (!draggableCard) return;
        e.dataTransfer.setData('text/plain', card.id);
        e.dataTransfer.effectAllowed = 'move';
        setTilt(null);
        if (onHover) onHover(null);
        if (onDragStartCard) onDragStartCard();
      }}
      onDragEnd={() => {
        if (onDragEndCard) onDragEndCard();
      }}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseEnter={(e) => {
        if (onHover) {
          onHover({
            card,
            currentPower: power,
            currentCost: cost,
            rect: e.currentTarget.getBoundingClientRect(),
          });
        }
      }}
      onMouseLeave={handleMouseLeave}
      onContextMenu={(e) => {
        if (onInspect) {
          e.preventDefault();
          onInspect(card);
        }
      }}
    >
      {/* Floating Cost & Power/Skill orbs */}
      <div className="card-cost">{cost}</div>
      {card.isSkill ? (
        <div
          className="card-spec-badge skill-badge"
          title="Приём: срабатывает и исчезает, не занимая место в районе"
        >
          <Zap size={10} /> ПРИЁМ
        </div>
      ) : (
        <div className={powerClass}>{power}</div>
      )}

      {/* Full-bleed uncut card scan */}
      {!imgFailed ? (
        <img
          src={imgSrc}
          alt={card.name}
          className="card-full-scan"
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <>
          <div className="card-art">
            <div className="card-art-fallback">
              <span className="card-emoji">{card.emoji}</span>
            </div>
          </div>
          <div className="card-footer">
            <div className="card-name">{card.name}</div>
            <div className="card-meta">
              <span
                className="card-rarity-badge"
                style={{ background: rarityStyle.badgeBg }}
              >
                {rarityStyle.label}
              </span>
              <span className="card-num">№{card.num}</span>
            </div>
          </div>
        </>
      )}

      {/* Clean card artwork without rainbow refraction or glare overlay */}

      {level > 1 && !locked && (
        <span
          className="card-level-pill"
          title={`Уровень карты: ${level} (+${level - 1} к силе)`}
        >
          Ур.{level}
        </span>
      )}

      {locked && (
        <div className="locked-overlay">
          <Lock size={24} />
        </div>
      )}

      {queued && <div className="queued-tag">{card.isSkill ? 'ПРИЁМ' : 'ХОД'}</div>}
    </div>
  );
};
