import { useState } from 'react';
import {
  ArrowLeftRight,
  Bot,
  CheckCircle2,
  Copy,
  Globe,
  Play,
  Send,
  Swords,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import {
  multiplayerClient,
  type MatchMode,
  type OnlineRoomState,
} from '../network/multiplayerClient';
import type { PlayerProfile } from '../store/playerProfile';

interface MultiplayerModalProps {
  profile: PlayerProfile;
  room: OnlineRoomState | null;
  playerId: string | null;
  connectionError: string | null;
  onClose: () => void;
  onConnectAndAction: (action: () => void) => Promise<void>;
}

export function MultiplayerModal({
  profile,
  room,
  playerId,
  connectionError,
  onClose,
  onConnectAndAction,
}: MultiplayerModalProps) {
  const [mode, setMode] = useState<MatchMode>('4v4');
  const [joinCode, setJoinCode] = useState('');
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState(false);

  const isHost = Boolean(room && playerId && room.hostId === playerId);
  const myPlayer = room?.players.find((p) => p.id === playerId);
  const teamA = room?.players.filter((p) => p.team === 'A') ?? [];
  const teamB = room?.players.filter((p) => p.team === 'B') ?? [];

  const handleCopyCode = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    multiplayerClient.send({ type: 'chat_message', text: chatText.trim() });
    setChatText('');
  };

  return (
    <div className="modal-backdrop">
      <div
        className="hub-panel"
        style={{
          maxWidth: 820,
          width: '94vw',
          maxHeight: '88vh',
          overflowY: 'auto',
          border: '1px solid rgba(56, 189, 248, 0.45)',
        }}
      >
        <div className="hub-header" style={{ marginBottom: 14 }}>
          <div>
            <h2 className="hub-title">
              <Globe size={22} color="#38bdf8" /> Multijoueur Temps Réel (1v1 &amp; Équipe 4v4)
            </h2>
            <p className="hub-subtitle">
              Créez un salon, rejoignez vos amis par code ou lancez une partie rapide en ligne.
            </p>
          </div>
          <button className="btn" onClick={onClose}>
            <X size={16} /> Fermer
          </button>
        </div>

        {connectionError && (
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.16)',
              border: '1px solid rgba(239, 68, 68, 0.45)',
              color: '#fca5a5',
              padding: '10px 14px',
              borderRadius: 10,
              fontSize: '0.86rem',
              marginBottom: 14,
            }}
          >
            {connectionError}
          </div>
        )}

        {!room ? (
          <div style={{ display: 'grid', gap: 16 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                className={`btn ${mode === '1v1' ? 'btn-active' : ''}`}
                onClick={() => setMode('1v1')}
              >
                <Swords size={16} /> Duel 1v1 Classé
              </button>
              <button
                className={`btn ${mode === '4v4' ? 'btn-active' : ''}`}
                onClick={() => setMode('4v4')}
              >
                <Users size={16} /> Équipe 4v4 Temps Réel
              </button>
            </div>

            <div className="hub-grid">
              <div className="hub-card">
                <div style={{ fontWeight: 800, color: '#fde047', marginBottom: 6 }}>
                  Matchmaking Rapide ({mode.toUpperCase()})
                </div>
                <p style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: 14 }}>
                  Rejoignez automatiquement un salon ouvert ou créez-en un instantanément.
                </p>
                <button
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  onClick={() =>
                    onConnectAndAction(() =>
                      multiplayerClient.send({
                        type: 'quick_match',
                        mode,
                        player: { name: profile.username, elo: profile.elo },
                      })
                    )
                  }
                >
                  <Wifi size={16} /> Partie Rapide {mode.toUpperCase()}
                </button>
              </div>

              <div className="hub-card">
                <div style={{ fontWeight: 800, color: '#38bdf8', marginBottom: 6 }}>
                  Créer un Salon Privé
                </div>
                <p style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: 14 }}>
                  Obtenez un code à 6 caractères à partager avec votre équipe.
                </p>
                <button
                  className="btn"
                  style={{ width: '100%' }}
                  onClick={() =>
                    onConnectAndAction(() =>
                      multiplayerClient.send({
                        type: 'create_room',
                        mode,
                        player: { name: profile.username, elo: profile.elo },
                      })
                    )
                  }
                >
                  <Play size={16} /> Créer un Salon {mode.toUpperCase()}
                </button>
              </div>

              <div className="hub-card">
                <div style={{ fontWeight: 800, color: '#e879f9', marginBottom: 6 }}>
                  Rejoindre avec un Code
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <input
                    className="input-field"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="EX: MAES42"
                    maxLength={8}
                    style={{ textTransform: 'uppercase', letterSpacing: '0.12em' }}
                  />
                  <button
                    className="btn btn-primary"
                    disabled={joinCode.trim().length < 4}
                    onClick={() =>
                      onConnectAndAction(() =>
                        multiplayerClient.send({
                          type: 'join_room',
                          code: joinCode.trim(),
                          player: { name: profile.username, elo: profile.elo },
                        })
                      )
                    }
                  >
                    Rejoindre
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            <div
              className="hub-card"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  SALON {room.mode.toUpperCase()} • {room.status === 'playing' ? 'EN COURS' : 'EN ATTENTE'}
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#fde047', letterSpacing: '0.12em' }}>
                  {room.code}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn" onClick={handleCopyCode}>
                  <Copy size={15} /> {copied ? 'Copié !' : 'Copier le code'}
                </button>
                {room.status === 'waiting' && (
                  <>
                    <button
                      className="btn"
                      onClick={() => multiplayerClient.send({ type: 'switch_team' })}
                    >
                      <ArrowLeftRight size={15} /> Changer d’équipe
                    </button>
                    <button
                      className={`btn ${myPlayer?.ready ? 'btn-active' : ''}`}
                      onClick={() => multiplayerClient.send({ type: 'toggle_ready' })}
                    >
                      <CheckCircle2 size={15} /> {myPlayer?.ready ? 'Prêt ✓' : 'Se mettre Prêt'}
                    </button>
                  </>
                )}
                <button
                  className="btn"
                  onClick={() => multiplayerClient.send({ type: 'leave_room' })}
                >
                  Quitter le salon
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="hub-card" style={{ borderColor: 'rgba(56, 189, 248, 0.5)' }}>
                <div style={{ fontWeight: 800, color: '#38bdf8', marginBottom: 8 }}>
                  Équipe A ({teamA.length}/{room.maxPerTeam}) • {room.teamAScore} PTS
                </div>
                {teamA.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '6px 8px',
                      borderRadius: 8,
                      background: p.id === playerId ? 'rgba(56,189,248,0.16)' : 'rgba(15,23,42,0.55)',
                      marginBottom: 6,
                      fontSize: '0.84rem',
                    }}
                  >
                    <span>
                      {p.name} {p.id === room.hostId ? '👑' : ''}
                    </span>
                    <span style={{ color: p.ready ? '#4ade80' : '#94a3b8' }}>
                      {p.elo} ELO • {p.ready ? 'Prêt' : '...'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="hub-card" style={{ borderColor: 'rgba(244, 63, 94, 0.5)' }}>
                <div style={{ fontWeight: 800, color: '#fb7185', marginBottom: 8 }}>
                  Équipe B ({teamB.length}/{room.maxPerTeam}) • {room.teamBScore} PTS
                </div>
                {teamB.length === 0 ? (
                  <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                    En attente d’adversaires…
                  </div>
                ) : (
                  teamB.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '6px 8px',
                        borderRadius: 8,
                        background: p.id === playerId ? 'rgba(244,63,94,0.16)' : 'rgba(15,23,42,0.55)',
                        marginBottom: 6,
                        fontSize: '0.84rem',
                      }}
                    >
                      <span>
                        {p.name} {p.id === room.hostId ? '👑' : ''}
                      </span>
                      <span style={{ color: p.ready ? '#4ade80' : '#94a3b8' }}>
                        {p.elo} ELO • {p.ready ? 'Prêt' : '...'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {isHost && room.status === 'waiting' && (
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button
                  className="btn"
                  onClick={() => multiplayerClient.send({ type: 'fill_bots_and_start' })}
                >
                  <Bot size={16} /> Compléter avec l’IA &amp; Lancer
                </button>
                <button
                  className="btn btn-primary"
                  disabled={teamA.length === 0 || teamB.length === 0}
                  onClick={() => multiplayerClient.send({ type: 'start_match' })}
                >
                  <Swords size={16} /> Lancer le Match
                </button>
              </div>
            )}

            <div className="hub-card">
              <div style={{ fontWeight: 700, fontSize: '0.86rem', marginBottom: 8 }}>
                Chat du Salon en Temps Réel
              </div>
              <div
                style={{
                  maxHeight: 130,
                  overflowY: 'auto',
                  display: 'grid',
                  gap: 4,
                  marginBottom: 10,
                  fontSize: '0.8rem',
                }}
              >
                {room.chat.map((c) => (
                  <div key={c.id} style={{ color: c.sender === 'Système' ? '#94a3b8' : '#e2e8f0' }}>
                    <strong style={{ color: '#fde047' }}>{c.sender} :</strong> {c.text}
                  </div>
                ))}
              </div>
              <form onSubmit={handleSendChat} style={{ display: 'flex', gap: 8 }}>
                <input
                  className="input-field"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Écrire un message à votre équipe / au salon…"
                />
                <button type="submit" className="btn btn-primary">
                  <Send size={15} />
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
