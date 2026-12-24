const TILE = 32;
const NEIGHBOURS = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]];
const CORNERS = [[16, -1, -1, 9], [32, 1, -1, 3], [64, 1, 1, 6], [128, -1, 1, 12]];

export const GRASS = 0;
export const PATH = 1;
export const WATER = 2;

const wrap = (value, size) => ((value % size) + size) % size;
const pick = (x, y, count) => wrap(x * 7 + y * 13 + x * y * 3, count);

export function createGround({ columns, rows, margin, rules, images }) {
  const cells = new Uint8Array(columns * rows);
  const base = document.createElement('canvas');
  base.width = (columns + margin * 2) * TILE;
  base.height = (rows + margin * 2) * TILE;
  const overlay = document.createElement('canvas');
  overlay.width = columns * TILE;
  overlay.height = rows * TILE;
  const land = base.getContext('2d');
  const pond = overlay.getContext('2d');

  const inside = (x, y) => x >= 0 && y >= 0 && x < columns && y < rows;
  const kind = (x, y) => cells[Math.min(rows - 1, Math.max(0, y)) * columns + Math.min(columns - 1, Math.max(0, x))];

  function shape(x, y, wanted) {
    let mask = 0;
    for (const [bit, dx, dy] of NEIGHBOURS) if (kind(x + dx, y + dy) === wanted) mask |= bit;
    for (const [bit, dx, dy, edges] of CORNERS) if ((mask & edges) === edges && kind(x + dx, y + dy) === wanted) mask |= bit;
    return mask;
  }

  function stamp(target, sheet, column, row, left, top) {
    const { cell, bleed } = rules[sheet];
    const stride = cell + bleed * 2;
    target.drawImage(images[sheet], column * stride + bleed, row * stride + bleed, cell, cell, left, top, TILE, TILE);
  }

  function drawWater(target, x, y, left, top, frame) {
    const mask = shape(x, y, WATER);
    const frames = rules.water.tiles[mask];
    const [column, row] = frames[frame % frames.length];
    const [wide, high] = rules.water.blocks[mask];
    stamp(target, 'water', column + wrap(x, wide), row + wrap(y, high), left, top);
  }

  function draw() {
    for (let y = -margin; y < rows + margin; y++) for (let x = -margin; x < columns + margin; x++) {
      const left = (x + margin) * TILE;
      const top = (y + margin) * TILE;
      stamp(land, 'grass', wrap(x, 8), wrap(y, 8), left, top);
      const here = kind(x, y);
      if (here === PATH) {
        const variants = rules.path.tiles[shape(x, y, PATH)];
        const [column, row] = variants[pick(x, y, variants.length)];
        stamp(land, 'path', column, row, left, top);
      }
      if (here === WATER && !inside(x, y)) drawWater(land, x, y, left, top, 0);
    }
    flow(0);
  }

  function flow(frame) {
    pond.clearRect(0, 0, overlay.width, overlay.height);
    let wet = false;
    for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
      if (cells[y * columns + x] !== WATER) continue;
      drawWater(pond, x, y, x * TILE, y * TILE, frame);
      wet = true;
    }
    return wet;
  }

  return {
    base, overlay, cells, draw, flow, inside,
    get: (x, y) => (inside(x, y) ? cells[y * columns + x] : GRASS),
    set(x, y, value) {
      if (!inside(x, y) || cells[y * columns + x] === value) return false;
      cells[y * columns + x] = value;
      return true;
    }
  };
}
