import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '../dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function serveStaticFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
      ...(ext === '.html' ? { 'Cache-Control': 'no-cache' } : { 'Cache-Control': 'public, max-age=31536000, immutable' }),
    });
    res.end(data);
  });
}

const PORT = Number(process.env.PORT || 3001);
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || '';

/**
 * Offres officielles d'Éclats d'Étoiles (boutique Maestro Cards).
 */
export const SHOP_OFFERS = [
  {
    id: 'starter-500',
    name: 'Pochée d’Éclats',
    shards: 500,
    bonus: '+0%',
    priceEur: 1.99,
    priceCents: 199,
    badge: 'Découverte',
    color: '#38bdf8',
  },
  {
    id: 'galactic-1500',
    name: 'Coffre Galactique',
    shards: 1500,
    bonus: '+20% offerts',
    priceEur: 4.99,
    priceCents: 499,
    badge: 'Populaire',
    color: '#c084fc',
  },
  {
    id: 'maestro-4000',
    name: 'Réserve du Maestro',
    shards: 4000,
    bonus: '+35% offerts',
    priceEur: 9.99,
    priceCents: 999,
    badge: 'Meilleure valeur',
    color: '#fbbf24',
  },
  {
    id: 'divin-10000',
    name: 'Trésor Divin',
    shards: 10000,
    bonus: '+50% offerts',
    priceEur: 19.99,
    priceCents: 1999,
    badge: 'Légendaire',
    color: '#f43f5e',
  },
];

// Sessions de paiement en attente / confirmées (Sandbox & Stripe)
const paymentSessions = new Map();

// Salons multijoueur temps réel (1v1 et 4v4)
const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

async function createStripeCheckoutSession(offer, username, origin) {
  const params = new URLSearchParams({
    mode: 'payment',
    'payment_method_types[0]': 'card',
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][product_data][name]': `Maestro Cards — ${offer.name} (${offer.shards} Éclats)`,
    'line_items[0][price_data][unit_amount]': String(offer.priceCents),
    'line_items[0][quantity]': '1',
    success_url: `${origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/?checkout=cancel`,
    'metadata[offerId]': offer.id,
    'metadata[shards]': String(offer.shards),
    'metadata[username]': username,
  });

  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || 'Erreur Stripe Checkout');
  }
  return data;
}

async function verifyStripeSession(sessionId) {
  const response = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    headers: {
      Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
    },
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || 'Impossible de vérifier la session Stripe');
  }
  return data;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'GET' && url.pathname === '/api/health') {
    let onlinePlayers = 0;
    for (const r of rooms.values()) onlinePlayers += r.players.length;
    sendJson(res, 200, {
      ok: true,
      stripeConfigured: Boolean(STRIPE_SECRET_KEY),
      rooms: rooms.size,
      onlinePlayers,
    });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/shop/offers') {
    sendJson(res, 200, {
      stripeConfigured: Boolean(STRIPE_SECRET_KEY),
      offers: SHOP_OFFERS,
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/payments/checkout') {
    try {
      const body = await readJsonBody(req);
      const offer = SHOP_OFFERS.find((o) => o.id === body.offerId);
      if (!offer) {
        sendJson(res, 400, { error: 'Offre introuvable.' });
        return;
      }
      const username = String(body.username || 'Joueur').slice(0, 30);
      const origin = String(body.origin || 'http://localhost:5173');

      if (STRIPE_SECRET_KEY) {
        const session = await createStripeCheckoutSession(offer, username, origin);
        paymentSessions.set(session.id, {
          id: session.id,
          mode: 'stripe',
          offerId: offer.id,
          shards: offer.shards,
          username,
          confirmed: false,
          createdAt: Date.now(),
        });
        sendJson(res, 200, {
          mode: 'stripe',
          sessionId: session.id,
          url: session.url,
          offer,
        });
        return;
      }

      const sessionId = `sbx_${crypto.randomBytes(10).toString('hex')}`;
      paymentSessions.set(sessionId, {
        id: sessionId,
        mode: 'sandbox',
        offerId: offer.id,
        shards: offer.shards,
        username,
        confirmed: false,
        createdAt: Date.now(),
      });
      sendJson(res, 200, {
        mode: 'sandbox',
        sessionId,
        offer,
      });
    } catch (err) {
      sendJson(res, 500, { error: err instanceof Error ? err.message : 'Erreur paiement' });
    }
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/payments/confirm') {
    try {
      const body = await readJsonBody(req);
      const sessionId = String(body.sessionId || '');
      if (!sessionId) {
        sendJson(res, 400, { error: 'sessionId manquant.' });
        return;
      }

      let session = paymentSessions.get(sessionId);
      if (STRIPE_SECRET_KEY && (!session || session.mode === 'stripe')) {
        const stripeSession = await verifyStripeSession(sessionId);
        if (stripeSession.payment_status !== 'paid') {
          sendJson(res, 402, { error: 'Paiement Stripe non finalisé.' });
          return;
        }
        const offerId = stripeSession.metadata?.offerId || session?.offerId;
        const shards = Number(stripeSession.metadata?.shards || session?.shards || 0);
        if (session?.confirmed) {
          sendJson(res, 200, { ok: true, alreadyConfirmed: true, shardsAdded: 0, offerId });
          return;
        }
        paymentSessions.set(sessionId, {
          id: sessionId,
          mode: 'stripe',
          offerId,
          shards,
          confirmed: true,
          createdAt: Date.now(),
        });
        sendJson(res, 200, { ok: true, mode: 'stripe', shardsAdded: shards, offerId });
        return;
      }

      if (!session) {
        sendJson(res, 404, { error: 'Session de paiement introuvable.' });
        return;
      }
      if (session.confirmed) {
        sendJson(res, 200, {
          ok: true,
          alreadyConfirmed: true,
          shardsAdded: 0,
          offerId: session.offerId,
        });
        return;
      }
      session.confirmed = true;
      sendJson(res, 200, {
        ok: true,
        mode: 'sandbox',
        shardsAdded: session.shards,
        offerId: session.offerId,
      });
    } catch (err) {
      sendJson(res, 500, { error: err instanceof Error ? err.message : 'Erreur confirmation' });
    }
    return;
  }

  // Static file serving from ../dist (SPA support)
  if (req.method === 'GET') {
    let safePath = path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    if (safePath === '/' || safePath === '\\' || safePath === '') safePath = '/index.html';
    const filePath = path.join(DIST_DIR, safePath);

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      serveStaticFile(res, filePath);
      return;
    }
    // SPA fallback: return index.html for non-asset routes
    const indexPath = path.join(DIST_DIR, 'index.html');
    if (fs.existsSync(indexPath)) {
      serveStaticFile(res, indexPath);
      return;
    }
  }

  sendJson(res, 404, { error: 'Route inconnue.' });
});

const wss = new WebSocketServer({ server, path: '/ws' });

function serializeRoom(room) {
  const teamAScore = room.players
    .filter((p) => p.team === 'A')
    .reduce((acc, p) => acc + p.score, 0);
  const teamBScore = room.players
    .filter((p) => p.team === 'B')
    .reduce((acc, p) => acc + p.score, 0);

  return {
    code: room.code,
    mode: room.mode,
    status: room.status,
    hostId: room.hostId,
    maxPerTeam: room.mode === '4v4' ? 4 : 1,
    teamAScore,
    teamBScore,
    activeTurnTeam: room.activeTurnTeam,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      team: p.team,
      elo: p.elo,
      ready: p.ready,
      score: p.score,
      roundWins: p.roundWins,
      isBot: Boolean(p.isBot),
    })),
    chat: room.chat.slice(-25),
    events: room.events.slice(-15),
  };
}

function broadcastRoom(room, payload) {
  const msg = JSON.stringify(payload);
  for (const client of room.sockets.values()) {
    if (client.readyState === 1) {
      client.send(msg);
    }
  }
}

function pickBalancedTeam(room) {
  const maxPerTeam = room.mode === '4v4' ? 4 : 1;
  const countA = room.players.filter((p) => p.team === 'A').length;
  const countB = room.players.filter((p) => p.team === 'B').length;
  if (countA <= countB && countA < maxPerTeam) return 'A';
  if (countB < maxPerTeam) return 'B';
  if (countA < maxPerTeam) return 'A';
  return null;
}

function removePlayerFromRoom(ws) {
  const roomCode = ws.roomCode;
  const playerId = ws.playerId;
  if (!roomCode || !playerId) return;
  const room = rooms.get(roomCode);
  if (!room) return;

  room.players = room.players.filter((p) => p.id !== playerId);
  room.sockets.delete(playerId);
  ws.roomCode = null;

  if (room.players.filter((p) => !p.isBot).length === 0) {
    rooms.delete(roomCode);
    return;
  }

  if (room.hostId === playerId) {
    const nextHuman = room.players.find((p) => !p.isBot);
    if (nextHuman) room.hostId = nextHuman.id;
  }

  room.chat.push({
    id: crypto.randomUUID(),
    sender: 'Système',
    text: `${ws.playerName || 'Un joueur'} a quitté le salon.`,
    ts: Date.now(),
  });
  broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
}

wss.on('connection', (ws) => {
  const clientId = crypto.randomUUID();
  ws.playerId = clientId;
  ws.send(JSON.stringify({ type: 'connected', playerId: clientId }));

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }

    if (msg.type === 'create_room' || msg.type === 'quick_match') {
      removePlayerFromRoom(ws);
      const mode = msg.mode === '4v4' ? '4v4' : '1v1';
      const playerName = String(msg.player?.name || 'Maestro').slice(0, 24);
      const playerElo = Number(msg.player?.elo || 1200);
      ws.playerName = playerName;

      let room = null;
      if (msg.type === 'quick_match') {
        for (const candidate of rooms.values()) {
          const maxTotal = candidate.mode === '4v4' ? 8 : 2;
          if (
            candidate.mode === mode &&
            candidate.status === 'waiting' &&
            candidate.players.length < maxTotal
          ) {
            room = candidate;
            break;
          }
        }
      }

      if (!room) {
        const code = generateRoomCode();
        room = {
          code,
          mode,
          status: 'waiting',
          hostId: clientId,
          activeTurnTeam: 'A',
          players: [],
          sockets: new Map(),
          chat: [
            {
              id: crypto.randomUUID(),
              sender: 'Système',
              text: `Salon ${mode.toUpperCase()} (${code}) créé.`,
              ts: Date.now(),
            },
          ],
          events: [],
        };
        rooms.set(code, room);
      }

      const team = pickBalancedTeam(room) || 'A';
      room.players.push({
        id: clientId,
        name: playerName,
        team,
        elo: playerElo,
        ready: room.hostId === clientId,
        score: 0,
        roundWins: 0,
      });
      room.sockets.set(clientId, ws);
      ws.roomCode = room.code;

      broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'join_room') {
      removePlayerFromRoom(ws);
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        ws.send(JSON.stringify({ type: 'error', error: `Salon "${code}" introuvable.` }));
        return;
      }
      const team = pickBalancedTeam(room);
      if (!team) {
        ws.send(JSON.stringify({ type: 'error', error: `Le salon "${code}" est complet.` }));
        return;
      }
      const playerName = String(msg.player?.name || 'Maestro').slice(0, 24);
      const playerElo = Number(msg.player?.elo || 1200);
      ws.playerName = playerName;

      room.players.push({
        id: clientId,
        name: playerName,
        team,
        elo: playerElo,
        ready: false,
        score: 0,
        roundWins: 0,
      });
      room.sockets.set(clientId, ws);
      ws.roomCode = room.code;

      room.chat.push({
        id: crypto.randomUUID(),
        sender: 'Système',
        text: `${playerName} a rejoint l’Équipe ${team}.`,
        ts: Date.now(),
      });
      broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
      return;
    }

    const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
    if (!room) return;

    if (msg.type === 'switch_team' && room.status === 'waiting') {
      const player = room.players.find((p) => p.id === clientId);
      if (!player) return;
      const targetTeam = player.team === 'A' ? 'B' : 'A';
      const maxPerTeam = room.mode === '4v4' ? 4 : 1;
      const targetCount = room.players.filter((p) => p.team === targetTeam).length;
      if (targetCount < maxPerTeam) {
        player.team = targetTeam;
        broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
      }
      return;
    }

    if (msg.type === 'toggle_ready' && room.status === 'waiting') {
      const player = room.players.find((p) => p.id === clientId);
      if (!player) return;
      player.ready = !player.ready;
      broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'fill_bots_and_start' || msg.type === 'start_match') {
      if (room.hostId !== clientId) return;
      const maxPerTeam = room.mode === '4v4' ? 4 : 1;
      if (msg.type === 'fill_bots_and_start') {
        const botNames = ['Orion', 'Lyra', 'Vega', 'Sirius', 'Nova', 'Altair', 'Rigel', 'Kael'];
        let botIdx = 0;
        for (const team of ['A', 'B']) {
          while (room.players.filter((p) => p.team === team).length < maxPerTeam) {
            room.players.push({
              id: `bot-${crypto.randomUUID().slice(0, 6)}`,
              name: `${botNames[botIdx++ % botNames.length]} (IA)`,
              team,
              elo: 1220,
              ready: true,
              score: 0,
              roundWins: 0,
              isBot: true,
            });
          }
        }
      }
      room.status = 'playing';
      room.activeTurnTeam = Math.random() < 0.5 ? 'A' : 'B';
      room.events.push({
        id: crypto.randomUUID(),
        text: `⚔️ Match ${room.mode.toUpperCase()} lancé ! L’Équipe ${room.activeTurnTeam} commence.`,
        ts: Date.now(),
      });
      broadcastRoom(room, {
        type: 'match_started',
        room: serializeRoom(room),
      });
      return;
    }

    if (msg.type === 'game_action') {
      const player = room.players.find((p) => p.id === clientId);
      if (!player) return;
      if (typeof msg.score === 'number') {
        player.score = Math.max(0, Math.round(msg.score));
      }
      if (typeof msg.roundWins === 'number') {
        player.roundWins = Math.max(0, Math.round(msg.roundWins));
      }
      if (msg.endTurn) {
        room.activeTurnTeam = player.team === 'A' ? 'B' : 'A';
      }
      if (msg.summary) {
        room.events.push({
          id: crypto.randomUUID(),
          text: `${player.name} (${player.team}) : ${String(msg.summary).slice(0, 120)}`,
          ts: Date.now(),
        });
      }
      broadcastRoom(room, {
        type: 'game_action',
        fromPlayerId: clientId,
        fromTeam: player.team,
        action: msg.action || null,
        room: serializeRoom(room),
      });
      return;
    }

    if (msg.type === 'chat_message') {
      const player = room.players.find((p) => p.id === clientId);
      const text = String(msg.text || '').trim().slice(0, 180);
      if (!player || !text) return;
      room.chat.push({
        id: crypto.randomUUID(),
        sender: `${player.name} (${player.team})`,
        text,
        ts: Date.now(),
      });
      broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'leave_room') {
      removePlayerFromRoom(ws);
      ws.send(JSON.stringify({ type: 'left_room' }));
    }
  });

  ws.on('close', () => {
    removePlayerFromRoom(ws);
  });
});

server.listen(PORT, () => {
  console.log(`🚀 Maestro Server (WebSocket + Paiements) prêt sur http://localhost:${PORT}`);
});
