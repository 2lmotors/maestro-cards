import { useState } from 'react';
import { Coins, Moon, Sun } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';

interface CoinTossModalProps {
  playerName: string;
  onComplete: (playerStarts: boolean) => void;
}

export function CoinTossModal({ playerName, onComplete }: CoinTossModalProps) {
  const [choice, setChoice] = useState<'soleil' | 'lune' | null>(null);
  const [result, setResult] = useState<'soleil' | 'lune' | null>(null);
  const [spinning, setSpinning] = useState(false);

  const handlePick = (picked: 'soleil' | 'lune') => {
    if (spinning || result) return;
    setChoice(picked);
    setSpinning(true);
    soundEngine.playFusionCinematic();

    window.setTimeout(() => {
      const outcome: 'soleil' | 'lune' = Math.random() < 0.5 ? 'soleil' : 'lune';
      setResult(outcome);
      setSpinning(false);
      const playerWon = outcome === picked;
      soundEngine.playCardPlay(playerWon ? 'inestimable' : 'rare');

      window.setTimeout(() => {
        onComplete(playerWon);
      }, 1450);
    }, 1250);
  };

  return (
    <div className="modal-backdrop">
      <div className="coin-modal-card">
        <div className="hub-title" style={{ justifyContent: 'center', marginBottom: 8 }}>
          <Coins size={24} color="#fde047" /> Pile ou Face Cosmique
        </div>
        <p className="hub-subtitle" style={{ textAlign: 'center', marginBottom: 20 }}>
          Meilleur des 5 manches (3 manches gagnantes). Choisissez une face pour savoir qui commence !
        </p>

        <div className={`cosmic-coin ${spinning ? 'is-spinning' : ''}`}>
          {result === 'lune' ? (
            <Moon size={54} color="#38bdf8" />
          ) : (
            <Sun size={54} color="#fde047" />
          )}
        </div>

        {!result ? (
          <div style={{ display: 'flex', gap: 14, justifyContent: 'center', marginTop: 22 }}>
            <button
              className="btn btn-primary"
              disabled={spinning}
              onClick={() => handlePick('soleil')}
            >
              <Sun size={18} /> Soleil (Or)
            </button>
            <button
              className="btn btn-active"
              disabled={spinning}
              onClick={() => handlePick('lune')}
            >
              <Moon size={18} /> Lune (Cosmique)
            </button>
          </div>
        ) : (
          <div style={{ textAlign: 'center', marginTop: 20 }}>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#fde047' }}>
              Résultat : {result === 'soleil' ? '☀️ SOLEIL' : '🌙 LUNE'} !
            </div>
            <div style={{ fontSize: '0.92rem', color: '#cbd5e1', marginTop: 6 }}>
              {result === choice
                ? `🏆 ${playerName} gagne le tirage et commence la partie !`
                : '🤖 L’IA Cosmique gagne le tirage et aura l’initiative !'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
