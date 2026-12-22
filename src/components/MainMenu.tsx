import React, { useState } from 'react';
import { ALL_CARDS, getCardDef } from '../game/catalog';
import { getRankProgress, PlayerProfile } from '../game/progression';
import { ScrollText, Shield, Swords, Trophy, Users, Zap } from 'lucide-react';

interface MainMenuProps {
  profile: PlayerProfile;
  questsDoneCount: number;
  questsClaimableCount: number;
  onStartBattle: () => void;
  onOpenPvp: () => void;
  onOpenQuests: () => void;
  onOpenShop: () => void;
  onOpenAlbum: () => void;
  onOpenCollection: () => void;
  onOpenGuide: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  profile,
  questsDoneCount,
  questsClaimableCount,
  onStartBattle,
  onOpenPvp,
  onOpenQuests,
  onOpenCollection,
}) => {
  const [parallax, setParallax] = useState({ rx: 0, ry: 0 });
  const ownedIds = Object.keys(profile.owned);
  const ownedCount = ownedIds.length;
  const topOwnedPreview = ownedIds.slice(0, 5).map((id) => getCardDef(id));

  const handleStageMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({ rx: -py * 12, ry: px * 16 });
  };

  const rank = getRankProgress(profile.rankPoints);
  const leagueArt = rank.arenaArt;

  return (
    <div
      className="hub-stage compact-hub"
      onMouseMove={handleStageMove}
      onMouseLeave={() => setParallax({ rx: 0, ry: 0 })}
    >
      {/* Authentic TMNT 2003 Comic Book Cover Masthead */}
      <div className="comic-cover-masthead">
        <div className="comic-issue-box">
          <span className="cib-num">№2003</span>
          <span className="cib-series">NYC EDITION</span>
        </div>
        <div className="hub-logo-block">
          <span className="hub-era-tag">TMNT 2003 · КОМИКС-АРЕНА</span>
          <h1 className="hub-title">БОЕВАЯ ЧЕТВЁРКА</h1>
        </div>
        <div className="comic-barcode-box" aria-hidden="true">
          <div className="barcode-bars" />
          <span>TMNT-03</span>
        </div>
      </div>

      {/* 3D Mouse-Tracked Parallax Arena Crest Centerpiece */}
      <div
        className="hub-arena-crest hub-crest-3d"
        style={{
          transform: `perspective(900px) rotateX(${parallax.rx.toFixed(
            1
          )}deg) rotateY(${parallax.ry.toFixed(1)}deg)`,
        }}
      >
        <div
          className="crest-art"
          style={{ backgroundImage: `url('${leagueArt}')` }}
        >
          <div className="crest-vignette" />
          <div className="crest-characters">
            <img src="/cards/5.jpg" alt="Леонардо" className="crest-card c-left" />
            <img src="/cards/261.jpg" alt="Сила Четверых" className="crest-card c-mid" />
            <img src="/cards/175.jpg" alt="Шреддер" className="crest-card c-right" />
          </div>
        </div>
        <div className="crest-banner crest-rank-banner">
          <div className="crb-row">
            <span className="crb-title">
              <Shield size={14} /> {rank.name}
            </span>
            <span className="crb-meta">
              {rank.isMax
                ? 'МАКС. РАНГ'
                : `${rank.currentInRank}/${rank.needed} → ${rank.nextName}`}
            </span>
            <span className="crest-wins">
              <Trophy size={13} /> {profile.wins}
            </span>
          </div>
          <div className="rank-bar-track hub-rank-track">
            <div
              className="rank-bar-fill"
              style={{ width: `${rank.pct}%`, background: rank.color }}
            />
          </div>
        </div>
      </div>

      {/* Daily Quests Comic Bar */}
      <button
        className={`hub-quests-bar ${questsClaimableCount > 0 ? 'has-claimable' : ''}`}
        onClick={onOpenQuests}
      >
        <div className="hqb-left">
          <ScrollText size={18} />
          <div>
            <div className="hqb-title">ЕЖЕДНЕВНЫЕ ЗАДАНИЯ</div>
            <div className="hqb-sub">5 миссий на сегодня · 3 сложности</div>
          </div>
        </div>
        {questsClaimableCount > 0 ? (
          <span className="hqb-claim-pill">ЗАБРАТЬ ({questsClaimableCount})!</span>
        ) : (
          <span className="hqb-progress-pill">{questsDoneCount} / 5</span>
        )}
      </button>

      {/* Unlocked Squad Strip */}
      <div className="hub-deck-bar" onClick={onOpenCollection}>
        <div className="hdb-cards">
          {topOwnedPreview.map((c) => (
            <img
              key={c.id}
              src={`/cards/${encodeURIComponent(c.num)}.jpg`}
              alt={c.name}
              className="hdb-mini-card"
            />
          ))}
        </div>
        <div className="hdb-info">
          <div className="hdb-label">ОТКРЫТЫЕ КАРТЫ</div>
          <div className="hdb-stats">
            <span>
              {ownedCount} / {ALL_CARDS.length}
            </span>
            <span>
              <Zap size={12} /> Прокачка
            </span>
          </div>
        </div>
      </div>

      {/* Giant PLAY Buttons: Solo vs AI + Online PvP with Friend */}
      <div className="hub-cta-stack">
        <button className="hub-battle-cta" onClick={onStartBattle}>
          <Swords size={26} />
          <div className="cta-text">
            <span className="cta-main">В БОЙ!</span>
            <span className="cta-sub">Раздача 10 закрытых карт · 5 раундов</span>
          </div>
        </button>

        <button className="secondary-btn hub-pvp-cta" onClick={onOpenPvp}>
          <Users size={17} />
          <span>БОЙ С ДРУГОМ (ОНЛАЙН 1 НА 1)</span>
        </button>
      </div>
    </div>
  );
};
