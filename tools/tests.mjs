// Unit tests for the pure engine: order chain, heat, patience, recipes, seed determinism, map.
import assert from 'node:assert';
import { newRun, startBattle, playCard, unplayCard, serveDish, endTurn, dishPreview, makeRng, genMap, dailySeed, BOSS_QUEUE } from '../game/src/engine.js';
import { CARDS, GUESTS, RELICS, EVENTS, RECIPES } from '../game/src/data.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok -', name); };

ok('content counts: 82 cards 43/28/11, 18 guests, 24 relics, 12 events, 16 recipes', () => {
  assert.equal(CARDS.length, 82);
  assert.deepEqual(CARDS.reduce((a, c) => (a[c.rarity]++, a), { c: 0, u: 0, r: 0 }), { c: 43, u: 28, r: 11 });
  assert.deepEqual(CARDS.reduce((a, c) => (a[c.kind]++, a), { ing: 0, tech: 0, sig: 0 }), { ing: 44, tech: 21, sig: 17 });
  assert.equal(GUESTS.length, 18); assert.equal(RELICS.length, 24); assert.equal(EVENTS.length, 12);
  assert.equal(RECIPES.length, 16);
  assert.equal(new Set(CARDS.map(c => c.id)).size, 82);
  assert.equal(new Set(GUESTS.map(g => g.id)).size, 18);
});
ok('order chain: base-main-finish beats finish-main-base', () => {
  const run = newRun(1);
  const guest = { likes: [], hates: [] };
  const good = dishPreview(['garlic', 'rice', 'scallion'], 3, guest, run);
  const bad = dishPreview(['scallion', 'rice', 'garlic'], 3, guest, run);
  assert.equal(good.links, 3); assert.equal(bad.links, 0);
  assert.ok(good.value > bad.value * 1.6, `${good.value} vs ${bad.value}`);
});
ok('heat zones: gentle < fierce < wok hei, burnt collapses', () => {
  const run = newRun(1), guest = { likes: [], hates: [] };
  const v = (h) => dishPreview(['garlic', 'pork', 'scallion'], h, guest, run).value;
  assert.ok(v(1) < v(3) && v(3) < v(5) && v(7) < v(3));
});
ok('tastes: loved flavour boosts, hated cuts to 40%', () => {
  const run = newRun(1);
  const wok = ['chilioil', 'crayfish', 'peanut'];
  const love = dishPreview(wok, 5, { likes: ['spicy'], hates: [] }, run);
  const hate = dishPreview(wok, 5, { likes: [], hates: ['spicy'] }, run);
  assert.ok(love.value > hate.value * 2);
  assert.equal(love.recipe, 'Mala Crayfish');
});
ok('recipe detection needs every ingredient', () => {
  const run = newRun(1), guest = { likes: [], hates: [] };
  assert.equal(dishPreview(['rice', 'egg', 'scallion'], 3, guest, run).recipe, 'Egg Fried Rice');
  assert.equal(dishPreview(['rice', 'egg'], 3, guest, run).recipe, null);
});
ok('every card played costs every guest 1 patience; unplay refunds', () => {
  const run = newRun(42); run.layer = 0;
  const b = startBattle(run, 'battle', makeRng(9));
  const before = b.guests.map(g => g.pat);
  b.hand = ['garlic', 'rice']; b.energy = 3;
  playCard(run, b, 0);
  assert.deepEqual(b.guests.map(g => g.pat), before.map(p => p - 1));
  unplayCard(run, b, 0);
  assert.deepEqual(b.guests.map(g => g.pat), before);
});
ok('walkout costs reputation; feeding full pays gold', () => {
  const run = newRun(42); run.layer = 0;
  const b = startBattle(run, 'battle', makeRng(9));
  b.guests[0].pat = 1; b.hand = ['garlic']; b.energy = 3;
  const rep0 = run.rep;
  playCard(run, b, 0);
  assert.equal(b.guests[0].gone, true); assert.ok(run.rep < rep0);
  const g = b.guests.find(x => !x.gone); g.app = 3; g.fed = 0;
  const gold0 = run.gold;
  serveDish(run, b, b.guests.indexOf(g));
  assert.equal(g.happy, true); assert.ok(run.gold > gold0);
});
ok('boss has three courses with changing tastes', () => {
  const run = newRun(42); run.layer = 14;
  const b = startBattle(run, 'boss', makeRng(9));
  const king = b.guests[0];
  assert.deepEqual(king.likes, ['fresh', 'sour']);
  for (let phase = 0; phase < 3; phase++) {
    king.app = 1; king.fed = 0; b.wok = ['rice'];
    serveDish(run, b, 0);
    if (phase < 2) assert.equal(king.phase, phase + 1);
  }
  assert.equal(king.happy, true); assert.equal(b.done, true);
});
ok('seed determinism: same seed, same map and opening hand', () => {
  const a = newRun(777), b = newRun(777);
  assert.deepEqual(JSON.stringify(a.map), JSON.stringify(b.map));
  a.layer = b.layer = 0;
  const ba = startBattle(a, 'battle', makeRng(5)), bb = startBattle(b, 'battle', makeRng(5));
  assert.deepEqual(ba.hand, bb.hand);
  assert.deepEqual(ba.guests.map(g => g.id), bb.guests.map(g => g.id));
});
ok('map: 15 layers, final room is boss, every node reachable', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const map = genMap(makeRng(seed));
    assert.equal(map.length, 15);
    assert.equal(map[14][0].type, 'boss');
    const seen = new Set([map[0][0].id]);
    for (const layer of map) for (const node of layer)
      if (seen.has(node.id)) node.next.forEach(id => seen.add(id));
    assert.ok(seen.has(map[14][0].id), 'boss reachable seed ' + seed);
    assert.ok(map.flat().every(node => node.layer === 14 || node.next.length >= 1));
  }
});
ok('end turn refills fire, cools heat, fires intents', () => {
  const run = newRun(42); run.layer = 0;
  const b = startBattle(run, 'battle', makeRng(9));
  b.energy = 0; b.heat = 6; b.guests[0].intent = 'hungry';
  const app0 = b.guests[0].app;
  endTurn(run, b);
  assert.equal(b.energy, b.maxEnergy); assert.equal(b.heat, 4);
  assert.equal(b.guests[0].app, app0 + 6); assert.equal(b.hand.length, 5);
});
ok('modes: daily seed is date-stable, boss rush queues 4 bosses, endless scales appetite', () => {
  assert.equal(dailySeed(new Date(2026, 11, 13)), 20261213);
  const rush = newRun(7, 'bossrush');
  assert.deepEqual(rush.bossQueue, BOSS_QUEUE);
  rush.layer = 14;
  const seen = [];
  for (let i = 0; i < 4; i++) { rush.bossIndex = i;
    seen.push(startBattle(rush, 'bossrush', makeRng(3)).guests[0].id); }
  assert.deepEqual(seen, ['inspector', 'rival', 'queen', 'king']);
  const calm = newRun(7, 'endless'); calm.layer = 0;
  const hungry = newRun(7, 'endless'); hungry.layer = 0; hungry.endlessNight = 3;
  const a = startBattle(calm, 'battle', makeRng(5)).guests[0].app;
  const b = startBattle(hungry, 'battle', makeRng(5)).guests[0].app;
  assert.ok(b > a, `${b} > ${a}`);
});
ok('new relics and flavour boosts change dish maths', () => {
  const run = newRun(1);
  const guest = { likes: [], hates: [] };
  const plain = dishPreview(['miso', 'wonton', 'perilla'], 3, guest, run);
  run.relics.push('dawncrate');
  const boosted = dishPreview(['miso', 'wonton', 'perilla'], 3, guest, run);
  assert.ok(boosted.value > plain.value);
});
console.log(`\n${n} tests passed`);
