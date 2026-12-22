import React, { useEffect, useState } from 'react';
import { OpenRoomInfo, pvpClient } from '../game/pvpClient';
import { Check, Copy, RefreshCw, Swords, Users, Wifi, WifiOff, X } from 'lucide-react';

interface PvpLobbyModalProps {
  connected: boolean;
  roomCode: string | null;
  openRooms: OpenRoomInfo[];
  errorMsg: string | null;
  playerName: string;
  onChangeName: (name: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onRefreshRooms: () => void;
  onClose: () => void;
}

export const PvpLobbyModal: React.FC<PvpLobbyModalProps> = ({
  connected,
  roomCode,
  openRooms,
  errorMsg,
  playerName,
  onChangeName,
  onCreateRoom,
  onJoinRoom,
  onRefreshRooms,
  onClose,
}) => {
  const [joinCode, setJoinCode] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search).get('room') || '';
      return p.replace(/\D/g, '').slice(0, 4);
    } catch {
      return '';
    }
  });
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    pvpClient.connect();
  }, []);

  const handleCopyCode = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    setCopied('code');
    window.setTimeout(() => setCopied(null), 1600);
  };

  const handleCopyLink = () => {
    if (!roomCode) return;
    const inviteUrl = `${window.location.origin}/?room=${roomCode}`;
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    setCopied('link');
    window.setTimeout(() => setCopied(null), 1800);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="pvp-lobby-modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} title="Закрыть">
          <X size={18} />
        </button>

        <div className="pvp-lobby-head">
          <span className="menu-era-pill">ОНЛАЙН-СЕРВЕР · 1 НА 1</span>
          <h2>БОЙ С ДРУГОМ</h2>
          <div className={`pvp-conn-badge ${connected ? 'online' : 'offline'}`}>
            {connected ? <Wifi size={13} /> : <WifiOff size={13} />}
            <span>{connected ? 'Сервер подключён' : 'Подключение к серверу...'}</span>
          </div>
        </div>

        {/* Nickname Input */}
        <div className="pvp-field">
          <label>ТВОЙ НИК В БОЮ</label>
          <input
            type="text"
            maxLength={16}
            value={playerName}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder="Например: Леонардо"
            disabled={Boolean(roomCode)}
          />
        </div>

        {errorMsg && <div className="pvp-error-box">{errorMsg}</div>}

        {roomCode ? (
          /* Waiting for Friend to Join Created Room */
          <div className="pvp-waiting-box">
            <span className="pvp-wait-label">КОД ТВОЕЙ КОМНАТЫ</span>
            <div className="pvp-code-display">
              <span>#{roomCode}</span>
              <button className="secondary-btn" onClick={handleCopyCode}>
                {copied === 'code' ? <Check size={14} /> : <Copy size={14} />}
                {copied === 'code' ? 'Код скопирован' : 'Код'}
              </button>
            </div>
            <button className="primary-btn pvp-create-btn" onClick={handleCopyLink}>
              {copied === 'link' ? <Check size={16} /> : <Copy size={16} />}
              {copied === 'link'
                ? 'ССЫЛКА СКОПИРОВАНА! ОТПРАВЬ ДРУГУ'
                : 'СКОПИРОВАТЬ ССЫЛКУ ДЛЯ ДРУГА'}
            </button>
            <p className="pvp-wait-hint">
              Скинь другу эту ссылку — у него сразу откроется игра с кодом <strong>#{roomCode}</strong>!
            </p>
            <div className="pvp-pulse-dots">
              <span />
              <span />
              <span />
            </div>
          </div>
        ) : (
          /* Create OR Join Room Controls */
          <>
            <button
              className="primary-btn pvp-create-btn"
              onClick={onCreateRoom}
              disabled={!connected}
            >
              <Swords size={18} /> СОЗДАТЬ КОМНАТУ
            </button>

            <div className="pvp-divider">
              <span>ИЛИ ВОЙТИ ПО КОДУ ДРУГА</span>
            </div>

            <div className="pvp-join-row">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4 цифры (напр. 4829)"
              />
              <button
                className="secondary-btn"
                onClick={() => onJoinRoom(joinCode)}
                disabled={!connected || joinCode.length < 4}
              >
                ВОЙТИ
              </button>
            </div>

            {/* Live Open Rooms List */}
            <div className="pvp-open-rooms">
              <div className="pvp-or-head">
                <span>
                  <Users size={13} /> Открытые комнаты ({openRooms.length})
                </span>
                <button className="pvp-refresh-btn" onClick={onRefreshRooms} disabled={!connected}>
                  <RefreshCw size={12} /> Обновить
                </button>
              </div>
              {openRooms.length === 0 ? (
                <div className="pvp-or-empty">
                  Пока нет открытых комнат — создай свою и позови друга!
                </div>
              ) : (
                <div className="pvp-or-list">
                  {openRooms.map((r) => (
                    <div key={r.code} className="pvp-or-item">
                      <div>
                        <strong>{r.hostName}</strong>
                        <span>Комната #{r.code}</span>
                      </div>
                      <button
                        className="primary-btn compact-btn"
                        onClick={() => onJoinRoom(r.code)}
                      >
                        Играть
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
