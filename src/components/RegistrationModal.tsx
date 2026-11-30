import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, ImagePlus, Sparkles, X } from 'lucide-react';

interface RegistrationModalProps {
  initialUsername: string;
  initialAvatar?: string;
  canClose: boolean;
  onSave: (username: string, avatarDataUrl?: string) => void;
  onClose: () => void;
}

const TEMPLATE_SRC = '/cards/avatar-sorcier-template.jpg';

export function RegistrationModal({
  initialUsername,
  initialAvatar,
  canClose,
  onSave,
  onClose,
}: RegistrationModalProps) {
  const [username, setUsername] = useState(
    initialUsername === 'Maestro_Player' ? '' : initialUsername
  );
  const [faceSrc, setFaceSrc] = useState<string | null>(null);
  const [composedAvatar, setComposedAvatar] = useState<string | undefined>(initialAvatar);
  const [zoom, setZoom] = useState(1.15);
  const [offsetY, setOffsetY] = useState(0);
  const [camActive, setCamActive] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCamActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  // Compose automatiquement le visage dans l'ovale du Sorcier Maestro
  useEffect(() => {
    if (!faceSrc) return;

    const templateImg = new Image();
    const faceImg = new Image();
    let cancelled = false;

    templateImg.onload = () => {
      faceImg.onload = () => {
        if (cancelled) return;
        const w = 512;
        const h = Math.round((templateImg.height / templateImg.width) * w);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // 1. Fond : dessiner le visage centré dans la zone du visage (derrière le chapeau et la barbe)
        const cx = w * 0.505;
        const cy = h * 0.375;
        const rx = w * 0.215;
        const ry = h * 0.195;

        ctx.fillStyle = '#120a24';
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.clip();

        const scale = Math.max((rx * 2) / faceImg.width, (ry * 2) / faceImg.height) * zoom;
        const drawW = faceImg.width * scale;
        const drawH = faceImg.height * scale;
        ctx.drawImage(
          faceImg,
          cx - drawW / 2,
          cy - drawH / 2 + offsetY,
          drawW,
          drawH
        );
        ctx.restore();

        // 2. Préparer le calque Sorcier en rendant transparents tous les pixels gris/blancs du damier dans la zone visage
        const tplCanvas = document.createElement('canvas');
        tplCanvas.width = w;
        tplCanvas.height = h;
        const tCtx = tplCanvas.getContext('2d');
        if (tCtx) {
          tCtx.drawImage(templateImg, 0, 0, w, h);
          const imgData = tCtx.getImageData(0, 0, w, h);
          const d = imgData.data;

          const minX = Math.floor(w * 0.28);
          const maxX = Math.ceil(w * 0.73);
          const minY = Math.floor(h * 0.21);
          const maxY = Math.ceil(h * 0.56);

          for (let y = minY; y < maxY; y++) {
            for (let x = minX; x < maxX; x++) {
              const idx = (y * w + x) * 4;
              const r = d[idx];
              const g = d[idx + 1];
              const b = d[idx + 2];
              const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
              // Détecte les carreaux gris/blancs neutres du damier
              if (maxDiff < 14 && r > 150 && g > 150 && b > 150) {
                d[idx + 3] = 0;
              }
            }
          }
          tCtx.putImageData(imgData, 0, 0);
          // 3. Superposer le Sorcier par-dessus le visage (chapeau et barbe passent devant !)
          ctx.drawImage(tplCanvas, 0, 0);
        }

        setComposedAvatar(canvas.toDataURL('image/jpeg', 0.9));
      };
      faceImg.src = faceSrc;
    };
    templateImg.src = TEMPLATE_SRC;

    return () => {
      cancelled = true;
    };
  }, [faceSrc, zoom, offsetY]);

  const handleStartCamera = async () => {
    setCamError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 640, height: 480 },
      });
      streamRef.current = stream;
      setCamActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);
    } catch {
      setCamError("Impossible d'accéder à la caméra. Choisissez une image depuis votre appareil.");
    }
  };

  const handleCapturePhoto = () => {
    if (!videoRef.current) return;
    const v = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth || 640;
    canvas.height = v.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1); // effet miroir naturel
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    setFaceSrc(canvas.toDataURL('image/jpeg', 0.92));
    stopCamera();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFaceSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = username.trim() || 'Grand_Maestro';
    stopCamera();
    onSave(cleanName, composedAvatar);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="hub-header" style={{ marginBottom: 14 }}>
          <div>
            <h2 className="hub-title">
              <Sparkles size={20} color="#fde047" /> Inscription — Avatar Maestro
            </h2>
            <p className="hub-subtitle">
              Entrez votre pseudo et placez votre visage dans le Sorcier Maestro (affiché à gauche de l’arène).
            </p>
          </div>
          {canClose && (
            <button className="btn" onClick={() => { stopCamera(); onClose(); }}>
              <X size={16} />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="reg-layout">
          <div className="reg-controls">
            <label className="score-label" htmlFor="pseudo-input">
              Votre Pseudo de Combat
            </label>
            <input
              id="pseudo-input"
              className="hub-input"
              style={{ width: '100%', marginTop: 6, marginBottom: 16 }}
              placeholder="Ex: Maestro_Alex"
              maxLength={20}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />

            <div className="score-label" style={{ marginBottom: 8 }}>
              Ajouter votre visage
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <button type="button" className="btn btn-active" onClick={handleStartCamera}>
                <Camera size={16} /> Prendre une photo (Cam)
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus size={16} /> Choisir une image
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />
            </div>

            {camError && (
              <div style={{ color: '#fb7185', fontSize: '0.78rem', marginBottom: 10 }}>
                {camError}
              </div>
            )}

            {camActive && (
              <div className="cam-box">
                <video ref={videoRef} autoPlay playsInline muted className="cam-video" />
                <div className="cam-oval-guide" />
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ marginTop: 10 }}
                  onClick={handleCapturePhoto}
                >
                  <Camera size={16} /> Capturer mon visage
                </button>
              </div>
            )}

            {faceSrc && (
              <div className="reg-sliders">
                <label className="score-label">
                  Zoom visage ({zoom.toFixed(2)}×)
                  <input
                    type="range"
                    min="0.8"
                    max="2.2"
                    step="0.05"
                    value={zoom}
                    onChange={(e) => setZoom(parseFloat(e.target.value))}
                    style={{ width: '100%' }}
                  />
                </label>
                <label className="score-label">
                  Hauteur visage ({offsetY} px)
                  <input
                    type="range"
                    min="-60"
                    max="60"
                    step="2"
                    value={offsetY}
                    onChange={(e) => setOffsetY(parseInt(e.target.value, 10))}
                    style={{ width: '100%' }}
                  />
                </label>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center', marginTop: 16, padding: '11px 16px' }}
            >
              <Check size={17} /> Valider mon Profil & Entrer dans l’Arène
            </button>
          </div>

          <div className="reg-preview">
            <div className="score-label" style={{ marginBottom: 8 }}>
              Aperçu de votre Avatar
            </div>
            <img
              src={composedAvatar ?? TEMPLATE_SRC}
              alt="Aperçu Avatar Sorcier"
              className="avatar-preview-img"
            />
            <div style={{ fontWeight: 800, color: '#fde047', marginTop: 8 }}>
              {username.trim() || 'Grand_Maestro'}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
