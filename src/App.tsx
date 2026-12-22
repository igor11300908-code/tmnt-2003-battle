import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_CARDS,
  generateRandomBalancedDeck,
} from './game/catalog';
import {
  createInitialGame,
  mirrorGameStateForGuest,
  opponentRetreat,
  pickMatchLocations,
  resolveTurn,
} from './game/engine';
import { COMBAT_FACTIONS, FACTION_META, getFactionAbilityInfo } from './game/factions';
import { OpenRoomInfo, pvpClient } from './game/pvpClient';
import {
  countClaimableQuests,
  DailyQuestsState,
  incrementQuestMetrics,
  loadDailyQuests,
  QuestDef,
  QuestMetric,
  saveDailyQuests,
} from './game/quests';
import {
  loadProfile,
  PlayerProfile,
  RARITY_META,
  saveProfile,
  STARTER_CARD_IDS,
  upgradeCard,
} from './game/progression';
import { CardDef, GameState, LocationDef } from './game/types';
import { MainMenu } from './components/MainMenu';
import { DraftScreen } from './components/DraftScreen';
import { BattleArena } from './components/BattleArena';
import { DeckBuilder } from './components/DeckBuilder';
import { ShopScreen } from './components/ShopScreen';
import { AlbumScreen } from './components/AlbumScreen';
import { AmbientCanvas } from './components/AmbientCanvas';
import { PvpLobbyModal } from './components/PvpLobbyModal';
import { DailyQuestsModal } from './components/DailyQuestsModal';
import { ClickRippleOverlay } from './components/ClickRippleOverlay';
import { CardView, HoverPayload } from './components/CardView';
import { sfx } from './game/sound';
import {
  BookMarked,
  BookOpen,
  Coins,
  FlaskConical,
  Layers,
  ShoppingBag,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

export default function App() {
  const [tab, setTab] = useState<'menu' | 'draft' | 'battle' | 'deck' | 'shop' | 'album'>('menu');
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());

  const [matchLocations, setMatchLocations] = useState<LocationDef[]>(() =>
    pickMatchLocations()
  );

  const playerCardLevels = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [id, entry] of Object.entries(profile.owned)) {
      map[id] = entry.level;
    }
    return map;
  }, [profile.owned]);

  const [game, setGame] = useState<GameState>(() =>
    createInitialGame(STARTER_CARD_IDS, undefined, matchLocations, playerCardLevels)
  );
  const [inspectedCard, setInspectedCard] = useState<CardDef | null>(null);
  const [hovered, setHovered] = useState<HoverPayload | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [showQuests, setShowQuests] = useState(false);
  const [dailyQuests, setDailyQuests] = useState<DailyQuestsState>(() => loadDailyQuests());
  const [slashTransition, setSlashTransition] = useState(false);
  const [coinDeltaPop, setCoinDeltaPop] = useState<{ id: number; amount: number } | null>(null);
  const prevCoinsRef = useRef<number>(profile.coins);

  useEffect(() => {
    const diff = profile.coins - prevCoinsRef.current;
    prevCoinsRef.current = profile.coins;
    if (diff !== 0) {
      const id = Date.now();
      setCoinDeltaPop({ id, amount: diff });
      const t = window.setTimeout(() => {
        setCoinDeltaPop((cur) => (cur?.id === id ? null : cur));
      }, 1050);
      return () => window.clearTimeout(t);
    }
  }, [profile.coins]);
  const [muted, setMuted] = useState<boolean>(() => sfx.isMuted());

  // Online PvP WebSocket state
  const [showPvpLobby, setShowPvpLobby] = useState(() => {
    try {
      return Boolean(new URLSearchParams(window.location.search).get('room'));
    } catch {
      return false;
    }
  });
  const [wsConnected, setWsConnected] = useState(false);
  const [pvpName, setPvpName] = useState<string>(() => {
    try {
      return localStorage.getItem('tmnt_pvp_name') || 'Черепашка';
    } catch {
      return 'Черепашка';
    }
  });
  const [openRooms, setOpenRooms] = useState<OpenRoomInfo[]>([]);
  const [pvpRoomCode, setPvpRoomCode] = useState<string | null>(null);
  const [pvpRole, setPvpRole] = useState<'host' | 'guest' | null>(null);
  const [pvpOpponentName, setPvpOpponentName] = useState<string>('');
  const [pvpError, setPvpError] = useState<string | null>(null);
  const [pvpWaitingDeck, setPvpWaitingDeck] = useState(false);
  const [pvpOppDeckReady, setPvpOppDeckReady] = useState(false);
  const [pvpWaitingTurn, setPvpWaitingTurn] = useState(false);
  const [pvpOppTurnReady, setPvpOppTurnReady] = useState(false);

  const gameRef = useRef<GameState>(game);
  gameRef.current = game;
  const hostDeckIdsRef = useRef<string[]>([]);
  const cardLevelsRef = useRef<Record<string, number>>(playerCardLevels);
  cardLevelsRef.current = playerCardLevels;

  const fireKatanaTransition = () => {
    setSlashTransition(true);
    window.setTimeout(() => setSlashTransition(false), 480);
  };

  // Subscribe to WebSocket PvP Server events
  useEffect(() => {
    const offStatus = pvpClient.onStatus((ok) => {
      setWsConnected(ok);
      if (ok) pvpClient.send({ type: 'list_rooms' });
    });
    const offMsg = pvpClient.onMessage((msg) => {
      switch (msg.type) {
        case 'welcome':
        case 'rooms_list':
          setOpenRooms(msg.openRooms);
          break;
        case 'room_created':
          setPvpRoomCode(msg.code);
          setPvpRole('host');
          setPvpError(null);
          break;
        case 'match_ready_to_deal':
          setPvpRoomCode(msg.code);
          setPvpRole(msg.role);
          setPvpOpponentName(msg.opponentName);
          setPvpWaitingDeck(false);
          setPvpOppDeckReady(false);
          setPvpWaitingTurn(false);
          setPvpOppTurnReady(false);
          setShowPvpLobby(false);
          setPvpError(null);
          fireKatanaTransition();
          setTab('draft');
          break;
        case 'opponent_deck_ready':
          setPvpOppDeckReady(true);
          break;
        case 'both_decks_ready': {
          // Host creates the authoritative initial game with shared districts & both real decks!
          const sharedLocs = pickMatchLocations();
          setMatchLocations(sharedLocs);
          const initialHostState = createInitialGame(
            hostDeckIdsRef.current,
            msg.guestDeckIds,
            sharedLocs,
            cardLevelsRef.current,
            msg.guestCardLevels
          );
          const guestState = mirrorGameStateForGuest(initialHostState);
          pvpClient.send({ type: 'sync_state', guestState });
          setGame(initialHostState);
          setPvpWaitingDeck(false);
          setPvpWaitingTurn(false);
          setPvpOppTurnReady(false);
          fireKatanaTransition();
          setTab('battle');
          break;
        }
        case 'state_update':
          setGame(msg.state);
          setPvpWaitingDeck(false);
          setPvpWaitingTurn(false);
          setPvpOppTurnReady(false);
          setTab('battle');
          break;
        case 'opponent_turn_ready':
          setPvpOppTurnReady(true);
          break;
        case 'resolve_both_turns': {
          // Host resolves turn using Guest's real plays, then sends mirrored state to Guest!
          const nextHost = resolveTurn(
            gameRef.current,
            msg.guestPlays,
            msg.guestSnapped
          );
          const nextGuest = mirrorGameStateForGuest(nextHost);
          pvpClient.send({ type: 'sync_state', guestState: nextGuest });
          setGame(nextHost);
          setPvpWaitingTurn(false);
          setPvpOppTurnReady(false);
          break;
        }
        case 'opponent_snapped':
          setGame((prev) => {
            if (prev.aiSnapped) return prev;
            return {
              ...prev,
              aiSnapped: true,
              cubes: Math.min(8, prev.cubes * 2),
            };
          });
          break;
        case 'opponent_retreated':
          setGame((prev) => opponentRetreat(prev));
          setPvpWaitingTurn(false);
          break;
        case 'opponent_left':
          setPvpRoomCode(null);
          setPvpRole(null);
          setPvpOpponentName('');
          setPvpWaitingDeck(false);
          setPvpWaitingTurn(false);
          setPvpError(msg.message);
          setShowPvpLobby(true);
          setTab('menu');
          break;
        case 'error':
          setPvpError(msg.message);
          break;
      }
    });
    return () => {
      offStatus();
      offMsg();
    };
  }, []);

  const handleChangePvpName = (name: string) => {
    setPvpName(name);
    try {
      localStorage.setItem('tmnt_pvp_name', name);
    } catch {
      // ignore
    }
  };

  const handleLeavePvp = () => {
    pvpClient.send({ type: 'leave_room' });
    setPvpRoomCode(null);
    setPvpRole(null);
    setPvpOpponentName('');
    setPvpWaitingDeck(false);
    setPvpOppDeckReady(false);
    setPvpWaitingTurn(false);
    setPvpOppTurnReady(false);
    setShowPvpLobby(false);
    setTab('menu');
  };

  const handleToggleMute = () => {
    setMuted(sfx.toggleMute());
  };

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveDailyQuests(dailyQuests);
  }, [dailyQuests]);

  const handleTrackQuest = (deltas: Partial<Record<QuestMetric, number>>) => {
    setDailyQuests((prev) => incrementQuestMetrics(prev, deltas));
  };

  const handleClaimQuest = (quest: QuestDef) => {
    if (dailyQuests.claimed[quest.id]) return;
    sfx.rareDrop();
    setDailyQuests((prev) => ({
      ...prev,
      claimed: { ...prev.claimed, [quest.id]: true },
    }));
    setProfile((prev) => ({
      ...prev,
      coins: prev.coins + quest.reward,
    }));
  };

  const handleBeginOperation = () => {
    setHovered(null);
    // Starting solo battle clears any lingering PvP room state
    if (pvpRole) handleLeavePvp();
    fireKatanaTransition();
    setMatchLocations(pickMatchLocations());
    setTab('draft');
  };

  const handleLaunchWithDeck = (chosenCardIds: string[]) => {
    setHovered(null);
    if (pvpRole) {
      hostDeckIdsRef.current = chosenCardIds;
      setPvpWaitingDeck(true);
      pvpClient.send({
        type: 'deck_ready',
        deckIds: chosenCardIds,
        cardLevels: playerCardLevels,
      });
      return;
    }
    fireKatanaTransition();
    setGame(
      createInitialGame(
        chosenCardIds,
        generateRandomBalancedDeck(),
        matchLocations,
        playerCardLevels
      )
    );
    setTab('battle');
  };

  const handleMatchEnd = (
    winner: 'player' | 'ai' | 'draw',
    cubesDelta: number,
    coinsEarned: number,
    rankPointsEarned: number
  ) => {
    setProfile((prev) => ({
      ...prev,
      coins: prev.coins + coinsEarned,
      mutagen: Math.max(0, prev.mutagen + cubesDelta),
      rankPoints: (prev.rankPoints ?? 0) + rankPointsEarned,
      wins: prev.wins + (winner === 'player' ? 1 : 0),
      matches: prev.matches + 1,
    }));
    handleTrackQuest({
      matches_played: 1,
      wins: winner === 'player' ? 1 : 0,
      locations_won: rankPointsEarned,
      sweep_win: rankPointsEarned === 3 ? 1 : 0,
      total_power: coinsEarned,
      pvp_matches: pvpRole ? 1 : 0,
    });
  };

  const handleUpgradeCard = (cardId: string) => {
    setProfile((prev) => upgradeCard(prev, cardId));
    handleTrackQuest({ cards_upgraded: 1 });
  };

  const getTooltipStyle = (h: HoverPayload): React.CSSProperties => {
    const tipW = 260;
    const tipH = 186;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Place tooltip cleanly to the right or left of the portrait console so it never flickers under the cursor!
    let left =
      h.rect.right + 16 + tipW < vw
        ? h.rect.right + 16
        : Math.max(12, h.rect.left - tipW - 16);
    let top = Math.min(vh - tipH - 16, Math.max(60, h.rect.top));

    left = Math.max(12, Math.min(vw - tipW - 12, left));
    return { left, top };
  };

  const ownedCount = Object.keys(profile.owned).length;

  return (
    <div className="pc-backdrop-shell">
      {/* Fullscreen Live Animated NY Rooftops & Mutagen Rain visible on both sides! */}
      <AmbientCanvas />

      {/* Global Tactile Click-Ripple & Micro-Sparks VFX across all screens */}
      <ClickRippleOverlay />

      {/* Centered Marvel Snap PC Portrait Console (constant width across all tabs!) */}
      <div className="snap-pc-console">
        {/* Diagonal Katana Slash Comic Transition Overlay */}
        {slashTransition && (
          <div className="katana-transition-overlay" aria-hidden="true">
            <div className="katana-blade-line" />
          </div>
        )}
        {/* Compact Persistent Top Bar */}
        <header className="console-topbar">
          <div
            className="ctb-brand"
            onClick={() => {
              setHovered(null);
              setTab('menu');
            }}
          >
            <img src="/cards/5.jpg" alt="TMNT" className="ctb-avatar" />
            <div>
              <div className="ctb-title">TMNT 2003</div>
              <div className="ctb-sub">БОЕВАЯ ЧЕТВЁРКА</div>
            </div>
          </div>

          <div className="ctb-resources">
            <button
              className={`res-chip gold ${coinDeltaPop ? 'coin-bump' : ''}`}
              onClick={() => {
                setHovered(null);
                setTab('shop');
              }}
            >
              <Coins size={14} /> {profile.coins}
              {coinDeltaPop && (
                <span
                  key={coinDeltaPop.id}
                  className={`coin-delta-float ${coinDeltaPop.amount > 0 ? 'pos' : 'neg'}`}
                >
                  {coinDeltaPop.amount > 0 ? `+${coinDeltaPop.amount}` : coinDeltaPop.amount}
                </span>
              )}
            </button>
            <span className="res-chip green">
              <FlaskConical size={14} /> {profile.mutagen}
            </span>
            <button
              className="res-icon-btn"
              onClick={() => {
                setHovered(null);
                setShowGuide(true);
              }}
              title="Правила и способности"
            >
              <BookOpen size={15} />
            </button>
            <button
              className="res-icon-btn"
              onClick={handleToggleMute}
              title={muted ? 'Включить звук' : 'Выключить звук'}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          </div>
        </header>

        {/* Main Active Screen inside Console */}
        <div className={`console-content content-${tab}`}>
          {tab === 'menu' && (
            <MainMenu
              profile={profile}
              questsDoneCount={
                dailyQuests.questIds.filter((id) => dailyQuests.claimed[id]).length
              }
              questsClaimableCount={countClaimableQuests(dailyQuests)}
              onStartBattle={handleBeginOperation}
              onOpenPvp={() => {
                setHovered(null);
                setPvpError(null);
                setShowPvpLobby(true);
                pvpClient.connect();
                pvpClient.send({ type: 'list_rooms' });
              }}
              onOpenQuests={() => {
                setHovered(null);
                setShowQuests(true);
              }}
              onOpenShop={() => {
                setHovered(null);
                setTab('shop');
              }}
              onOpenAlbum={() => {
                setHovered(null);
                setTab('album');
              }}
              onOpenCollection={() => {
                setHovered(null);
                setTab('deck');
              }}
              onOpenGuide={() => setShowGuide(true)}
            />
          )}

          {tab === 'shop' && (
            <ShopScreen
              profile={profile}
              setProfile={setProfile}
              onInspectCard={setInspectedCard}
              onHoverCard={setHovered}
              onPackOpened={() => handleTrackQuest({ packs_opened: 1 })}
            />
          )}

          {tab === 'album' && (
            <AlbumScreen
              profile={profile}
              onInspectCard={setInspectedCard}
              onHoverCard={setHovered}
            />
          )}

          {tab === 'draft' && (
            <DraftScreen
              key={pvpRole ? `pvp-${pvpRoomCode}-${game.turn}` : 'solo-draft'}
              profile={profile}
              onCompleteDraft={handleLaunchWithDeck}
              onOpenShop={() => {
                setHovered(null);
                if (pvpRole) handleLeavePvp();
                setTab('shop');
              }}
              onCancel={() => {
                setHovered(null);
                if (pvpRole) handleLeavePvp();
                else setTab('menu');
              }}
              onHoverCard={setHovered}
              pvpStatus={
                pvpRole
                  ? {
                      opponentName: pvpOpponentName || 'Друг',
                      waitingForOpponent: pvpWaitingDeck,
                      opponentReady: pvpOppDeckReady,
                    }
                  : null
              }
            />
          )}

          {tab === 'battle' && (
            <BattleArena
              game={game}
              setGame={setGame}
              rankCubes={profile.mutagen}
              rankPoints={profile.rankPoints}
              coins={profile.coins}
              onMatchEnd={handleMatchEnd}
              onNewMatch={handleBeginOperation}
              onOpenShop={() => {
                setHovered(null);
                setTab('shop');
              }}
              onOpenDeckBuilder={() => {
                setHovered(null);
                setTab('deck');
              }}
              onInspectCard={setInspectedCard}
              onHoverCard={setHovered}
              onTrackQuest={handleTrackQuest}
              pvpConfig={
                pvpRole
                  ? {
                      opponentName: pvpOpponentName || 'Друг',
                      waitingForOpponent: pvpWaitingTurn,
                      opponentReady: pvpOppTurnReady,
                      onSubmitTurn: () => {
                        setPvpWaitingTurn(true);
                        pvpClient.send({
                          type: 'submit_turn',
                          plays: gameRef.current.queuedPlays,
                          snapped: gameRef.current.playerSnapped,
                        });
                      },
                      onSnap: () => {
                        pvpClient.send({ type: 'snap_notify' });
                      },
                      onRetreat: () => {
                        pvpClient.send({ type: 'retreat' });
                      },
                      onRematch: () => {
                        pvpClient.send({ type: 'rematch_request' });
                      },
                      onLeavePvp: handleLeavePvp,
                    }
                  : null
              }
            />
          )}

          {tab === 'deck' && (
            <DeckBuilder
              profile={profile}
              onUpgradeCard={handleUpgradeCard}
              onStartBattle={handleBeginOperation}
              onOpenShop={() => {
                setHovered(null);
                setTab('shop');
              }}
              onInspectCard={setInspectedCard}
              onHoverCard={setHovered}
            />
          )}
        </div>

        {/* Persistent Marvel Snap PC Bottom Navigation Dock (always visible outside active Battle!) */}
        {tab !== 'battle' && (
          <nav className="console-bottom-dock">
            <button
              className={`dock-tab ${tab === 'shop' ? 'active' : ''}`}
              onClick={() => {
                setHovered(null);
                setTab('shop');
              }}
            >
              <ShoppingBag size={20} />
              <span>Магазин</span>
            </button>
            <button
              className={`dock-tab ${tab === 'menu' || tab === 'draft' ? 'active' : ''}`}
              onClick={() => {
                setHovered(null);
                setTab('menu');
              }}
            >
              <Swords size={22} />
              <span>Играть</span>
            </button>
            <button
              className={`dock-tab ${tab === 'album' ? 'active' : ''}`}
              onClick={() => {
                setHovered(null);
                setTab('album');
              }}
            >
              <BookMarked size={20} />
              <span>Альбом</span>
            </button>
            <button
              className={`dock-tab ${tab === 'deck' ? 'active' : ''}`}
              onClick={() => {
                setHovered(null);
                setTab('deck');
              }}
            >
              <Layers size={20} />
              <span>Карты ({ownedCount})</span>
            </button>
          </nav>
        )}
      </div>

      {/* Floating Hover Ability Tooltip */}
      {hovered && !inspectedCard && (
        <div className="hover-tooltip" style={getTooltipStyle(hovered)}>
          <div className="ht-head">
            <span className="ht-name">{hovered.card.name}</span>
            <span className="ht-num">№{hovered.card.num}</span>
          </div>
          <div className="ht-stats">
            <span className="ht-pill cost">Энергия {hovered.currentCost ?? hovered.card.cost}</span>
            {!hovered.card.isSkill && (
              <span className="ht-pill power">
                Сила {hovered.currentPower ?? hovered.card.power}
              </span>
            )}
            <span
              className="ht-pill faction"
              style={{
                background: FACTION_META[hovered.card.faction].bg,
                color: FACTION_META[hovered.card.faction].color,
                border: `1px solid ${FACTION_META[hovered.card.faction].color}`,
              }}
            >
              {FACTION_META[hovered.card.faction].label}
            </span>
            <span
              className="ht-pill rarity"
              style={{
                color: RARITY_META[hovered.card.rarity].color,
              }}
            >
              {RARITY_META[hovered.card.rarity].full}
            </span>
          </div>
          {hovered.card.isSkill && (
            <div className="ht-skill-banner">
              ТАКТИЧЕСКИЙ ПРИЁМ · Не занимает слот в районе
            </div>
          )}
          {(() => {
            const fa = getFactionAbilityInfo(hovered.card.faction, hovered.card.rarity);
            return (
              <>
                <div className="ht-ability-head">
                  <div className="ht-type" style={{ color: fa.color }}>
                    {fa.abilityName} · {fa.tierLabel}
                  </div>
                </div>
                <p className="ht-desc">{fa.desc}</p>
              </>
            );
          })()}
        </div>
      )}

      {/* Card Detail Inspector Modal */}
      {inspectedCard && (
        <div className="modal-backdrop" onClick={() => setInspectedCard(null)}>
          <div className="inspect-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => setInspectedCard(null)}
            >
              <X size={18} />
            </button>
            <div className="inspect-body">
              <CardView
                card={inspectedCard}
                level={profile.owned[inspectedCard.id]?.level ?? 1}
                size="lg"
              />
              <div className="inspect-info">
                <div className="inspect-set">
                  Серия: {inspectedCard.setName} · Карта №{inspectedCard.num}
                </div>
                <h3>{inspectedCard.name}</h3>
                <div className="inspect-tags">
                  <span
                    className="tag"
                    style={{
                      background: FACTION_META[inspectedCard.faction].bg,
                      color: FACTION_META[inspectedCard.faction].color,
                      borderColor: FACTION_META[inspectedCard.faction].color,
                    }}
                  >
                    {FACTION_META[inspectedCard.faction].label}
                  </span>
                  <span
                    className="tag"
                    style={{ color: RARITY_META[inspectedCard.rarity].color }}
                  >
                    {RARITY_META[inspectedCard.rarity].full}
                  </span>
                  <span className="tag">Энергия: {inspectedCard.cost}</span>
                  {!inspectedCard.isSkill && (
                    <span className="tag">Сила: {inspectedCard.power}</span>
                  )}
                </div>
                {inspectedCard.isSkill && (
                  <div className="ht-skill-banner">
                    ТАКТИЧЕСКИЙ ПРИЁМ · Срабатывает и исчезает, не занимая место на поле
                  </div>
                )}
                {(() => {
                  const fa = getFactionAbilityInfo(inspectedCard.faction, inspectedCard.rarity);
                  return (
                    <>
                      <div className="inspect-keyword-box" style={{ borderColor: fa.color }}>
                        <strong style={{ color: fa.color }}>
                          {fa.abilityName} · Уровень {fa.tierLabel}
                        </strong>
                        <span>{FACTION_META[inspectedCard.faction].synergyDesc}</span>
                      </div>
                      <p className="inspect-ability">{fa.desc}</p>
                    </>
                  );
                })()}
                {inspectedCard.signature && (
                  <div className="sig-note">Фирменная карта с уникальной механикой</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Daily Quests Modal */}
      {showQuests && (
        <DailyQuestsModal
          questsState={dailyQuests}
          onClaimQuest={handleClaimQuest}
          onClose={() => setShowQuests(false)}
        />
      )}

      {/* Online PvP Room Lobby Modal */}
      {showPvpLobby && (
        <PvpLobbyModal
          connected={wsConnected}
          roomCode={pvpRoomCode}
          openRooms={openRooms}
          errorMsg={pvpError}
          playerName={pvpName}
          onChangeName={handleChangePvpName}
          onCreateRoom={() => {
            setPvpError(null);
            pvpClient.send({ type: 'create_room', name: pvpName.trim() || 'Черепашка' });
          }}
          onJoinRoom={(code) => {
            setPvpError(null);
            pvpClient.send({ type: 'join_room', code, name: pvpName.trim() || 'Друг-ниндзя' });
          }}
          onRefreshRooms={() => pvpClient.send({ type: 'list_rooms' })}
          onClose={() => {
            if (pvpRoomCode && tab === 'menu') {
              pvpClient.send({ type: 'leave_room' });
              setPvpRoomCode(null);
              setPvpRole(null);
            }
            setShowPvpLobby(false);
          }}
        />
      )}

      {/* Rules & Abilities Guide Modal */}
      {showGuide && (
        <div className="modal-backdrop" onClick={() => setShowGuide(false)}>
          <div className="guide-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowGuide(false)}>
              <X size={18} />
            </button>
            <span className="menu-era-pill">СПРАВОЧНИК НИНДЗЯ</span>
            <h2>СПОСОБНОСТИ И ПРАВИЛА БОЯ</h2>

            <div className="guide-section">
              <h3>Фракции и усиление способностей по редкости (О → Р → СР → УР)</h3>
              <div className="guide-grid">
                {COMBAT_FACTIONS.map((f) => (
                  <div
                    key={f.id}
                    className="guide-item"
                    style={{ borderLeftColor: f.color }}
                  >
                    <strong style={{ color: f.color }}>
                      {f.label} — «{f.abilityName}»
                    </strong>
                    <p style={{ marginBottom: 4 }}>{f.synergyDesc}</p>
                    <p><strong>О:</strong> {f.tiers[1]}</p>
                    <p><strong>Р:</strong> {f.tiers[2]}</p>
                    <p><strong>СР:</strong> {f.tiers[3]}</p>
                    <p><strong>УР/СП:</strong> {f.tiers[4]}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="guide-section">
              <h3>Особые кнопки в бою</h3>
              <p className="guide-note">
                <strong>КАВАБАНГА! +1</strong> — 1 раз за бой удваивает ставку мутагена и сразу
                даёт +1 энергии на текущий раунд. <strong>Дымовая шашка</strong> — позволяет уйти
                из невыгодного боя и сохранить половину мутагена.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
