import { GameState, QueuedPlay } from './types';

export interface OpenRoomInfo {
  code: string;
  hostName: string;
}

export type ServerMessage =
  | { type: 'welcome'; openRooms: OpenRoomInfo[] }
  | { type: 'rooms_list'; openRooms: OpenRoomInfo[] }
  | { type: 'room_created'; code: string; role: 'host'; hostName: string }
  | { type: 'match_ready_to_deal'; code: string; role: 'host' | 'guest'; opponentName: string }
  | { type: 'opponent_deck_ready' }
  | { type: 'both_decks_ready'; guestDeckIds: string[]; guestCardLevels: Record<string, number> }
  | { type: 'state_update'; state: GameState; meta?: unknown }
  | { type: 'opponent_turn_ready' }
  | { type: 'resolve_both_turns'; guestPlays: QueuedPlay[]; guestSnapped: boolean }
  | { type: 'opponent_snapped' }
  | { type: 'opponent_retreated' }
  | { type: 'opponent_left'; message: string }
  | { type: 'error'; message: string };

type Listener = (msg: ServerMessage) => void;
type StatusListener = (connected: boolean) => void;

export function getWsUrl(): string {
  const custom = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_WS_URL;
  if (custom) return custom;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

class PvpClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private statusListeners = new Set<StatusListener>();
  private connected = false;

  isConnected(): boolean {
    return this.connected;
  }

  connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const url = getWsUrl();
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      this.statusListeners.forEach((fn) => fn(true));
    };

    ws.onclose = () => {
      this.connected = false;
      this.ws = null;
      this.statusListeners.forEach((fn) => fn(false));
    };

    ws.onerror = () => {
      this.connected = false;
      this.statusListeners.forEach((fn) => fn(false));
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as ServerMessage;
        this.listeners.forEach((fn) => fn(msg));
      } catch {
        // ignore malformed payload
      }
    };
  }

  disconnect(): void {
    if (this.ws) {
      this.send({ type: 'leave_room' });
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
  }

  send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  onMessage(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onStatus(fn: StatusListener): () => void {
    this.statusListeners.add(fn);
    return () => this.statusListeners.delete(fn);
  }
}

export const pvpClient = new PvpClient();
