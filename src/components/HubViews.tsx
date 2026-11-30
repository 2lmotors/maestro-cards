import { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CreditCard,
  Crown,
  PackageOpen,
  Plus,
  Shield,
  ShoppingBag,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import {
  confirmCheckout,
  fetchShopOffers,
  startCheckout,
  type ShopOffer,
} from '../network/multiplayerClient';
import { MAESTRO_CARDS, RARITY_CONFIG, type MaestroCard } from '../data/cards';
import {
  getCosmicRank,
  openBoosterPack,
  saveProfile,
  xpForNextLevel,
  type PlayerProfile,
  type TeamMember,
} from '../store/playerProfile';
import { soundEngine } from '../audio/soundEngine';

interface HubViewsProps {
  activeTab: 'shop' | 'team' | 'leaderboard' | 'rules';
  profile: PlayerProfile;
  onUpdateProfile: (next: PlayerProfile) => void;
}

const PACKS = [
  {
    id: 'galactic',
    name: 'Booster Galactique',
    desc: '3 cartes • 1 Rare minimum garantie',
    cost: 250,
    count: 3,
    minRarity: 'rare' as const,
    color: '#38bdf8',
  },
  {
    id: 'stellar',
    name: 'Coffre Stellaire',
    desc: '5 cartes • 1 Épique minimum garantie',
    cost: 550,
    count: 5,
    minRarity: 'epique' as const,
    color: '#c084fc',
  },
  {
    id: 'inestimable',
    name: 'Pack Grand Maestro',
    desc: '5 cartes • 1 Légendaire ou Inestimable garantie',
    cost: 1100,
    count: 5,
    minRarity: 'inestimable' as const,
    color: '#f472b6',
  },
];

const GLOBAL_SOLO_MOCK = [
  { name: 'Astra_Vortex', elo: 2480, wins: 142, rank: 'Grand Maestro Suprême' },
  { name: 'Chrono_Sora', elo: 2290, wins: 118, rank: 'Grand Maestro Suprême' },
  { name: 'Nebula_Kael', elo: 1940, wins: 89, rank: 'Maestro Divin' },
  { name: 'Orion_Prime', elo: 1620, wins: 54, rank: 'Archimage Stellaire' },
  { name: 'Lyra_Pulse', elo: 1310, wins: 31, rank: 'Initié Cosmique' },
];

const GLOBAL_TEAM_MOCK = [
  { name: 'Les Gardiens du Quasar', members: 4, elo: 2540, wins: 96 },
  { name: 'Symphonie Stellaire', members: 4, elo: 2180, wins: 74 },
  { name: 'Ordre du Phénix', members: 3, elo: 1760, wins: 51 },
  { name: 'Nébuleuse Dorée', members: 4, elo: 1490, wins: 38 },
];

export function HubViews({ activeTab, profile, onUpdateProfile }: HubViewsProps) {
  const [openedCards, setOpenedCards] = useState<MaestroCard[] | null>(null);
  const [newTeammateName, setNewTeammateName] = useState('');
  const [lbTab, setLbTab] = useState<'solo' | 'team' | 'stats'>('solo');
  const [offers, setOffers] = useState<ShopOffer[]>([]);
  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [payLoadingId, setPayLoadingId] = useState<string | null>(null);
  const [payStatus, setPayStatus] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab !== 'shop') return;
    fetchShopOffers()
      .then((res) => {
        setOffers(res.offers);
        setStripeConfigured(res.stripeConfigured);
      })
      .catch(() => {
        setOffers([
          { id: 'starter-500', name: 'Pochée d’Éclats', shards: 500, bonus: '+0%', priceEur: 1.99, priceCents: 199, badge: 'Découverte', color: '#38bdf8' },
          { id: 'galactic-1500', name: 'Coffre Galactique', shards: 1500, bonus: '+20% offerts', priceEur: 4.99, priceCents: 499, badge: 'Populaire', color: '#c084fc' },
          { id: 'maestro-4000', name: 'Réserve du Maestro', shards: 4000, bonus: '+35% offerts', priceEur: 9.99, priceCents: 999, badge: 'Meilleure valeur', color: '#fbbf24' },
          { id: 'divin-10000', name: 'Trésor Divin', shards: 10000, bonus: '+50% offerts', priceEur: 19.99, priceCents: 1999, badge: 'Légendaire', color: '#f43f5e' },
        ]);
      });
  }, [activeTab]);

  const handlePurchaseOffer = async (offer: ShopOffer) => {
    setPayLoadingId(offer.id);
    setPayStatus(null);
    try {
      const checkout = await startCheckout(offer.id, profile.username);
      if (checkout.mode === 'stripe' && checkout.url) {
        window.location.href = checkout.url;
        return;
      }
      const confirmation = await confirmCheckout(checkout.sessionId);
      if (confirmation.ok && confirmation.shardsAdded > 0) {
        const updated: PlayerProfile = {
          ...profile,
          starShards: profile.starShards + confirmation.shardsAdded,
        };
        saveProfile(updated);
        onUpdateProfile(updated);
        soundEngine.playFusionCinematic();
        setPayStatus(
          `✅ Paiement Sandbox validé : +${confirmation.shardsAdded} Éclats d'Étoiles crédités !`
        );
      }
    } catch (err) {
      setPayStatus(
        `⚠️ ${err instanceof Error ? err.message : 'Lancez le serveur (npm run server) pour valider les paiements.'}`
      );
    } finally {
      setPayLoadingId(null);
    }
  };

  const handleBuyPack = (pack: (typeof PACKS)[number]) => {
    if (profile.starShards < pack.cost) return;
    const pulled = openBoosterPack(pack.count, pack.minRarity);
    const nextCollection = { ...profile.collection };
    pulled.forEach((c) => {
      nextCollection[c.id] = (nextCollection[c.id] ?? 0) + 1;
    });

    const updated: PlayerProfile = {
      ...profile,
      starShards: profile.starShards - pack.cost,
      collection: nextCollection,
    };
    saveProfile(updated);
    onUpdateProfile(updated);
    setOpenedCards(pulled);
    soundEngine.playFusionCinematic();
  };

  const handleAddTeammate = () => {
    const trimmed = newTeammateName.trim();
    if (!trimmed || profile.team.members.length >= 4) return;
    const roles: TeamMember['role'][] = ['Stratège', 'Attaquant', 'Gardien'];
    const member: TeamMember = {
      id: `m-${Date.now()}`,
      name: trimmed,
      role: roles[profile.team.members.length % roles.length],
      level: Math.max(1, profile.level),
      elo: 1000 + Math.floor(Math.random() * 250),
    };
    const updated: PlayerProfile = {
      ...profile,
      team: {
        ...profile.team,
        members: [...profile.team.members, member],
      },
    };
    saveProfile(updated);
    onUpdateProfile(updated);
    setNewTeammateName('');
    soundEngine.playCardPlay('rare');
  };

  const handleRemoveTeammate = (id: string) => {
    if (id === 'm1') return;
    const updated: PlayerProfile = {
      ...profile,
      team: {
        ...profile.team,
        members: profile.team.members.filter((m) => m.id !== id),
      },
    };
    saveProfile(updated);
    onUpdateProfile(updated);
  };

  const handleFreeBonusShards = () => {
    const updated: PlayerProfile = {
      ...profile,
      starShards: profile.starShards + 500,
    };
    saveProfile(updated);
    onUpdateProfile(updated);
    soundEngine.playCardPlay('legendaire');
  };

  const sortedSolo = [
    ...GLOBAL_SOLO_MOCK,
    {
      name: `${profile.username} (Vous)`,
      elo: profile.elo,
      wins: profile.stats.wins,
      rank: getCosmicRank(profile.level),
      isYou: true,
    },
  ].sort((a, b) => b.elo - a.elo);

  const sortedTeams = [
    ...GLOBAL_TEAM_MOCK,
    {
      name: `${profile.team.name} (Votre Équipe)`,
      members: profile.team.members.length,
      elo: profile.team.elo,
      wins: profile.team.wins,
      isYou: true,
    },
  ].sort((a, b) => b.elo - a.elo);

  return (
    <div className="hub-overlay">
      <div className="hub-container">
        {activeTab === 'shop' && (
          <div>
            <div className="hub-header">
              <div>
                <h2 className="hub-title">
                  <ShoppingBag size={22} color="#fde047" /> Boutique & Boosters Cosmiques
                </h2>
                <p className="hub-subtitle">
                  Ouvre des Boosters pour débloquer les cartes Inestimables et compléter ta collection.
                </p>
              </div>
              <button className="btn" onClick={handleFreeBonusShards}>
                <Sparkles size={16} color="#fde047" /> +500 Éclats (Cadeau Test)
              </button>
            </div>

            <div className="hub-grid-3">
              {PACKS.map((pack) => {
                const canAfford = profile.starShards >= pack.cost;
                return (
                  <div
                    key={pack.id}
                    className="hub-card"
                    style={{ borderColor: `${pack.color}55` }}
                  >
                    <PackageOpen size={36} color={pack.color} />
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginTop: 10 }}>
                      {pack.name}
                    </h3>
                    <p style={{ fontSize: '0.82rem', color: '#cbd5e1', margin: '8px 0 16px' }}>
                      {pack.desc}
                    </p>
                    <button
                      className={`btn ${canAfford ? 'btn-primary' : ''}`}
                      disabled={!canAfford}
                      onClick={() => handleBuyPack(pack)}
                      style={{ width: '100%', justifyContent: 'center' }}
                    >
                      Ouvrir • {pack.cost} Éclats
                    </button>
                  </div>
                );
              })}
            </div>

            {openedCards && (
              <div className="booster-reveal">
                <h3 style={{ color: '#fde047', fontWeight: 800, marginBottom: 12 }}>
                  ✨ Cartes obtenues dans votre Booster :
                </h3>
                <div className="booster-cards-row">
                  {openedCards.map((card, i) => (
                    <div
                      key={`${card.id}-${i}`}
                      className="pulled-card"
                      style={{ borderColor: RARITY_CONFIG[card.rarity].color }}
                    >
                      <img src={card.image} alt={card.name} />
                      <div className="pulled-card-info">
                        <div style={{ fontWeight: 700, fontSize: '0.8rem' }}>{card.name}</div>
                        <div
                          style={{
                            fontSize: '0.7rem',
                            color: RARITY_CONFIG[card.rarity].color,
                          }}
                        >
                          {RARITY_CONFIG[card.rarity].label} • {card.points} PTS
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ marginTop: 28 }}>
              <div className="hub-header" style={{ marginBottom: 12 }}>
                <div>
                  <h3 className="hub-title" style={{ fontSize: '1.08rem' }}>
                    <CreditCard size={19} color="#38bdf8" /> Recharger des Éclats d’Étoiles (
                    {stripeConfigured ? 'Stripe Production' : 'Mode Sandbox + Prêt pour Stripe'})
                  </h3>
                  <p className="hub-subtitle">
                    {stripeConfigured
                      ? 'Paiement sécurisé par carte via Stripe Checkout.'
                      : 'Testez vos achats instantanément en Sandbox. Ajoutez STRIPE_SECRET_KEY au serveur pour activer les vrais paiements Stripe.'}
                  </p>
                </div>
              </div>

              {payStatus && (
                <div
                  style={{
                    marginBottom: 12,
                    padding: '10px 14px',
                    borderRadius: 10,
                    background: payStatus.startsWith('✅')
                      ? 'rgba(34, 197, 94, 0.16)'
                      : 'rgba(245, 158, 11, 0.16)',
                    border: `1px solid ${payStatus.startsWith('✅') ? 'rgba(34,197,94,0.45)' : 'rgba(245,158,11,0.45)'}`,
                    fontSize: '0.85rem',
                    color: '#f8fafc',
                  }}
                >
                  {payStatus}
                </div>
              )}

              <div className="hub-grid">
                {offers.map((offer) => (
                  <div
                    key={offer.id}
                    className="hub-card"
                    style={{ borderColor: `${offer.color}66` }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 6,
                      }}
                    >
                      <span style={{ fontWeight: 800, color: offer.color }}>{offer.name}</span>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: `${offer.color}22`,
                          color: offer.color,
                          fontWeight: 700,
                        }}
                      >
                        {offer.badge}
                      </span>
                    </div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#fde047' }}>
                      +{offer.shards} Éclats
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginBottom: 12 }}>
                      {offer.bonus} • {offer.priceEur.toFixed(2).replace('.', ',')} €
                    </div>
                    <button
                      className="btn btn-primary"
                      style={{ width: '100%', justifyContent: 'center' }}
                      disabled={payLoadingId === offer.id}
                      onClick={() => handlePurchaseOffer(offer)}
                    >
                      <CreditCard size={15} />{' '}
                      {payLoadingId === offer.id
                        ? 'Validation…'
                        : `${stripeConfigured ? 'Payer' : 'Tester (Sandbox)'} • ${offer.priceEur
                            .toFixed(2)
                            .replace('.', ',')} €`}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'team' && (
          <div>
            <div className="hub-header">
              <div>
                <h2 className="hub-title">
                  <Users size={22} color="#38bdf8" /> Équipe (4 Max) & Collection
                </h2>
                <p className="hub-subtitle">
                  Équipe : <strong>{profile.team.name}</strong> • ELO Équipe :{' '}
                  <strong style={{ color: '#fde047' }}>{profile.team.elo}</strong> •{' '}
                  {profile.team.members.length}/4 Membres
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="hub-input"
                  placeholder="Pseudo du coéquipier..."
                  value={newTeammateName}
                  onChange={(e) => setNewTeammateName(e.target.value)}
                  disabled={profile.team.members.length >= 4}
                />
                <button
                  className="btn btn-primary"
                  disabled={profile.team.members.length >= 4 || !newTeammateName.trim()}
                  onClick={handleAddTeammate}
                >
                  <Plus size={16} /> Ajouter (Max 4)
                </button>
              </div>
            </div>

            <div className="hub-grid-4" style={{ marginBottom: 24 }}>
              {profile.team.members.map((m) => (
                <div key={m.id} className="hub-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Shield size={20} color="#38bdf8" />
                    {m.id !== 'm1' && (
                      <button
                        className="btn"
                        style={{ padding: '4px 8px' }}
                        onClick={() => handleRemoveTeammate(m.id)}
                      >
                        <Trash2 size={14} color="#fb7185" />
                      </button>
                    )}
                  </div>
                  <div style={{ fontWeight: 800, marginTop: 8 }}>{m.name}</div>
                  <div style={{ fontSize: '0.75rem', color: '#c084fc' }}>{m.role}</div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 6 }}>
                    Niv. {m.level} • {m.elo} ELO
                  </div>
                </div>
              ))}
            </div>

            <h3 style={{ fontWeight: 800, marginBottom: 12 }}>
              Ma Collection ({Object.keys(profile.collection).length} / {MAESTRO_CARDS.length} modèles)
            </h3>
            <div className="collection-grid">
              {MAESTRO_CARDS.map((card) => {
                const qty = profile.collection[card.id] ?? 0;
                return (
                  <div
                    key={card.id}
                    className={`pulled-card ${qty === 0 ? 'locked' : ''}`}
                    style={{ borderColor: RARITY_CONFIG[card.rarity].color }}
                  >
                    <img src={card.image} alt={card.name} />
                    <div className="pulled-card-info">
                      <div style={{ fontWeight: 700, fontSize: '0.76rem' }}>{card.name}</div>
                      <div style={{ fontSize: '0.68rem', color: RARITY_CONFIG[card.rarity].color }}>
                        {qty > 0 ? `Possédée ×${qty}` : 'Non débloquée'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'leaderboard' && (
          <div>
            <div className="hub-header">
              <div>
                <h2 className="hub-title">
                  <Trophy size={22} color="#fde047" /> Classements Mondiaux & Statistiques
                </h2>
                <p className="hub-subtitle">
                  Rang actuel : <strong style={{ color: '#fde047' }}>{getCosmicRank(profile.level)}</strong>{' '}
                  • Niveau {profile.level} ({profile.xp}/{xpForNextLevel(profile.level)} XP)
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className={`btn ${lbTab === 'solo' ? 'btn-active' : ''}`}
                  onClick={() => setLbTab('solo')}
                >
                  <Crown size={15} /> Mondial Solo
                </button>
                <button
                  className={`btn ${lbTab === 'team' ? 'btn-active' : ''}`}
                  onClick={() => setLbTab('team')}
                >
                  <Users size={15} /> Équipes (4v4)
                </button>
                <button
                  className={`btn ${lbTab === 'stats' ? 'btn-active' : ''}`}
                  onClick={() => setLbTab('stats')}
                >
                  <Award size={15} /> Mes Stats
                </button>
              </div>
            </div>

            {lbTab === 'solo' && (
              <div className="lb-table">
                {sortedSolo.map((row, idx) => (
                  <div
                    key={row.name}
                    className={`lb-row ${'isYou' in row && row.isYou ? 'lb-you' : ''}`}
                  >
                    <span className="lb-rank">#{idx + 1}</span>
                    <span style={{ flex: 1, fontWeight: 700 }}>{row.name}</span>
                    <span style={{ color: '#c084fc', fontSize: '0.8rem', width: 190 }}>{row.rank}</span>
                    <span style={{ color: '#94a3b8', fontSize: '0.82rem', width: 100 }}>
                      {row.wins} V
                    </span>
                    <span style={{ color: '#fde047', fontWeight: 800, width: 90, textAlign: 'right' }}>
                      {row.elo} ELO
                    </span>
                  </div>
                ))}
              </div>
            )}

            {lbTab === 'team' && (
              <div className="lb-table">
                {sortedTeams.map((row, idx) => (
                  <div
                    key={row.name}
                    className={`lb-row ${'isYou' in row && row.isYou ? 'lb-you' : ''}`}
                  >
                    <span className="lb-rank">#{idx + 1}</span>
                    <span style={{ flex: 1, fontWeight: 700 }}>{row.name}</span>
                    <span style={{ color: '#38bdf8', fontSize: '0.8rem', width: 120 }}>
                      {row.members}/4 Joueurs
                    </span>
                    <span style={{ color: '#94a3b8', fontSize: '0.82rem', width: 100 }}>
                      {row.wins} V
                    </span>
                    <span style={{ color: '#fde047', fontWeight: 800, width: 90, textAlign: 'right' }}>
                      {row.elo} ELO
                    </span>
                  </div>
                ))}
              </div>
            )}

            {lbTab === 'stats' && (
              <div className="hub-grid-3">
                <div className="hub-card">
                  <div className="score-label">Parties Jouées</div>
                  <div className="score-value score-player">{profile.stats.gamesPlayed}</div>
                </div>
                <div className="hub-card">
                  <div className="score-label">Victoires / Défaites</div>
                  <div className="score-value" style={{ color: '#34d399' }}>
                    {profile.stats.wins} V / {profile.stats.losses} D
                  </div>
                </div>
                <div className="hub-card">
                  <div className="score-label">Meilleur Score</div>
                  <div className="score-value" style={{ color: '#fde047' }}>
                    {profile.stats.bestScore} PTS
                  </div>
                </div>
                <div className="hub-card">
                  <div className="score-label">Points Maestro Cumulés</div>
                  <div className="score-value">{profile.stats.totalPointsEarned}</div>
                </div>
                <div className="hub-card">
                  <div className="score-label">Fusions Cosmiques</div>
                  <div className="score-value" style={{ color: '#e879f9' }}>
                    {profile.stats.fusionsTriggered}
                  </div>
                </div>
                <div className="hub-card">
                  <div className="score-label">Stats Collectives Équipe</div>
                  <div className="score-value" style={{ color: '#38bdf8' }}>
                    {profile.team.wins} V / {profile.team.losses} D
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'rules' && (
          <div>
            <div className="hub-header">
              <div>
                <h2 className="hub-title">
                  <BookOpen size={22} color="#fde047" /> Règles Officielles &amp; Valeurs des Cartes
                </h2>
                <p className="hub-subtitle">
                  Guide complet de Maestro Cards : déroulement des duels, pouvoirs et barème officiel des cartes.
                </p>
              </div>
            </div>

            <div className="hub-grid" style={{ marginBottom: 22 }}>
              <div className="hub-card">
                <div style={{ fontWeight: 800, color: '#fde047', marginBottom: 6 }}>
                  1. Objectif &amp; Manches
                </div>
                <p style={{ fontSize: '0.84rem', color: '#cbd5e1', lineHeight: 1.5, margin: 0 }}>
                  Le duel se joue au <strong>meilleur des 5 manches</strong> (3 manches gagnées) ou en
                  atteignant <strong>10 000 PTS</strong>. Un lancer de <strong>Pile ou Face</strong> désigne
                  qui commence chaque manche.
                </p>
              </div>

              <div className="hub-card">
                <div style={{ fontWeight: 800, color: '#38bdf8', marginBottom: 6 }}>
                  2. Règle d’Or : 2 + 3 = 5 Cartes Max
                </div>
                <p style={{ fontSize: '0.84rem', color: '#cbd5e1', lineHeight: 1.5, margin: 0 }}>
                  Vous disposez de <strong>2 emplacements en Main</strong> et <strong>3 emplacements sur le Terrain</strong>{' '}
                  (5 cartes maximum au total). Chaque carte gagnée au combat rejoint votre pile de victoire.
                </p>
              </div>

              <div className="hub-card">
                <div style={{ fontWeight: 800, color: '#e879f9', marginBottom: 6 }}>
                  3. Sorcier Maestro 00 &amp; Combats
                </div>
                <p style={{ fontSize: '0.84rem', color: '#cbd5e1', lineHeight: 1.5, margin: 0 }}>
                  <strong>Sorcier Maestro 00</strong> transforme 1 carte Commune de votre main en{' '}
                  <strong>Rare (+250 PTS)</strong>. Les faiblesses élémentaires accordent{' '}
                  <strong>+350 PTS</strong> en attaque, et 4 Poussières d’Étoile déclenchent la{' '}
                  <strong>Fusion Cosmique</strong>.
                </p>
              </div>
            </div>

            <h3 style={{ margin: '10px 0 6px', fontSize: '1.02rem', color: '#e2e8f0' }}>
              Les 15 Cartes Communes Musicales &amp; Leurs Valeurs
            </h3>
            <p className="hub-subtitle" style={{ marginBottom: 12 }}>
              Valeurs officielles comprises entre <strong>100 PTS</strong> et <strong>300 PTS</strong>.
            </p>

            <div className="collection-grid" style={{ marginBottom: 24 }}>
              {MAESTRO_CARDS.filter(
                (c) =>
                  c.image.includes('/cards/commune-') &&
                  !c.image.includes('/cards/commune-orbite-')
              ).map((card) => (
                <div
                  key={card.id}
                  className="col-card"
                  style={{ borderColor: `${RARITY_CONFIG[card.rarity].color}88` }}
                >
                  <img src={card.image} alt={card.name} className="col-thumb" />
                  <div className="col-name">{card.name}</div>
                  <div className="col-meta" style={{ color: '#e2e8f0', fontWeight: 700 }}>
                    Commune • {card.points} PTS
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: 2 }}>
                    {card.powerName}
                  </div>
                </div>
              ))}
            </div>

            <h3 style={{ margin: '10px 0 6px', fontSize: '1.02rem', color: '#e2e8f0' }}>
              Les 20 Cartes Communes Orbite &amp; Satellite &amp; Leurs Valeurs
            </h3>
            <p className="hub-subtitle" style={{ marginBottom: 12 }}>
              Valeurs officielles comprises entre <strong>100 PTS</strong> et <strong>300 PTS</strong>.
            </p>

            <div className="collection-grid" style={{ marginBottom: 24 }}>
              {MAESTRO_CARDS.filter((c) => c.image.includes('/cards/commune-orbite-')).map(
                (card) => (
                  <div
                    key={card.id}
                    className="col-card"
                    style={{ borderColor: `${RARITY_CONFIG[card.rarity].color}88` }}
                  >
                    <img src={card.image} alt={card.name} className="col-thumb" />
                    <div className="col-name">{card.name}</div>
                    <div className="col-meta" style={{ color: '#e2e8f0', fontWeight: 700 }}>
                      Commune • {card.points} PTS
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: 2 }}>
                      {card.powerName}
                    </div>
                  </div>
                )
              )}
            </div>

            <h3 style={{ margin: '10px 0 10px', fontSize: '1.02rem', color: '#e2e8f0' }}>
              Autres Cartes du Jeu par Rareté
            </h3>
            <div className="lb-table">
              {MAESTRO_CARDS.filter((c) => !c.image.includes('/cards/commune-')).map((card) => (
                <div key={card.id} className="lb-row">
                  <span style={{ flex: 1, fontWeight: 700 }}>{card.name}</span>
                  <span
                    style={{
                      color: RARITY_CONFIG[card.rarity].color,
                      fontSize: '0.82rem',
                      width: 130,
                      fontWeight: 700,
                    }}
                  >
                    {RARITY_CONFIG[card.rarity].label}
                  </span>
                  <span style={{ color: '#94a3b8', fontSize: '0.8rem', flex: 1.5 }}>
                    {card.powerName} — {card.powerDescription}
                  </span>
                  <span style={{ color: '#fde047', fontWeight: 800, width: 95, textAlign: 'right' }}>
                    {card.points} PTS
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
