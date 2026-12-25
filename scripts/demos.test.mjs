import assert from 'node:assert/strict';
import test from 'node:test';
import { CHOICES, compile, createStep, evaluate, insertAfter, KINDS, layout, moments, moveStep, removeStep, resizeStep, rows } from '../site/film-model.js';
import { PRESETS } from '../site/film-presets.js';
import { addAfter, BLANK, connect, createNode, EXAMPLE, linkFrom, portsOf, problemsOf, removeAnswer, removeNode, setAnswers } from '../site/scene-model.js';
import english from '../site/landing-en.js';
import french from '../site/landing-fr.js';

const flat = { cell: mark => ({ x: CHOICES.to.indexOf(mark), z: 0 }), route: (from, to) => Array.from({ length: Math.abs(to.x - from.x) }, (_, index) => ({ x: from.x + Math.sign(to.x - from.x) * (index + 1), z: 0 })) };
const shot = () => ({ x: 0, y: 0, z: 0, width: 10, pitch: 20, yaw: 0 });
const steps = () => [createStep('wait', 'a', { seconds: 1 }), createStep('camera', 'b', { seconds: 2 }), createStep('jump', 'c', { seconds: 0.5, together: true }), createStep('line', 'd', { seconds: 3 })];

test('les étapes simultanées démarrent ensemble et la suite attend la plus longue', () => {
  const { blocks, total } = layout(steps());
  assert.deepEqual(blocks.map(block => [block.step.id, block.start]), [['a', 0], ['b', 1], ['c', 1], ['d', 3]]);
  assert.equal(total, 6);
});
test('retirer la première étape d’un groupe garde les autres à leur place', () => {
  assert.deepEqual(layout(removeStep(steps(), 'b')).blocks.map(block => block.start), [0, 1, 1.5]);
});
test('déplacer une étape la glisse entre deux moments', () => {
  assert.deepEqual(moments(steps(), 'd'), [0, 1, 3]);
  assert.deepEqual(moveStep(steps(), 'd', 0).map(step => step.id), ['d', 'a', 'b', 'c']);
  assert.deepEqual(moveStep(steps(), 'a', 1).map(step => step.id), ['b', 'c', 'a', 'd']);
  assert.equal(moveStep(steps(), 'a', 9).at(-1).id, 'a');
});
test('ajouter après une étape ne coupe pas un groupe', () => {
  assert.deepEqual(insertAfter(steps(), createStep('shake', 'e'), 'b').map(step => step.id), ['a', 'b', 'c', 'e', 'd']);
});
test('la durée reste dans ses limites', () => {
  assert.equal(resizeStep(steps(), 'b', 99)[1].seconds, 12);
  assert.equal(resizeStep(steps(), 'b', -4)[1].seconds, KINDS.camera.least);
  assert.equal(resizeStep([createStep('face', 'x')], 'x', 5)[0].seconds, KINDS.face.seconds);
});
test('une image ne dépend que de l’instant demandé', () => {
  for (const make of Object.values(PRESETS)) {
    const film = compile(make(), flat);
    assert.ok(film.total > 5 && film.total < 30);
    const late = evaluate(film, film.total * 0.7, shot);
    evaluate(film, 0.2, shot);
    assert.deepEqual(evaluate(film, film.total * 0.7, shot), late);
    assert.deepEqual(Object.keys(evaluate(film, 0, shot).view), Object.keys(shot()));
  }
});
test('chaque sortie de l’exemple mène à une fin', () => assert.deepEqual(problemsOf(EXAMPLE()), []));
test('la page blanche signale ce qui manque', () => {
  assert.deepEqual(problemsOf(BLANK()).map(problem => problem.code), ['loose', 'unreached', 'endless']);
});
test('un lien ne peut ni boucler ni revenir au début', () => {
  const graph = EXAMPLE();
  assert.equal(connect(graph, 'n9', 'next', 'n4'), 'loop');
  assert.equal(connect(graph, 'n9', 'next', 'n1'), 'start');
  assert.equal(connect(graph, 'n9', 'next', 'n9'), 'self');
  assert.equal(linkFrom(graph, 'n9', 'next').to, 'n10');
});
test('une étape ajoutée sur un fil s’intercale', () => {
  const graph = EXAMPLE();
  addAfter(graph, createNode('walk', 'n20', 0, 0), 'n7', 'next');
  assert.equal(linkFrom(graph, 'n7', 'next').to, 'n20');
  assert.equal(linkFrom(graph, 'n20', 'next').to, 'n9');
  assert.deepEqual(problemsOf(graph), []);
});
test('les réponses gardent leurs fils', () => {
  const graph = EXAMPLE();
  const talk = graph.nodes.find(node => node.id === 'n4');
  removeAnswer(graph, talk, 0);
  assert.deepEqual(portsOf(talk), ['answer0']);
  assert.equal(linkFrom(graph, 'n4', 'answer0').to, 'n6');
  setAnswers(graph, talk, []);
  assert.equal(linkFrom(graph, 'n4', 'next').to, 'n6');
});
test('le début ne se supprime pas', () => {
  const graph = EXAMPLE();
  assert.equal(removeNode(graph, 'n1'), false);
  assert.equal(removeNode(graph, 'n5'), true);
  assert.ok(graph.links.every(link => link.from !== 'n5' && link.to !== 'n5'));
});
test('chaque texte dynamique existe dans les deux langues', () => {
  for (const key of Object.keys(french)) assert.ok(english[key], key);
});
test('deux actions simultanées d’un même acteur ont chacune leur rangée', () => {
  const { blocks } = layout([createStep('jump', 'a', { who: 'cat' }), createStep('emote', 'b', { who: 'cat', together: true }), createStep('face', 'c', { who: 'cat' })]);
  const { sizes, slots } = rows(blocks);
  assert.deepEqual([sizes.cat, sizes.hero, slots.get('a'), slots.get('b'), slots.get('c')], [2, 1, 0, 1, 0]);
});
