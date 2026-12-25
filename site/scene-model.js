export const WIDTH = 188;
export const HEAD = 32;
export const ROW = 27;
export const BODY = 38;
export const GAP = 64;

export const KINDS = {
  start: { ports: ['next'], tone: 'start' },
  end: { ports: [], tone: 'end' },
  talk: { ports: ['next'], tone: 'talk', category: 'dialogue' },
  check: { ports: ['yes', 'no'], tone: 'check', category: 'flow' },
  fact: { ports: ['next'], tone: 'fact', category: 'facts' },
  give: { ports: ['next'], tone: 'give', category: 'items' },
  walk: { ports: ['next'], tone: 'walk', category: 'world' },
  fight: { ports: ['won', 'lost'], tone: 'fight', category: 'battle' },
  film: { ports: ['next'], tone: 'film', category: 'staging' }
};
export const ADDABLE = ['talk', 'check', 'fact', 'give', 'walk', 'fight', 'film', 'end'];
export const FACTS = ['calm', 'trust', 'late'];
export const ITEMS = ['egg', 'key', 'cake'];
export const FOES = ['hen', 'cat'];
const FIRST = {
  talk: () => ({ who: 'elder', words: '', answers: [] }),
  check: () => ({ fact: 'calm' }),
  fact: () => ({ fact: 'calm' }),
  give: () => ({ item: 'egg' }),
  walk: () => ({ who: 'hero', to: 'well' }),
  fight: () => ({ foe: 'hen' }),
  film: () => ({ film: 'mine' })
};

export const createNode = (kind, id, x, y, values) => ({ id, kind, x, y, ...FIRST[kind]?.(), ...values });

export const portsOf = node => (node.kind === 'talk' && node.answers.length ? node.answers.map((_, index) => `answer${index}`) : KINDS[node.kind].ports);
export const heightOf = node => HEAD + portsOf(node).length * ROW + BODY;
export const inputOf = node => ({ x: node.x, y: node.y + HEAD / 2 });
export const outputOf = (node, port) => ({ x: node.x + WIDTH, y: node.y + HEAD + ROW * (portsOf(node).indexOf(port) + 0.5) });
export const linkFrom = (graph, id, port) => graph.links.find(link => link.from === id && link.port === port);

function reaches(graph, from, wanted) {
  const seen = new Set([from]);
  const waiting = [from];
  while (waiting.length) {
    const id = waiting.pop();
    if (id === wanted) return true;
    for (const link of graph.links) if (link.from === id && !seen.has(link.to)) { seen.add(link.to); waiting.push(link.to); }
  }
  return false;
}

export function refusal(graph, from, to) {
  if (from === to) return 'self';
  if (graph.nodes.find(node => node.id === to).kind === 'start') return 'start';
  return reaches(graph, to, from) ? 'loop' : null;
}

export function connect(graph, from, port, to) {
  const reason = refusal(graph, from, to);
  if (reason) return reason;
  graph.links = graph.links.filter(link => link.from !== from || link.port !== port);
  graph.links.push({ from, port, to });
  return null;
}

export function disconnect(graph, from, port) {
  graph.links = graph.links.filter(link => link.from !== from || link.port !== port);
}

export function removeNode(graph, id) {
  const node = graph.nodes.find(item => item.id === id);
  if (!node || node.kind === 'start') return false;
  graph.nodes = graph.nodes.filter(item => item.id !== id);
  graph.links = graph.links.filter(link => link.from !== id && link.to !== id);
  return true;
}

export function setAnswers(graph, node, answers) {
  const before = portsOf(node);
  node.answers = answers;
  const after = portsOf(node);
  if (before[0] === 'next' && after[0] !== 'next') for (const link of graph.links) if (link.from === node.id) link.port = 'answer0';
  if (before[0] !== 'next' && after[0] === 'next') for (const link of graph.links) if (link.from === node.id && link.port === 'answer0') link.port = 'next';
  graph.links = graph.links.filter(link => link.from !== node.id || after.includes(link.port));
}

export function removeAnswer(graph, node, index) {
  graph.links = graph.links.filter(link => link.from !== node.id || link.port !== `answer${index}`);
  for (const link of graph.links) {
    const place = link.from === node.id && Number(link.port.replace('answer', ''));
    if (place > index) link.port = `answer${place - 1}`;
  }
  setAnswers(graph, node, node.answers.filter((_, place) => place !== index));
}

const overlap = (a, b) => a.x < b.x + WIDTH + 18 && b.x < a.x + WIDTH + 18 && a.y < b.y + heightOf(b) + 18 && b.y < a.y + heightOf(a) + 18;

export function addAfter(graph, node, from, port, spot) {
  const source = graph.nodes.find(item => item.id === from);
  const next = linkFrom(graph, from, port)?.to;
  const target = graph.nodes.find(item => item.id === next);
  if (spot) Object.assign(node, spot);
  else {
    node.x = source.x + WIDTH + GAP;
    node.y = target ? target.y : outputOf(source, port).y - HEAD / 2;
    if (target && target.x < node.x + WIDTH + GAP) {
      const shift = node.x + WIDTH + GAP - target.x;
      const edge = target.x;
      for (const item of graph.nodes) if (item !== source && item.x >= edge) item.x += shift;
    }
    while (graph.nodes.some(item => overlap(item, node))) node.y += 24;
  }
  graph.nodes.push(node);
  connect(graph, from, port, node.id);
  const [first] = portsOf(node);
  if (next && first) connect(graph, node.id, first, next);
}

export function problemsOf(graph) {
  const problems = [];
  const start = graph.nodes.find(node => node.kind === 'start');
  const reached = new Set(graph.nodes.filter(node => reaches(graph, start.id, node.id)).map(node => node.id));
  for (const node of graph.nodes) {
    if (!reached.has(node.id)) { problems.push({ code: 'unreached', id: node.id }); continue; }
    for (const port of portsOf(node)) if (!linkFrom(graph, node.id, port)) problems.push({ code: 'loose', id: node.id, port });
  }
  if (!graph.nodes.some(node => node.kind === 'end' && reached.has(node.id))) problems.push({ code: 'endless', id: start.id });
  return problems;
}

export function boundsOf(graph) {
  const left = Math.min(...graph.nodes.map(node => node.x));
  const top = Math.min(...graph.nodes.map(node => node.y));
  return {
    left, top,
    width: Math.max(...graph.nodes.map(node => node.x + WIDTH)) - left,
    height: Math.max(...graph.nodes.map(node => node.y + heightOf(node))) - top
  };
}

export const EXAMPLE = () => ({
  nodes: [
    createNode('start', 'n1', 0, 190),
    createNode('check', 'n2', 240, 190, { fact: 'calm' }),
    createNode('talk', 'n3', 500, 20, { who: 'elder', words: { key: 'scene.again1' } }),
    createNode('talk', 'n4', 500, 230, { who: 'elder', words: { key: 'scene.ask' }, answers: [{ key: 'scene.answerGo' }, { key: 'scene.answerNo' }] }),
    createNode('fight', 'n5', 760, 150, { foe: 'hen' }),
    createNode('talk', 'n6', 760, 370, { who: 'elder', words: { key: 'scene.tease' } }),
    createNode('fact', 'n7', 1020, 60, { fact: 'calm' }),
    createNode('talk', 'n8', 1020, 270, { who: 'elder', words: { key: 'scene.beaten' } }),
    createNode('give', 'n9', 1280, 60, { item: 'egg' }),
    createNode('film', 'n10', 1540, 60, { film: 'mine' }),
    createNode('end', 'n11', 1800, 230)
  ],
  links: [
    ['n1', 'next', 'n2'], ['n2', 'yes', 'n3'], ['n2', 'no', 'n4'], ['n3', 'next', 'n11'], ['n4', 'answer0', 'n5'], ['n4', 'answer1', 'n6'],
    ['n5', 'won', 'n7'], ['n5', 'lost', 'n8'], ['n6', 'next', 'n11'], ['n7', 'next', 'n9'], ['n8', 'next', 'n11'], ['n9', 'next', 'n10'], ['n10', 'next', 'n11']
  ].map(([from, port, to]) => ({ from, port, to }))
});
export const BLANK = () => ({ nodes: [createNode('start', 'n1', 0, 60), createNode('end', 'n2', 560, 60)], links: [] });
