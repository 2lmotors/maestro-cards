export type CardRarity =
  | 'commune'
  | 'rare'
  | 'epique'
  | 'legendaire'
  | 'inestimable'
  | 'chef';

export type CardElement = 'doré' | 'bleu' | 'feu' | 'cosmique' | 'argent';

export interface MaestroCard {
  id: string;
  name: string;
  rarity: CardRarity;
  element: CardElement;
  points: number;
  powerName: string;
  powerDescription: string;
  weakness?: string;
  image: string;
  accentColor: string;
  holoIntensity: number;
}

export const CARD_BACK_IMAGE = '/cards/dos-maestro-officiel.jpg';

export const RARITY_CONFIG: Record<
  CardRarity,
  { label: string; color: string; glow: string; holo: number }
> = {
  commune: {
    label: 'Commune',
    color: '#cbd5e1',
    glow: '#94a3b8',
    holo: 0.18,
  },
  rare: {
    label: 'Rare',
    color: '#38bdf8',
    glow: '#0284c7',
    holo: 0.42,
  },
  epique: {
    label: 'Épique',
    color: '#c084fc',
    glow: '#9333ea',
    holo: 0.68,
  },
  legendaire: {
    label: 'Légendaire',
    color: '#fbbf24',
    glow: '#d97706',
    holo: 0.85,
  },
  inestimable: {
    label: 'Inestimable',
    color: '#f472b6',
    glow: '#ec4899',
    holo: 1.25,
  },
  chef: {
    label: 'Sorcier Chef',
    color: '#fcd34d',
    glow: '#f59e0b',
    holo: 0.95,
  },
};

export const MAESTRO_CARDS: MaestroCard[] = [
  // CARTE 00 - CHEF
  {
    id: 'sorcier-maestro',
    name: 'Le Sorcier Maestro',
    rarity: 'chef',
    element: 'doré',
    points: 700,
    powerName: 'Magie du Maître',
    powerDescription:
      'Protecteur du joueur. Transforme 1 carte Commune en carte Rare (+250 pts). Si détruit : -500 pts.',
    image: '/cards/magicien.jpg',
    accentColor: '#fbbf24',
    holoIntensity: 0.95,
  },

  // LES 4 INESTIMABLES
  {
    id: 'maestro-divin',
    name: 'Maestro Divin',
    rarity: 'inestimable',
    element: 'doré',
    points: 800,
    powerName: 'Chant Divin',
    powerDescription:
      'Tous vos alliés gagnent +200 points pendant 1 tour. Faiblesse : Diamant Cosmique.',
    weakness: 'diamant-cosmique',
    image: '/cards/maestro divin.jpg',
    accentColor: '#fde047',
    holoIntensity: 1.25,
  },
  {
    id: 'diamant-cosmique',
    name: 'Diamant Cosmique',
    rarity: 'inestimable',
    element: 'bleu',
    points: 900,
    powerName: 'Bouclier Diamant',
    powerDescription:
      'Bloque 1 attaque totale, la carte ne peut pas être détruite ce tour. Faiblesse : Phénix Stellaire.',
    weakness: 'phenix-stellaire',
    image: '/cards/diamant cosmique.jpg',
    accentColor: '#38bdf8',
    holoIntensity: 1.25,
  },
  {
    id: 'phenix-stellaire',
    name: 'Phénix Stellaire',
    rarity: 'inestimable',
    element: 'feu',
    points: 850,
    powerName: 'Renaissance de Feu',
    powerDescription:
      'Si détruite, revient sur le terrain avec +300 points. Faiblesse : Maestro Divin.',
    weakness: 'maestro-divin',
    image: '/cards/phénix stellaire.jpg',
    accentColor: '#fb7185',
    holoIntensity: 1.25,
  },
  {
    id: 'poussiere-cosmique-fusion',
    name: 'Fusion : Poussière Cosmique',
    rarity: 'inestimable',
    element: 'cosmique',
    points: 1500,
    powerName: 'Désintégration Cosmique',
    powerDescription:
      'Détruit la carte adverse ciblée, +1000 points bonus et vous piochez 2 cartes. Indestructible.',
    image: '/cards/maestro ultime.jpg',
    accentColor: '#e879f9',
    holoIntensity: 1.4,
  },

  // LÉGENDAIRES & ÉPIQUES
  {
    id: 'big-bang',
    name: 'Big Bang Originel',
    rarity: 'legendaire',
    element: 'feu',
    points: 780,
    powerName: 'Onde Primordiale',
    powerDescription: 'Inflige +200 points de bonus lors de son invocation.',
    image: '/cards/big bang.jpg',
    accentColor: '#f97316',
    holoIntensity: 0.85,
  },
  {
    id: 'galaxie-or',
    name: "Galaxie d'Or",
    rarity: 'legendaire',
    element: 'doré',
    points: 750,
    powerName: 'Symphonie Dorée',
    powerDescription: 'Augmente votre score Maestro de +150 points immédiatement.',
    image: "/cards/galaxie d'or.jpg",
    accentColor: '#facc15',
    holoIntensity: 0.85,
  },
  {
    id: 'trou-noir',
    name: 'Trou Noir',
    rarity: 'epique',
    element: 'cosmique',
    points: 720,
    powerName: 'Singularité',
    powerDescription: 'Aspire 150 points de la carte adverse lors du duel.',
    image: '/cards/trou noir.jpg',
    accentColor: '#a855f7',
    holoIntensity: 0.68,
  },
  {
    id: 'quasar',
    name: 'Quasar Pulsant',
    rarity: 'epique',
    element: 'bleu',
    points: 680,
    powerName: 'Rayon Gamma',
    powerDescription: 'Peut détruire une carte Rare sans subir de contre-attaque.',
    image: '/cards/quasar.jpg',
    accentColor: '#60a5fa',
    holoIntensity: 0.68,
  },
  {
    id: 'tempete-solaire',
    name: 'Tempête Solaire',
    rarity: 'epique',
    element: 'feu',
    points: 650,
    powerName: 'Éruption Stellaire',
    powerDescription: 'Ajoute +100 points à votre prochaine attaque.',
    image: '/cards/tempête solaire.jpg',
    accentColor: '#fb923c',
    holoIntensity: 0.68,
  },
  {
    id: 'aurore-cosmique',
    name: 'Aurore Cosmique',
    rarity: 'epique',
    element: 'cosmique',
    points: 620,
    powerName: 'Voile Spectral',
    powerDescription: 'Soigne votre score de +120 points Maestro.',
    image: '/cards/aurore cosmique.jpg',
    accentColor: '#34d399',
    holoIntensity: 0.68,
  },

  // RARES
  {
    id: 'etoile-filante',
    name: 'Étoile Filante',
    rarity: 'rare',
    element: 'bleu',
    points: 520,
    powerName: 'Vœu Stellaire',
    powerDescription: 'Vous permet de piocher 1 carte supplémentaire.',
    image: '/cards/étoile filante.jpg',
    accentColor: '#38bdf8',
    holoIntensity: 0.42,
  },
  {
    id: 'lune-bleue',
    name: 'Lune Bleue',
    rarity: 'rare',
    element: 'bleu',
    points: 480,
    powerName: 'Mélodie Lunaire',
    powerDescription: 'Réduit de 100 points la carte adverse ciblée.',
    image: '/cards/lune bleu.jpg',
    accentColor: '#818cf8',
    holoIntensity: 0.42,
  },
  {
    id: 'comete',
    name: 'Comète Astrale',
    rarity: 'rare',
    element: 'bleu',
    points: 450,
    powerName: 'Traînée Glacée',
    powerDescription: 'Frappe rapide : +50 points en attaque directe.',
    image: '/cards/comète.jpg',
    accentColor: '#22d3ee',
    holoIntensity: 0.42,
  },
  {
    id: 'nebuleuse',
    name: 'Nébuleuse Enchantée',
    rarity: 'rare',
    element: 'cosmique',
    points: 430,
    powerName: 'Brume d’Étoiles',
    powerDescription: 'Protège vos cartes Communes ce tour.',
    image: '/cards/nébuleuse.jpg',
    accentColor: '#c084fc',
    holoIntensity: 0.42,
  },
  {
    id: 'eclipse',
    name: 'Éclipse Totale',
    rarity: 'rare',
    element: 'doré',
    points: 500,
    powerName: 'Ombre Dorée',
    powerDescription: 'Annule le bonus élémentaire adverse ce tour.',
    image: '/cards/eclipse.jpg',
    accentColor: '#f59e0b',
    holoIntensity: 0.42,
  },

  // COMMUNES
  {
    id: 'asteroide-mini',
    name: 'Astéroïde Mini',
    rarity: 'commune',
    element: 'argent',
    points: 250,
    powerName: 'Impact Simple',
    powerDescription: 'Carte de base fiable pour accumuler des points Maestro.',
    image: '/cards/astéroïde mini.jpg',
    accentColor: '#94a3b8',
    holoIntensity: 0.18,
  },
  {
    id: 'poussiere-solaire',
    name: 'Poussière Solaire',
    rarity: 'commune',
    element: 'argent',
    points: 220,
    powerName: 'Éclat Doré',
    powerDescription: 'Tout ce qui est poussière redevient étoile.',
    image: '/cards/poussière solaire.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.18,
  },
  {
    id: 'fusee-mini',
    name: 'Fusée Mini',
    rarity: 'commune',
    element: 'argent',
    points: 280,
    powerName: 'Propulsion',
    powerDescription: 'Décollage rapide sur l’arène galactique.',
    image: '/cards/fusée mini.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.18,
  },
  {
    id: 'telescope',
    name: 'Télescope Astral',
    rarity: 'commune',
    element: 'argent',
    points: 200,
    powerName: 'Vision Cosmique',
    powerDescription: 'Révèle les mystères de la galaxie.',
    image: '/cards/télescope.jpg',
    accentColor: '#94a3b8',
    holoIntensity: 0.18,
  },
  {
    id: 'meteorite',
    name: 'Météorite',
    rarity: 'commune',
    element: 'argent',
    points: 300,
    powerName: 'Chute Céleste',
    powerDescription: 'Frappe solide de 300 points.',
    image: '/cards/météorite.jpg',
    accentColor: '#94a3b8',
    holoIntensity: 0.18,
  },

  // 15 CARTES SUPPLÉMENTAIRES POUR UN DECK DE 35 CARTES UNIQUES
  {
    id: 'anneau-saturne',
    name: 'Anneau de Saturne',
    rarity: 'legendaire',
    element: 'doré',
    points: 740,
    powerName: 'Orbite Dorée',
    powerDescription: 'Rayonnement gravitationnel puissant.',
    image: '/cards/anneau de saturne.jpg',
    accentColor: '#fbbf24',
    holoIntensity: 0.85,
  },
  {
    id: 'asteroide-geant',
    name: 'Astéroïde Géant',
    rarity: 'epique',
    element: 'feu',
    points: 670,
    powerName: 'Impact Titanesque',
    powerDescription: 'Écrase la défense ennemie par sa masse.',
    image: '/cards/astéroïde géant.jpg',
    accentColor: '#f97316',
    holoIntensity: 0.68,
  },
  {
    id: 'trou-de-ver',
    name: 'Trou de Ver',
    rarity: 'epique',
    element: 'cosmique',
    points: 700,
    powerName: 'Portail Quantique',
    powerDescription: 'Traverse les dimensions galactiques.',
    image: '/cards/trou de ver.jpg',
    accentColor: '#a855f7',
    holoIntensity: 0.68,
  },
  {
    id: 'solare',
    name: 'Solare Suprême',
    rarity: 'legendaire',
    element: 'feu',
    points: 760,
    powerName: 'Couronne Solaire',
    powerDescription: 'Brille d’une énergie stellaire intense.',
    image: '/cards/solare.jpg',
    accentColor: '#f59e0b',
    holoIntensity: 0.85,
  },
  {
    id: 'voie-lactee',
    name: 'Voie Lactée',
    rarity: 'legendaire',
    element: 'cosmique',
    points: 790,
    powerName: 'Bras Spiraux',
    powerDescription: 'Puissance de toute une galaxie.',
    image: '/cards/voie lactée.jpg',
    accentColor: '#c084fc',
    holoIntensity: 0.85,
  },
  {
    id: 'ciel-etoile',
    name: 'Ciel Étoilé',
    rarity: 'rare',
    element: 'bleu',
    points: 460,
    powerName: 'Constellation',
    powerDescription: 'Harmonie nocturne des étoiles.',
    image: '/cards/ciel étoilé.jpg',
    accentColor: '#38bdf8',
    holoIntensity: 0.42,
  },
  {
    id: 'planete-geante',
    name: 'Planète Géante',
    rarity: 'epique',
    element: 'bleu',
    points: 640,
    powerName: 'Gravité Lourde',
    powerDescription: 'Domine l’orbite centrale.',
    image: '/cards/planéte géante.jpg',
    accentColor: '#60a5fa',
    holoIntensity: 0.68,
  },
  {
    id: 'planete-rouge',
    name: 'Planète Rouge',
    rarity: 'rare',
    element: 'feu',
    points: 490,
    powerName: 'Sable Martien',
    powerDescription: 'Tempête de poussière rouge.',
    image: '/cards/planéte rouge.jpg',
    accentColor: '#fb7185',
    holoIntensity: 0.42,
  },
  {
    id: 'pluie-etoiles',
    name: "Pluie d'Étoiles",
    rarity: 'rare',
    element: 'doré',
    points: 510,
    powerName: 'Averse Céleste',
    powerDescription: 'Illumine tout le terrain bleu.',
    image: '/cards/pluie d\'étoiles.jpg',
    accentColor: '#fde047',
    holoIntensity: 0.42,
  },
  {
    id: 'pluie-meteorites',
    name: 'Pluie de Météorites',
    rarity: 'epique',
    element: 'feu',
    points: 660,
    powerName: 'Barrage Spatial',
    powerDescription: 'Bombarde la zone adverse.',
    image: '/cards/pluie de météorites.jpg',
    accentColor: '#fb923c',
    holoIntensity: 0.68,
  },
  {
    id: 'lune-croissante',
    name: 'Lune Croissante',
    rarity: 'commune',
    element: 'argent',
    points: 270,
    powerName: 'Reflet Lunaire',
    powerDescription: 'Éclat argenté croissant.',
    image: '/cards/lune croissante.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.18,
  },
  {
    id: 'nuage-etoiles',
    name: "Nuage d'Étoiles",
    rarity: 'commune',
    element: 'argent',
    points: 240,
    powerName: 'Poussière Stellaire',
    powerDescription: 'Berceau de jeunes étoiles.',
    image: '/cards/nuage d\'étoiles.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.18,
  },
  {
    id: 'petite-comete',
    name: 'Petite Comète',
    rarity: 'commune',
    element: 'argent',
    points: 260,
    powerName: 'Passage Rapide',
    powerDescription: 'Fend le vide spatial.',
    image: '/cards/petite comète.jpg',
    accentColor: '#94a3b8',
    holoIntensity: 0.18,
  },
  {
    id: 'petite-galaxie',
    name: 'Petite Galaxie',
    rarity: 'rare',
    element: 'cosmique',
    points: 440,
    powerName: 'Noyau Spiral',
    powerDescription: 'Une galaxie en devenir.',
    image: '/cards/petite galaxie.jpg',
    accentColor: '#c084fc',
    holoIntensity: 0.42,
  },
  {
    id: 'satellite',
    name: 'Satellite Astral',
    rarity: 'commune',
    element: 'argent',
    points: 230,
    powerName: 'Signal Orbital',
    powerDescription: 'Relais de détection cosmique.',
    image: '/cards/satellite.jpg',
    accentColor: '#94a3b8',
    holoIntensity: 0.18,
  },

  // 15 CARTES COMMUNES MUSICALES OFFICIELLES
  {
    id: 'note-de-musique',
    name: 'Note de Musique',
    rarity: 'commune',
    element: 'argent',
    points: 100,
    powerName: 'Impulsion Sonore',
    powerDescription: 'La première étincelle de toute symphonie cosmique.',
    image: '/cards/commune-note-musique.jpg',
    accentColor: '#94a3b8',
    holoIntensity: 0.22,
  },
  {
    id: 'accord',
    name: 'Accord',
    rarity: 'commune',
    element: 'argent',
    points: 120,
    powerName: 'Résonance Pure',
    powerDescription: 'Unit plusieurs notes en une vibration harmonieuse.',
    image: '/cards/commune-accord.jpg',
    accentColor: '#94a3b8',
    holoIntensity: 0.22,
  },
  {
    id: 'echo',
    name: 'Écho',
    rarity: 'commune',
    element: 'argent',
    points: 140,
    powerName: 'Onde Répétée',
    powerDescription: 'Renvoie l’énergie musicale à travers le vide stellaire.',
    image: '/cards/commune-echo.jpg',
    accentColor: '#94a3b8',
    holoIntensity: 0.22,
  },
  {
    id: 'tambour',
    name: 'Tambour',
    rarity: 'commune',
    element: 'argent',
    points: 150,
    powerName: 'Frappe Cadencée',
    powerDescription: 'Donne le tempo de la bataille galactique.',
    image: '/cards/commune-tambour.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.22,
  },
  {
    id: 'rythme',
    name: 'Rythme',
    rarity: 'commune',
    element: 'argent',
    points: 160,
    powerName: 'Pulsation Astrale',
    powerDescription: 'Synchronise vos cartes sur la fréquence cosmique.',
    image: '/cards/commune-rythme.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.22,
  },
  {
    id: 'trompette',
    name: 'Trompette',
    rarity: 'commune',
    element: 'argent',
    points: 180,
    powerName: 'Fanfare Dorée',
    powerDescription: 'Annonce l’offensive avec un éclat cuivré.',
    image: '/cards/commune-trompette.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.24,
  },
  {
    id: 'guitare',
    name: 'Guitare',
    rarity: 'commune',
    element: 'argent',
    points: 200,
    powerName: 'Corde Stellaire',
    powerDescription: 'Libère des arpèges vibrants dans l’arène.',
    image: '/cards/commune-guitare.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.24,
  },
  {
    id: 'batterie',
    name: 'Batterie',
    rarity: 'commune',
    element: 'argent',
    points: 200,
    powerName: 'Tonnerre Galactique',
    powerDescription: 'Percussion puissante qui fait trembler le plateau.',
    image: '/cards/commune-batterie.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.24,
  },
  {
    id: 'melodie',
    name: 'Mélodie',
    rarity: 'commune',
    element: 'argent',
    points: 200,
    powerName: 'Ligne Céleste',
    powerDescription: 'Enveloppe le terrain d’une harmonie fluide.',
    image: '/cards/commune-melodie.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.24,
  },
  {
    id: 'flute-cosmique',
    name: 'Flûte Cosmique',
    rarity: 'commune',
    element: 'argent',
    points: 220,
    powerName: 'Souffle Nébulaire',
    powerDescription: 'Un chant cristallin porté par les vents solaires.',
    image: '/cards/commune-flute-cosmique.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.25,
  },
  {
    id: 'piano',
    name: 'Piano',
    rarity: 'commune',
    element: 'argent',
    points: 250,
    powerName: 'Concerto Royal',
    powerDescription: 'Frappe majestueuse des touches d’or et d’ivoire.',
    image: '/cards/commune-piano.jpg',
    accentColor: '#e2e8f0',
    holoIntensity: 0.26,
  },
  {
    id: 'clavier-stellaire',
    name: 'Clavier Stellaire',
    rarity: 'commune',
    element: 'argent',
    points: 260,
    powerName: 'Synthèse Solaire',
    powerDescription: 'Aligne les fréquences des étoiles en accords majeurs.',
    image: '/cards/commune-clavier-stellaire.jpg',
    accentColor: '#e2e8f0',
    holoIntensity: 0.26,
  },
  {
    id: 'harpe',
    name: 'Harpe',
    rarity: 'commune',
    element: 'argent',
    points: 280,
    powerName: 'Pluie de Cordes',
    powerDescription: 'Cascades d’énergie dorée qui renforcent votre jeu.',
    image: '/cards/commune-harpe.jpg',
    accentColor: '#e2e8f0',
    holoIntensity: 0.28,
  },
  {
    id: 'violon',
    name: 'Violon',
    rarity: 'commune',
    element: 'argent',
    points: 300,
    powerName: 'Archet Suprême',
    powerDescription: 'Note tendue à son paroxysme pour 300 points.',
    image: '/cards/commune-violon.jpg',
    accentColor: '#f8fafc',
    holoIntensity: 0.28,
  },
  {
    id: 'micro-dor',
    name: "Micro d'Or",
    rarity: 'commune',
    element: 'argent',
    points: 300,
    powerName: 'Voix du Maestro',
    powerDescription: 'Amplifie votre présence scénique à 300 points.',
    image: '/cards/commune-micro-dor.jpg',
    accentColor: '#f8fafc',
    holoIntensity: 0.28,
  },

  // 10 CARTES COMMUNES ORBITE & SATELLITE
  {
    id: 'orbite-signal-satellite',
    name: 'Signal Satellite',
    rarity: 'commune',
    element: 'argent',
    points: 110,
    powerName: 'Onde Orbitale',
    powerDescription: 'Émet une impulsion de reconnaissance à 110 points.',
    image: '/cards/commune-orbite-signal-satellite.jpg',
    accentColor: '#94a3b8',
    holoIntensity: 0.22,
  },
  {
    id: 'orbite-meteore',
    name: 'Météore',
    rarity: 'commune',
    element: 'argent',
    points: 150,
    powerName: 'Traînée Ardente',
    powerDescription: 'Traverse le champ galactique à vive allure.',
    image: '/cards/commune-orbite-meteore.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.22,
  },
  {
    id: 'orbite-gravite',
    name: 'Gravité',
    rarity: 'commune',
    element: 'argent',
    points: 160,
    powerName: 'Attraction Planétaire',
    powerDescription: 'Stabilise votre orbite et ancre votre défense.',
    image: '/cards/commune-orbite-gravite.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.22,
  },
  {
    id: 'orbite-telescope',
    name: 'Télescope',
    rarity: 'commune',
    element: 'argent',
    points: 170,
    powerName: 'Lentille Stellaire',
    powerDescription: 'Observe les constellations lointaines avec précision.',
    image: '/cards/commune-orbite-telescope.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.24,
  },
  {
    id: 'orbite-cosmos',
    name: 'Cosmos',
    rarity: 'commune',
    element: 'argent',
    points: 190,
    powerName: 'Souffle Universel',
    powerDescription: 'Relie les galaxies dans un même accord céleste.',
    image: '/cards/commune-orbite-cosmos.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.24,
  },
  {
    id: 'orbite-nebuleuse',
    name: 'Nébuleuse',
    rarity: 'commune',
    element: 'argent',
    points: 200,
    powerName: 'Voile Spatial',
    powerDescription: 'Enveloppe votre satellite dans un nuage d’étoiles.',
    image: '/cards/commune-orbite-nebuleuse.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.24,
  },
  {
    id: 'orbite-solaire',
    name: 'Solaire',
    rarity: 'commune',
    element: 'argent',
    points: 210,
    powerName: 'Couronne Radieuse',
    powerDescription: 'Rayonne sur toutes les orbites environnantes.',
    image: '/cards/commune-orbite-solaire.jpg',
    accentColor: '#e2e8f0',
    holoIntensity: 0.25,
  },
  {
    id: 'orbite-constellation',
    name: 'Constellation',
    rarity: 'commune',
    element: 'argent',
    points: 230,
    powerName: 'Alignement Astral',
    powerDescription: 'Trace une figure sacrée dans le ciel nocturne.',
    image: '/cards/commune-orbite-constellation.jpg',
    accentColor: '#e2e8f0',
    holoIntensity: 0.26,
  },
  {
    id: 'orbite-galaxie',
    name: 'Galaxie',
    rarity: 'commune',
    element: 'argent',
    points: 280,
    powerName: 'Spirale d’Or',
    powerDescription: 'Concentre la force de milliards d’étoiles.',
    image: '/cards/commune-orbite-galaxie.jpg',
    accentColor: '#f8fafc',
    holoIntensity: 0.28,
  },
  {
    id: 'orbite-espace-infini',
    name: 'Espace Infini',
    rarity: 'commune',
    element: 'argent',
    points: 300,
    powerName: 'Horizon Absolu',
    powerDescription: 'Déploie toute l’étendue du cosmos pour 300 points.',
    image: '/cards/commune-orbite-espace-infini.jpg',
    accentColor: '#f8fafc',
    holoIntensity: 0.28,
  },

  // 10 CARTES COMMUNES ORBITE & SATELLITE (SÉRIE 2)
  {
    id: 'orbite-satellite-maestro',
    name: 'Satellite Maestro',
    rarity: 'commune',
    element: 'argent',
    points: 100,
    powerName: 'Relais Doré',
    powerDescription: 'Capte les fréquences musicales depuis la haute orbite.',
    image: '/cards/commune-orbite-satellite-maestro.jpg',
    accentColor: '#94a3b8',
    holoIntensity: 0.22,
  },
  {
    id: 'orbite-orbite-doree',
    name: 'Orbite Dorée',
    rarity: 'commune',
    element: 'argent',
    points: 120,
    powerName: 'Anneaux Célestes',
    powerDescription: 'Trace une trajectoire dorée autour de la planète.',
    image: '/cards/commune-orbite-orbite-doree.jpg',
    accentColor: '#94a3b8',
    holoIntensity: 0.22,
  },
  {
    id: 'orbite-asteroide',
    name: 'Astéroïde',
    rarity: 'commune',
    element: 'argent',
    points: 130,
    powerName: 'Roc Stellaire',
    powerDescription: 'Bloc de minerai cosmique à 130 points.',
    image: '/cards/commune-orbite-asteroide.jpg',
    accentColor: '#94a3b8',
    holoIntensity: 0.22,
  },
  {
    id: 'orbite-anneau-dorbites',
    name: "Anneau d'Orbites",
    rarity: 'commune',
    element: 'argent',
    points: 140,
    powerName: 'Ceinture Astrale',
    powerDescription: 'Enlace plusieurs lunes dans une même gravitation.',
    image: '/cards/commune-orbite-anneau-dorbites.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.22,
  },
  {
    id: 'orbite-lune-stellaire',
    name: 'Lune Stellaire',
    rarity: 'commune',
    element: 'argent',
    points: 150,
    powerName: 'Croissant Nocturne',
    powerDescription: 'Veille sur les astres à 150 points.',
    image: '/cards/commune-orbite-lune-stellaire.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.22,
  },
  {
    id: 'orbite-etoile-filante',
    name: 'Étoile Filante',
    rarity: 'commune',
    element: 'argent',
    points: 180,
    powerName: 'Éclair Doré',
    powerDescription: 'Fend la voûte céleste d’un trait lumineux.',
    image: '/cards/commune-orbite-etoile-filante.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.24,
  },
  {
    id: 'orbite-comete-cosmique',
    name: 'Comète Cosmique',
    rarity: 'commune',
    element: 'argent',
    points: 200,
    powerName: 'Queue de Lumière',
    powerDescription: 'Projette une poussière d’or à travers l’arène.',
    image: '/cards/commune-orbite-comete-cosmique.jpg',
    accentColor: '#cbd5e1',
    holoIntensity: 0.24,
  },
  {
    id: 'orbite-planete-musique',
    name: 'Planète Musique',
    rarity: 'commune',
    element: 'argent',
    points: 220,
    powerName: 'Sphère Harmonique',
    powerDescription: 'Ses anneaux résonnent d’une portée musicale infinie.',
    image: '/cards/commune-orbite-planete-musique.jpg',
    accentColor: '#e2e8f0',
    holoIntensity: 0.25,
  },
  {
    id: 'orbite-station-spatiale',
    name: 'Station Spatiale',
    rarity: 'commune',
    element: 'argent',
    points: 250,
    powerName: 'Bastion Orbital',
    powerDescription: 'Avant-poste galactique solide à 250 points.',
    image: '/cards/commune-orbite-station-spatiale.jpg',
    accentColor: '#e2e8f0',
    holoIntensity: 0.26,
  },
  {
    id: 'orbite-fusee-maestro',
    name: 'Fusée Maestro',
    rarity: 'commune',
    element: 'argent',
    points: 260,
    powerName: 'Propulsion d’Or',
    powerDescription: 'Décolle vers les étoiles avec 260 points.',
    image: '/cards/commune-orbite-fusee-maestro.jpg',
    accentColor: '#f8fafc',
    holoIntensity: 0.26,
  },
];

/**
 * Indique si une carte est considérée comme "spéciale" (haute rareté / gros points).
 */
export function isSpecialCard(card: MaestroCard): boolean {
  return (
    card.rarity === 'epique' ||
    card.rarity === 'legendaire' ||
    card.rarity === 'inestimable'
  );
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Construit un paquet équilibré (aucun doublon) :
 * - Les 5 premières cartes contiennent majoritairement des cartes de faible valeur (Communes/Rares)
 *   et au maximum 1 carte spéciale (Épique/Légendaire/Inestimable).
 * - Le reste du paquet répartit les cartes spéciales de façon espacée tout en laissant
 *   la proportion évoluer naturellement au fil de la partie.
 */
export function buildPlayableDeck(): MaestroCard[] {
  const playable = MAESTRO_CARDS.filter((c) => c.rarity !== 'chef').map((c) => ({ ...c }));
  const communes = shuffleArray(playable.filter((c) => c.rarity === 'commune'));
  const rares = shuffleArray(playable.filter((c) => c.rarity === 'rare'));
  const specials = shuffleArray(playable.filter((c) => isSpecialCard(c)));

  // Main initiale (5 cartes) : 3 à 4 Communes, 0-1 Rare, et au max 1 carte Spéciale
  const opening: MaestroCard[] = [];
  for (let i = 0; i < 3 && communes.length > 0; i++) {
    opening.push(communes.shift()!);
  }
  if (rares.length > 0) {
    opening.push(rares.shift()!);
  } else if (communes.length > 0) {
    opening.push(communes.shift()!);
  }
  // 5e carte : 55% de chance d'avoir 1 spéciale max, sinon une Commune
  if (specials.length > 0 && Math.random() < 0.55) {
    opening.push(specials.shift()!);
  } else if (communes.length > 0) {
    opening.push(communes.shift()!);
  } else if (specials.length > 0) {
    opening.push(specials.shift()!);
  }

  // Reste du paquet : on mélange les cartes standards puis on intercale les spéciales régulièrement
  const restStandard = shuffleArray([...communes, ...rares]);
  const pacedRest: MaestroCard[] = [];
  const totalRest = restStandard.length + specials.length;
  const interval = specials.length > 0 ? Math.max(2, Math.floor(totalRest / specials.length)) : totalRest;

  let stdIdx = 0;
  let spIdx = 0;
  let step = 0;
  while (stdIdx < restStandard.length || spIdx < specials.length) {
    const shouldInsertSpecial =
      spIdx < specials.length &&
      (stdIdx >= restStandard.length || (step > 0 && step % interval === 0));

    if (shouldInsertSpecial) {
      pacedRest.push(specials[spIdx++]);
    } else if (stdIdx < restStandard.length) {
      pacedRest.push(restStandard[stdIdx++]);
    }
    step++;
  }

  return [...shuffleArray(opening), ...pacedRest];
}

/**
 * Pioche une carte en évitant d'accumuler trop de cartes spéciales dans une même main.
 * En fin de partie, s'il ne reste plus que des cartes spéciales, elles sont piochées normalement.
 */
export function pickBalancedDrawCard(
  deck: MaestroCard[],
  currentHand: MaestroCard[]
): { drawn: MaestroCard; remainingDeck: MaestroCard[] } {
  const specialsInHand = currentHand.filter(isSpecialCard).length;
  if (specialsInHand >= 1) {
    const lowIdx = deck.findIndex((c) => c.rarity === 'commune');
    const stdIdx = lowIdx !== -1 ? lowIdx : deck.findIndex((c) => !isSpecialCard(c));
    if (stdIdx !== -1) {
      const drawn = deck[stdIdx];
      const remainingDeck = [...deck.slice(0, stdIdx), ...deck.slice(stdIdx + 1)];
      return { drawn, remainingDeck };
    }
  }
  const [drawn, ...remainingDeck] = deck;
  return { drawn, remainingDeck };
}
