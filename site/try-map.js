export const COLUMNS = 24;
export const ROWS = 16;

export const DECOR = {
  house: { model: 'marais_maison_ardoise_sec', wide: 6, deep: 4, solid: true, glow: [1.2, 1.5, 3] },
  mill: { model: 'marais_moulin', wide: 5, deep: 4, solid: true },
  maple: { model: 'arbre_roux', wide: 1, deep: 1, solid: true },
  gold: { model: 'arbre_dore', wide: 1, deep: 1, solid: true },
  cherry: { model: 'cerisier', wide: 1, deep: 1, solid: true },
  lamp: { model: 'lampadaire', wide: 1, deep: 1, solid: true, glow: [0.5, 1.9, 0.1] },
  fire: { model: 'feu_camp', wide: 1, deep: 1, solid: true, glow: [0, 0.8, 0], flicker: true },
  well: { model: 'puits_sec', wide: 2, deep: 2, solid: true },
  stall: { model: 'etal_marche', wide: 3, deep: 1, solid: true },
  poppies: { model: 'coquelicots', wide: 1, deep: 1 },
  pumpkins: { model: 'citrouilles', wide: 1, deep: 1, solid: true },
  cat: { model: 'animal_chat', wide: 1, deep: 1, walks: 1.1 },
  hen: { model: 'animal_poule', wide: 1, deep: 1, walks: 0.8 },
  grass: { model: 'herbe_haute_a', wide: 1, deep: 1 },
  bush: { model: 'buisson_moyen', wide: 1, deep: 1, solid: true },
  rock: { model: 'rocher_moyen', wide: 1, deep: 1, solid: true }
};

export const ELDER = { x: 13, z: 7 };
export const START = { x: 11, z: 9 };

export const STARTING_DECOR = [
  ['house', 4, 2], ['mill', 17, 2], ['well', 11, 4], ['stall', 14, 6], ['lamp', 9, 7], ['lamp', 17, 7], ['fire', 9, 11],
  ['maple', 2, 6], ['gold', 14, 2], ['maple', 5, 12], ['gold', 22, 8], ['cherry', 20, 13], ['maple', 23, 14], ['gold', 1, 13],
  ['pumpkins', 10, 6], ['pumpkins', 3, 7], ['poppies', 12, 11], ['poppies', 4, 10], ['poppies', 19, 10], ['cat', 11, 11], ['hen', 7, 11], ['hen', 5, 9],
  ['grass', 7, 13], ['grass', 8, 13], ['grass', 7, 14], ['grass', 8, 14], ['grass', 9, 14], ['bush', 1, 10], ['bush', 12, 14], ['rock', 19, 12]
];

export const POND = [[14, 11], [15, 11], [16, 11], [13, 12], [14, 12], [15, 12], [16, 12], [17, 12], [14, 13], [15, 13], [16, 13], [17, 13], [15, 14], [16, 14]];

export const FIRST_ROAD = [
  ...Array.from({ length: COLUMNS }, (_, x) => [x, 8]),
  [8, 7], [8, 6], [7, 6]
];

export const FOREST = [
  ['maple', -2, -1], ['gold', 1, -2], ['gold', 4, -3], ['maple', 8, -2], ['gold', 11, -2], ['maple', 14, -3], ['gold', 17, -2], ['maple', 21, -2], ['gold', 24, -1],
  ['gold', 0, -5], ['maple', 5, -6], ['gold', 9, -5], ['maple', 13, -6], ['gold', 19, -5], ['maple', 23, -5],
  ['gold', -3, 3], ['maple', -4, 6], ['gold', -3, 11], ['maple', -3, 14], ['gold', -6, 1], ['maple', -6, 12],
  ['maple', 26, 2], ['gold', 26, 6], ['maple', 27, 11], ['gold', 25, 14], ['gold', 29, 4], ['maple', 29, 13],
  ['bush', 3, 17], ['bush', 9, 17], ['bush', 18, 17], ['rock', 14, 17], ['bush', 22, 18]
];
