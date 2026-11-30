import { useState } from 'react';
import { X } from 'lucide-react';
import { RARITY_CONFIG, type MaestroCard } from '../data/cards';
import { soundEngine } from '../audio/soundEngine';

interface WonPileFanModalProps {
  cards: MaestroCard[];
  onClose: () => void;
}

export function WonPileFanModal({ cards, onClose }: WonPileFanModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="won-fan-container" onClick={(e) => e.stopPropagation()}>
        <div className="hub-header" style={{ marginBottom: 16 }}>
          <div>
            <h2 className="hub-title">✨ Vos Cartes Gagnées ({cards.length})</h2>
            <p className="hub-subtitle">
              Survolez une carte pour zoomer • Cliquez dessus pour l’afficher au-dessus des autres.
            </p>
          </div>
          <button className="btn" onClick={onClose}>
            <X size={16} /> Fermer
          </button>
        </div>

        <div className="won-fan-stage">
          {cards.map((card, idx) => {
            const mid = (cards.length - 1) / 2;
            const offset = idx - mid;
            const angle = offset * Math.min(7, 48 / Math.max(1, cards.length));
            const spreadX = offset * Math.min(68, 560 / Math.max(1, cards.length));
            const arcY = Math.abs(offset) * 7;
            const isSelected = selectedId === card.id;

            return (
              <div
                key={card.id}
                className={`won-fan-card ${isSelected ? 'is-selected' : ''}`}
                style={{
                  transform: isSelected
                    ? 'translate(-50%, -24px) scale(1.48) rotate(0deg)'
                    : `translate(calc(-50% + ${spreadX}px), ${arcY}px) rotate(${angle}deg)`,
                  zIndex: isSelected ? 200 : idx + 1,
                  borderColor: RARITY_CONFIG[card.rarity].color,
                }}
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => {
                  setSelectedId(isSelected ? null : card.id);
                  soundEngine.playCardPlay(card.rarity);
                }}
              >
                <img src={card.image} alt={card.name} />
                <div className="won-fan-meta">
                  <div style={{ fontWeight: 800, fontSize: '0.78rem' }}>{card.name}</div>
                  <div
                    style={{
                      fontSize: '0.68rem',
                      color: RARITY_CONFIG[card.rarity].color,
                    }}
                  >
                    {RARITY_CONFIG[card.rarity].label} • {card.points} PTS
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
