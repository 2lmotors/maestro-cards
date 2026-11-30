export type MatchMode = '1v1' | '4v4';

export interface OnlinePlayerInfo {
  id: string;
  name: string;
  team: 'A' | 'B';
  elo: number;
  ready: boolean;
  score: number;
  roundWins: number;
  isBot?: boolean;
}

export interface RoomChatMessage {
  id: string;
  sender: string;
  text: string;
  ts: number;
}

export interface RoomEvent {
  id: string;
  text: string;
  ts: number;
}

export interface OnlineRoomState {
  code: string;
  mode: MatchMode;
  status: 'waiting' | 'playing' | 'finished';
  hostId: string;
  maxPerTeam: number;
  teamAScore: number;
  teamBScore: number;
  activeTurnTeam: 'A' | 'B';
  players: OnlinePlayerInfo[];
  chat: RoomChatMessage[];
  events: RoomEvent[];
}

export interface ShopOffer {
  id: string;
  name: string;
  shards: number;
  bonus: string;
  priceEur: number;
  priceCents: number;
  badge: string;
  color: string;
}

export type ServerPacket =
  | { type: 'connected'; playerId: string }
  | { type: 'room_state'; room: OnlineRoomState }
  | { type: 'match_started'; room: OnlineRoomState }
  | {
      type: 'game_action';
      fromPlayerId: string;
      fromTeam: 'A' | 'B';
      action: Record<string, unknown> | null;
      room: OnlineRoomState;
    }
  | { type: 'left_room' }
  | { type: 'error'; error: string };

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<(pkt: ServerPacket) => void>();
  public playerId: string | null = null;

  public isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  public connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const socket = new WebSocket(wsUrl);
      this.ws = socket;

      const timer = window.setTimeout(() => {
        if (socket.readyState !== WebSocket.OPEN) {
          socket.close();
          reject(new Error('Serveur multijoueur inaccessible (lancez `npm run server`).'));
        }
      }, 3500);

      socket.onopen = () => {
        window.clearTimeout(timer);
        resolve();
      };

      socket.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error('Impossible de se connecter au serveur WebSocket.'));
      };

      socket.onmessage = (ev) => {
        try {
          const pkt = JSON.parse(String(ev.data)) as ServerPacket;
          if (pkt.type === 'connected') {
            this.playerId = pkt.playerId;
          }
          this.listeners.forEach((fn) => fn(pkt));
        } catch {
          // ignore malformed packet
        }
      };

      socket.onclose = () => {
        if (this.ws === socket) {
          this.ws = null;
        }
      };
    });
  }

  public subscribe(fn: (pkt: ServerPacket) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  public send(payload: Record<string, unknown>) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public disconnect() {
    this.ws?.close();
    this.ws = null;
  }
}

export const multiplayerClient = new MultiplayerClient();

export async function fetchShopOffers(): Promise<{
  stripeConfigured: boolean;
  offers: ShopOffer[];
}> {
  const res = await fetch('/api/shop/offers');
  if (!res.ok) throw new Error('Serveur boutique indisponible');
  return res.json();
}

export async function startCheckout(offerId: string, username: string): Promise<{
  mode: 'stripe' | 'sandbox';
  sessionId: string;
  url?: string;
  offer: ShopOffer;
}> {
  const res = await fetch('/api/payments/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      offerId,
      username,
      origin: window.location.origin,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erreur lors du paiement');
  return data;
}

export async function confirmCheckout(sessionId: string): Promise<{
  ok: boolean;
  alreadyConfirmed?: boolean;
  shardsAdded: number;
  offerId: string;
}> {
  const res = await fetch('/api/payments/confirm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erreur de confirmation');
  return data;
}
