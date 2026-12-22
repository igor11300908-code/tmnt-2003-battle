import React, { useState } from 'react';
import {
  openShopPack,
  PackOpenResult,
  PlayerProfile,
  RARITY_META,
  SHOP_PACKS,
  ShopPackDef,
} from '../game/progression';
import { CardDef } from '../game/types';
import { CardView, HoverPayload } from './CardView';
import { ParticleBurst } from './ParticleBurst';
import { PackOpener3D } from './PackOpener3D';
import { sfx } from '../game/sound';
import {
  Box,
  Coins,
  FlaskConical,
  Gift,
  Layers,
  Scissors,
  Sparkles,
  Star,
} from 'lucide-react';

interface ShopScreenProps {
  profile: PlayerProfile;
  setProfile: React.Dispatch<React.SetStateAction<PlayerProfile>>;
  onInspectCard: (card: CardDef) => void;
  onHoverCard: (payload: HoverPayload | null) => void;
}

type OpenStage = 'sealed' | 'opening' | 'cards';

export const ShopScreen: React.FC<ShopScreenProps> = ({
  profile,
  setProfile,
  onInspectCard,
  onHoverCard,
}) => {
  const [openingResult, setOpeningResult] = useState<PackOpenResult | null>(null);
  const [stage, setStage] = useState<OpenStage>('sealed');
  const [flippedIndices, setFlippedIndices] = useState<Set<number>>(new Set());
  const [burstTick, setBurstTick] = useState(0);

  const foilPacks = SHOP_PACKS.filter((p) => !p.isTin);
  const megaTin = SHOP_PACKS.find((p) => p.isTin);

  const handleBuyPack = (pack: ShopPackDef) => {
    const res = openShopPack(profile, pack);
    if (!res) return;
    setProfile(res.updatedProfile);
    setOpeningResult(res);
    setStage('sealed');
    setFlippedIndices(new Set());
  };

  const handleTriggerOpen = () => {
    if (stage !== 'sealed') return;
    setStage('opening');
    setBurstTick((t) => t + 1);
    if (openingResult?.pack.isTin) sfx.tinOpen();
    else sfx.packTear();
    setTimeout(() => {
      setStage('cards');
    }, openingResult?.pack.isTin ? 1020 : 920);
  };

  const handleFlipCard = (idx: number) => {
    if (flippedIndices.has(idx)) return;
    const rar = openingResult?.drops[idx]?.card.rarity;
    if (rar === 'УР' || rar === 'СР') {
      sfx.rareDrop();
      setBurstTick((t) => t + 1);
    } else {
      sfx.cardFlip();
    }
    setFlippedIndices((prev) => {
      const next = new Set(prev);
      next.add(idx);
      return next;
    });
  };

  const handleFlipAllSequential = () => {
    if (!openingResult) return;
    let delay = 0;
    openingResult.drops.forEach((_, idx) => {
      if (!flippedIndices.has(idx)) {
        setTimeout(() => {
          setFlippedIndices((prev) => {
            const next = new Set(prev);
            next.add(idx);
            return next;
          });
        }, delay);
        delay += 210;
      }
    });
  };

  const handleClaimSplinterGift = () => {
    setProfile((prev) => ({
      ...prev,
      coins: prev.coins + 150,
      giftCount: prev.giftCount + 1,
    }));
  };

  const ownedCount = Object.keys(profile.owned).length;
  const allFlipped =
    openingResult !== null &&
    stage === 'cards' &&
    flippedIndices.size >= openingResult.drops.length;

  return (
    <div className="shop-root">
      <div className="shop-container">
        <header className="shop-header">
          <div>
            <span className="menu-era-pill">МАГАЗИН КАНАЛИЗАЦИИ</span>
            <h2>БУСТЕРЫ И МЕГА-СУНДУЧОК TMNT 2003</h2>
            <p className="shop-sub">
              Открывай фольгированные бустеры или легендарный металлический сундучок на 10 разных
              карт с 3D-анимацией!
            </p>
          </div>
          <div className="shop-wallet">
            <div className="wallet-pill coins">
              <Coins size={15} /> <strong>{profile.coins}</strong>
            </div>
            <div className="wallet-pill mutagen">
              <FlaskConical size={15} /> <strong>{profile.mutagen}</strong>
            </div>
            <div className="wallet-pill owned">
              <Layers size={15} /> <strong>{ownedCount}</strong>/677
            </div>
          </div>
        </header>

        {/* Featured MEGA TIN BOX Banner */}
        {megaTin && (
          <div className="mega-tin-banner">
            <div
              className="mtb-art-wrap no-bg"
              onClick={() => profile.coins >= megaTin.price && handleBuyPack(megaTin)}
            >
              <img src={megaTin.coverImg} alt={megaTin.name} className="mtb-img transparent-tin" />
            </div>
            <div className="mtb-info">
              <span className="mtb-badge">{megaTin.badge}</span>
              <h3>{megaTin.name}</h3>
              <p className="mtb-desc">{megaTin.subtitle}</p>
              <div className="mtb-guarantees">
                <span className="mtb-g">10 разных карт</span>
                <span className="mtb-g gold">1 Ультраредкая (УР)</span>
                <span className="mtb-g purple">2 Суперредких (СР)</span>
                <span className="mtb-g">+10 мутагена</span>
              </div>
            </div>
            <div className="mtb-cta">
              <button
                className="primary-btn mega-buy-btn"
                disabled={profile.coins < megaTin.price}
                onClick={() => handleBuyPack(megaTin)}
              >
                <Box size={18} />
                {profile.coins >= megaTin.price
                  ? `Открыть за ${megaTin.price}`
                  : `Нужно ${megaTin.price}`}
              </button>
            </div>
          </div>
        )}

        {/* Realistic 3D Foil Booster Packs Shelf */}
        <div className="shop-packs-grid">
          {foilPacks.map((pack) => {
            const canAfford = profile.coins >= pack.price;
            return (
              <div
                key={pack.id}
                className="shop-pack-card"
                style={{ ['--pack-accent' as string]: pack.accent }}
              >
                <div
                  className="foil-pack-wrapper"
                  onClick={() => canAfford && handleBuyPack(pack)}
                >
                  <div className="pack-crimp pack-crimp-top" />
                  <div className="pack-body">
                    <img src={pack.coverImg} alt={pack.name} className="pack-cover-img" />
                    <div className="pack-foil-glare" />
                    <span className="pack-count-stamp">{pack.cardCount} КАРТ</span>
                    <div className="pack-bottom-strip">
                      <span>{pack.badge}</span>
                    </div>
                  </div>
                  <div className="pack-crimp pack-crimp-bottom" />
                </div>

                <h3>{pack.name}</h3>
                <p className="pack-desc">{pack.subtitle}</p>
                <div className="pack-odds">
                  <span>О: {pack.weights.О}%</span>
                  <span style={{ color: '#38bdf8' }}>Р: {pack.weights.Р}%</span>
                  <span style={{ color: '#c084fc' }}>СР: {pack.weights.СР}%</span>
                  <span style={{ color: '#facc15' }}>УР: {pack.weights.УР}%</span>
                </div>
                <button
                  className="primary-btn pack-buy-btn"
                  disabled={!canAfford}
                  onClick={() => handleBuyPack(pack)}
                >
                  <Coins size={16} />
                  {canAfford ? `Купить за ${pack.price}` : `Нужно ${pack.price}`}
                </button>
              </div>
            );
          })}
        </div>

        {/* Splinter Bonus Gift Banner */}
        <div className="splinter-gift-bar">
          <div className="sg-info">
            <div className="sg-avatar">
              <img src="/cards/3.jpg" alt="Сплинтер" />
            </div>
            <div>
              <strong>Подарок Мастера Сплинтера</strong>
              <span>Нужны монеты на новый бустер или Мега-Сундучок? Забирай +150 монет!</span>
            </div>
          </div>
          <button className="secondary-btn gift-btn" onClick={handleClaimSplinterGift}>
            <Gift size={15} /> Забрать +150
          </button>
        </div>
      </div>

      {/* 3D Interactive Pack / Mega Tin Opening Modal */}
      {openingResult && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (allFlipped) setOpeningResult(null);
          }}
        >
          <div
            className={`pack-open-modal ${openingResult.pack.isTin ? 'mega-modal' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <ParticleBurst trigger={burstTick} />
            <div className="pom-head">
              <span className="menu-era-pill">
                {stage === 'sealed'
                  ? openingResult.pack.isTin
                    ? 'Сорви крышку сундучка'
                    : 'Сорви верхнюю ленту'
                  : stage === 'opening'
                  ? openingResult.pack.isTin
                    ? 'Крышка слетает...'
                    : 'Разрываем пакет...'
                  : allFlipped
                  ? 'Все карты открыты!'
                  : `Переворачивай карты по одной (${flippedIndices.size}/${openingResult.drops.length})`}
              </span>
              <h2>{openingResult.pack.name}</h2>
              {stage === 'cards' && (
                <div className="pom-bonus-row">
                  <span className="pom-bonus">
                    <Coins size={13} /> +{openingResult.bonusCoins} монет
                  </span>
                  <span className="pom-bonus">
                    <FlaskConical size={13} /> +{openingResult.bonusMutagen} мутагена
                  </span>
                </div>
              )}
            </div>

            {/* STAGE 1 & 2: Real-Time Three.js 3D WebGL Mega Tin & Foil Booster Pack! */}
            {stage !== 'cards' ? (
              <div className="tear-stage">
                <PackOpener3D
                  mode={openingResult.pack.isTin ? 'tin' : 'foil'}
                  coverImg={openingResult.pack.coverImg}
                  accentColor={openingResult.pack.accent}
                  cardCount={openingResult.pack.cardCount}
                  opening={stage === 'opening'}
                  onClickOpen={handleTriggerOpen}
                />
                <p className="webgl-hint">
                  Покрути мышкой в 3D — затем кликни по{' '}
                  {openingResult.pack.isTin ? 'сундучку' : 'бустеру'} или нажми кнопку!
                </p>
                <button
                  className="primary-btn tear-cta"
                  onClick={handleTriggerOpen}
                  disabled={stage === 'opening'}
                >
                  {openingResult.pack.isTin ? (
                    <>
                      <Box size={16} /> Открыть 3D Мега-Сундучок!
                    </>
                  ) : (
                    <>
                      <Scissors size={16} /> Разорвать 3D-пакет!
                    </>
                  )}
                </button>
              </div>
            ) : (
              /* STAGE 3: 3D Cards dealt face-down with REAL official TMNT 2003 Card Back -> 3D Flip! */
              <>
                <div
                  className={`pom-drops-row ${
                    openingResult.drops.length >= 10 ? 'grid-10' : ''
                  }`}
                >
                  {openingResult.drops.map((drop, idx) => {
                    const isFlipped = flippedIndices.has(idx);
                    const rMeta = RARITY_META[drop.card.rarity];
                    const isHighRarity =
                      drop.card.rarity === 'УР' ||
                      drop.card.rarity === 'СР' ||
                      drop.card.rarity === 'Р';
                    return (
                      <div
                        key={drop.card.id + idx}
                        className="flip-slot-wrap"
                        style={{
                          animationDelay: `${idx * 75}ms`,
                          ['--drop-glow' as string]: rMeta.glow,
                          ['--drop-color' as string]: rMeta.color,
                        }}
                      >
                        <div className="flip-status-slot">
                          {isFlipped ? (
                            <span
                              className={`drop-status-pill ${drop.isNew ? 'is-new' : 'is-shard'}`}
                            >
                              {drop.isNew ? (
                                <>
                                  <Sparkles size={10} /> НОВАЯ
                                </>
                              ) : (
                                <>
                                  <Star size={10} /> +{drop.shardsGained} ОСК.
                                </>
                              )}
                            </span>
                          ) : (
                            <span className="flip-tap-hint">Нажми</span>
                          )}
                        </div>

                        <div
                          className={`flip-card-3d ${isFlipped ? 'flipped' : ''} ${
                            isFlipped && isHighRarity ? 'rarity-shockwave' : ''
                          }`}
                          onClick={() => {
                            if (!isFlipped) {
                              handleFlipCard(idx);
                            } else {
                              onInspectCard(drop.card);
                            }
                          }}
                        >
                          <div className="flip-inner">
                            {/* REAL Official TMNT 2003 Card Back (no copyright text!) */}
                            <div className="flip-face flip-back">
                              <img
                                src="/packs/card_back.jpg"
                                alt="Рубашка TMNT 2003"
                                className="real-card-back-img"
                              />
                              <div className="card-back-sheen" />
                            </div>

                            {/* Real Card Front */}
                            <div className="flip-face flip-front">
                              <CardView
                                card={drop.card}
                                size="sm"
                                onHover={isFlipped ? onHoverCard : undefined}
                              />
                            </div>
                          </div>
                        </div>

                        <span
                          className="drop-rarity-label"
                          style={{ color: isFlipped ? rMeta.color : '#64748b' }}
                        >
                          {isFlipped ? rMeta.full : '???'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="pom-actions">
                  {!allFlipped ? (
                    <button
                      className="primary-btn"
                      onClick={handleFlipAllSequential}
                    >
                      <Sparkles size={16} /> Перевернуть все по очереди
                    </button>
                  ) : (
                    <>
                      <button
                        className="primary-btn"
                        onClick={() => setOpeningResult(null)}
                      >
                        Забрать все карты
                      </button>
                      {profile.coins >= openingResult.pack.price && (
                        <button
                          className="secondary-btn"
                          onClick={() => handleBuyPack(openingResult.pack)}
                        >
                          Открыть ещё ({openingResult.pack.price})
                        </button>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
