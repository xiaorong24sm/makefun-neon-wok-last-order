// Full playthrough QA: every card/guest/relic/recipe/intent triggered, all 4 modes to settlement.
import { newRun, startBattle, playCard, unplayCard, serveDish, endTurn, dishPreview,
  cardChoices, relicChoice, shopStock, rngOf, syncRng, cardOf, feedOf, dailySeed, genMap, makeRng }
  from '../game/src/engine.js';
import { CARD, CARDS, GUEST, GUESTS, RELIC, RELICS, RECIPES, EVENTS } from '../game/src/data.js';

let pass = 0; const fails = [];
const ok = (name, cond, extra = '') => { if (cond) pass++; else fails.push(name + (extra ? ' :: ' + extra : '')); };
const freshBattle = (relics = [], deck = null) => {
  const run = newRun(4242); run.relics = [...relics]; if (deck) run.deck = [...deck];
  run.layer = 6; const rng = rngOf(run); const b = startBattle(run, 'battle', rng); syncRng(run, rng);
  return { run, b };
};

// ---- 82 cards: play + serve each, preview finite, fx sane ----
for (const c of CARDS) {
  const { run, b } = freshBattle([], [c.id, 'rice', 'egg', 'scallion', 'garlic', 'pork', 'noodle', 'tofu', 'corn', 'yam', 'lotus', 'cabbage']);
  b.hand = [c.id]; b.energy = 9; b.guests.forEach(g => { g.pat = 99; g.app = 9999; });
  const pv = dishPreview([c.id], 5, b.guests[0], run);
  const ev = playCard(run, b, 0);
  const sev = b.wok.length ? serveDish(run, b, 0) : null;
  ok(`card ${c.id}`, !!ev && !!sev && Number.isFinite(pv.value) && pv.value >= 1 && b.wok.length === 0);
  ok(`card ${c.id} upgraded`, feedOf(c.id + '+', run) === c.feed + 3);
}
// unplay refunds
{ const { run, b } = freshBattle(); b.hand = ['pork']; b.energy = 3; const pat0 = b.guests[0].pat;
  playCard(run, b, 0); ok('unplay refund', unplayCard(run, b, 0) && b.energy === 3 && b.guests[0].pat === pat0); }

// ---- 18 guests: happy + walkout each (king: 3 phases) ----
for (const g of GUESTS) {
  const run = newRun(777); run.layer = 12;
  const rng = rngOf(run);
  let b;
  if (g.id === 'king') b = startBattle(run, 'boss', rng);
  else if (['inspector', 'rival', 'queen'].includes(g.id)) { run.bossQueue = [g.id]; run.bossIndex = 0; b = startBattle(run, 'bossrush', rng); }
  else { b = startBattle(run, 'battle', rng); b.guests = [b.guests[0]]; Object.assign(b.guests[0], { id: g.id, name: g.name, likes: [...g.likes], hates: [...g.hates] }); }
  syncRng(run, rng);
  const guest = b.guests[0]; guest.pat = 99;
  if (g.id === 'king') {
    for (let ph = 0; ph < 3; ph++) { guest.fed = guest.app - 1; b.wok = ['rice']; b.heat = 3; serveDish(run, b, 0); }
    ok('guest king 3 phases -> happy', guest.happy && guest.gone && b.done);
  } else {
    guest.fed = guest.app - 1; b.wok = ['rice']; b.heat = 3; serveDish(run, b, 0);
    ok(`guest ${g.id} happy`, guest.happy && guest.gone);
  }
  // walkout
  const r2 = newRun(778); r2.layer = 6; const rng2 = rngOf(r2); const b2 = startBattle(r2, 'battle', rng2); syncRng(r2, rng2);
  b2.guests = [b2.guests[0]]; Object.assign(b2.guests[0], { id: g.id, dmg: g.dmg + 1, pat: 1, gone: false, happy: false });
  const rep0 = r2.rep; b2.hand = ['egg']; b2.energy = 3; playCard(r2, b2, 0);
  ok(`guest ${g.id} walkout`, b2.guests[0].gone && !b2.guests[0].happy && r2.rep === rep0 - (g.dmg + 1));
}

// ---- 24 relics: trigger each ----
const relicChecks = {
  heirloom: () => dishPreview(['garlic', 'pork', 'scallion'], 3, null, { relics: ['heirloom'] }).chainMul >
                   dishPreview(['garlic', 'pork', 'scallion'], 3, null, { relics: [] }).chainMul,
  neonsign: () => freshBattle(['neonsign']).b.guests[0].pat > freshBattle([]).b.guests[0].pat,
  chilijar: () => dishPreview(['chilioil'], 3, null, { relics: ['chilijar'] }).value >
                  dishPreview(['chilioil'], 3, null, { relics: [] }).value,
  plumtea: () => { const { run, b } = freshBattle(['plumtea']); run.rep = 10; b.wok = ['sugar']; b.heat = 3;
    b.guests[0].app = 9999; serveDish(run, b, 0); return run.rep === 11; },
  foldtable: () => freshBattle(['foldtable']).b.hand.length === 6,
  qrstand: () => { const a = freshBattle([]), c = freshBattle(['qrstand']);
    for (const { run, b } of [a, c]) { b.guests = [b.guests[0]]; b.guests[0].app = 1; b.guests[0].pat = 99; b.wok = ['rice']; b.heat = 3; run.gold = 0; serveDish(run, b, 0); }
    return c.run.gold > a.run.gold; },
  castiron: () => dishPreview(['rice'], 7, null, { relics: ['castiron'] }).heatName === 'WOK HEI',
  steamer: () => feedOf('scallion', { relics: ['steamer'] }) === CARD.scallion.feed + 4,
  cleaver: () => { const { run, b } = freshBattle(['cleaver']); b.hand = ['garlic']; b.energy = 3;
    playCard(run, b, 0); return b.hand.length === 1; },
  apron: () => { const { run, b } = freshBattle(['apron']); b.guests = [b.guests[0]];
    b.guests[0].pat = 1; b.guests[0].dmg = 5; const r0 = run.rep; b.hand = ['egg']; b.energy = 3;
    playCard(run, b, 0); return run.rep === r0 - 4; },
  lanterns: () => { const { run, b } = freshBattle(['lanterns']); run.rep = 10; b.guests = [b.guests[0]];
    b.guests[0].app = 1; b.guests[0].pat = 99; b.wok = ['lobster']; b.heat = 5; serveDish(run, b, 0); return run.rep === 12; },
  icebucket: () => dishPreview(['rice'], 8, null, { relics: ['icebucket'] }).heatMul === 1,
  secretsauce: () => dishPreview(['rice', 'egg', 'scallion'], 3, null, { relics: ['secretsauce'] }).recipeBonus ===
                     2 * dishPreview(['rice', 'egg', 'scallion'], 3, null, { relics: [] }).recipeBonus,
  deliverbag: () => { const { run, b } = freshBattle(['deliverbag']); b.guests.forEach(g => { g.app = 9999; g.pat = 99; });
    b.wok = ['rice']; b.heat = 3; const ev = serveDish(run, b, 0); return ev.some(e => e.t === 'splash'); },
  luckycat: () => { const run = newRun(99); const s1 = shopStock(run, makeRng(5));
    run.relics = ['luckycat']; const s2 = shopStock(run, makeRng(5));
    return s2.cards[0].price < s1.cards[0].price; },
  stools: () => { const a = freshBattle([]).b.guests[0], c = freshBattle(['stools']).b.guests[0];
    return c.pat > a.pat && c.app < a.app; },
  wokclock: () => freshBattle(['wokclock']).b.maxEnergy === 4,
  goldladle: () => feedOf('rice+', { relics: ['goldladle'] }) === CARD.rice.feed + 6,
  teapot: () => { const a = freshBattle([]), c = freshBattle(['teapot']);
    for (const { run, b } of [a, c]) { b.guests[0].app = 9999; b.guests[0].pat = 50; b.wok = ['rice']; b.heat = 3; serveDish(run, b, 0); }
    return c.b.guests[0].pat === a.b.guests[0].pat + 2; },
  stampcard: () => { const { run, b } = freshBattle(['stampcard']); b.guests = [b.guests[0]];
    b.guests[0].app = 10; b.guests[0].pat = 99; b.guests[0].likes = []; b.guests[0].hates = []; b.wok = ['beef']; b.heat = 5; // value 16, overflow 6
    const ev = serveDish(run, b, 0); return ev.some(e => e.t === 'happy' && e.perfect); },
  picklecrock: () => dishPreview(['vinegar'], 3, null, { relics: ['picklecrock'] }).value >
                     dishPreview(['vinegar'], 3, null, { relics: [] }).value,
  dawncrate: () => dishPreview(['bokchoy'], 3, null, { relics: ['dawncrate'] }).value >
                   dishPreview(['bokchoy'], 3, null, { relics: [] }).value,
  tipjar: () => { const { run, b } = freshBattle(['tipjar']); b.guests[0].app = 9999; b.guests[0].pat = 99;
    b.wok = ['rice']; b.heat = 3; const g0 = run.gold; serveDish(run, b, 0); return run.gold === g0 + 4; },
  chalkmenu: () => { const run = newRun(31); run.relics = ['chalkmenu'];
    return cardChoices(run, makeRng(7), 4, true).length === 4; },
};
for (const r of RELICS) {
  let res = false; try { res = !!relicChecks[r.id](); } catch (e) { res = false; }
  ok(`relic ${r.id}`, res);
}

// ---- 16 recipes + 12 events + 6 intents ----
for (const r of RECIPES) {
  const pv = dishPreview(r.need, 5, null, { relics: [] });
  ok(`recipe ${r.name}`, pv.recipe === r.name && pv.recipeBonus === r.bonus);
}
for (const e of EVENTS) ok(`event ${e.id}`, e.choices.length >= 2 && e.choices.every(c => c.label && c.fx));
for (const intent of ['rush', 'impatient', 'hungry', 'picky', 'tip', 'heckle']) {
  const { run, b } = freshBattle(); b.guests = [b.guests[0]];
  const g = b.guests[0]; g.intent = intent; g.pat = 50; g.app = 100; g.fedThisTurn = true;
  const before = { pat: g.pat, app: g.app, hates: g.hates.length, gold: run.gold, disc: b.discard.length };
  endTurn(run, b);
  const changed = g.pat !== before.pat || g.app !== before.app || g.hates.length !== before.hates ||
    run.gold !== before.gold || b.discard.length > before.disc;
  ok(`intent ${intent}`, changed);
}

// ---- greedy bot (same policy family as tools/sim.mjs) ----
function bestDish(run, b) {
  const idx = b.hand.map((_, i) => i); let best = null; const subsets = [];
  const rec = (cur, rest) => { if (cur.length) subsets.push([...cur]); if (cur.length === 3) return;
    for (let i = 0; i < rest.length; i++) rec([...cur, rest[i]], rest.slice(i + 1)); };
  rec([], idx);
  for (const sub of subsets) {
    const cost = sub.reduce((s, i) => s + cardOf(b.hand[i]).cost, 0);
    if (cost > b.energy) continue;
    const perms = sub.length === 1 ? [sub] : sub.flatMap(a => sub.filter(x => x !== a).map(c => [a, c]))
      .concat(sub.length === 3 ? [[sub[0],sub[1],sub[2]],[sub[0],sub[2],sub[1]],[sub[1],sub[0],sub[2]],
        [sub[1],sub[2],sub[0]],[sub[2],sub[0],sub[1]],[sub[2],sub[1],sub[0]]] : []);
    for (const perm of [...new Set(perms.map(p => p.join(',')))].map(s => s.split(',').map(Number))) {
      if (perm.length !== sub.length) continue;
      const wok = perm.map(i => b.hand[i]);
      const heat = Math.min(9, b.heat + perm.length + wok.reduce((s, w) => s + (cardOf(w).fx.heat || 0), 0));
      for (let gi = 0; gi < b.guests.length; gi++) {
        const g = b.guests[gi]; if (g.gone) continue;
        const p = dishPreview(wok, heat, g, run); const need = g.app - g.fed;
        let score = Math.min(p.value, need * 1.15) - cost * 2 - perm.length * 1.5;
        if (p.value >= need) score += 25 + Math.min(10, g.dmg * 2);
        if (g.pat <= 4) score += 12;
        if (!best || score > best.score) best = { score, perm, gi, value: p.value };
      }
    }
  }
  return best;
}
function battle(run, type, rng) {
  const b = startBattle(run, type, rng); let guard = 0;
  while (!b.done && run.rep > 0 && guard++ < 80) {
    let acted = true, inner = 0;
    while (acted && !b.done && inner++ < 6) {
      acted = false;
      const plan = bestDish(run, b); if (!plan) break;
      const g = b.guests[plan.gi];
      const urgent = b.guests.some(x => !x.gone && x.pat <= 3);
      const finishes = plan.value >= g.app - g.fed;
      if (plan.perm.length < 3 && !finishes && !urgent && b.hand.length >= 3 && inner === 1 && b.energy >= 3) break;
      for (const inst of plan.perm.map(i => b.hand[i])) { const i = b.hand.indexOf(inst); if (i >= 0) playCard(run, b, i); }
      if (b.wok.length) { serveDish(run, b, plan.gi); acted = true; }
    }
    if (!b.done) endTurn(run, b);
  }
  return b;
}
function reward(run, rng, elite) {
  const choices = cardChoices(run, rng, run.relics.includes('chalkmenu') ? 4 : 3, elite);
  const pick = choices.sort((a, c) => CARD[c].feed - CARD[a].feed)[0];
  if (run.deck.length < 26) run.deck.push(pick);
  if (elite) { const r = relicChoice(run, rng); if (r) run.relics.push(r); }
}
function mapRun(seed, mode, maxNights = 1) {
  const run = newRun(seed, mode); const rng = rngOf(run); let nights = 0;
  while (true) {
    let node = run.map[0][0];
    for (let layer = 0; layer < 15 && run.rep > 0; layer++) {
      run.layer = layer; run.node = node.id; const type = node.type;
      if (type === 'battle' || type === 'elite' || type === 'boss') {
        const b = battle(run, type, rng);
        if (run.rep <= 0) break;
        if (type === 'boss') { run.won = b.guests[0].happy; break; }
        reward(run, rng, type === 'elite');
      } else if (type === 'shop') {
        const s = shopStock(run, rng);
        for (const item of s.cards.sort((a, c) => CARD[c.id].feed - CARD[a.id].feed))
          if (run.gold >= item.price + 40 && run.deck.length < 26) { run.gold -= item.price; run.deck.push(item.id); break; }
        if (s.relic && run.gold >= s.relic.price) { run.gold -= s.relic.price; run.relics.push(s.relic.id); }
        if (run.gold >= s.removePrice && run.deck.length > 14) {
          run.gold -= s.removePrice;
          const i = run.deck.findIndex(d => d === 'rice' || d === 'bokchoy');
          if (i >= 0) run.deck.splice(i, 1);
        }
      } else if (type === 'rest') {
        if (run.rep < 18) run.rep = Math.min(run.maxRep, run.rep + 8);
        else { const i = run.deck.findIndex(d => !d.endsWith('+')); if (i >= 0) run.deck[i] += '+'; }
      } else if (type === 'event') {
        const roll = rng();
        if (roll < 0.35) run.rep = Math.min(run.maxRep, run.rep + 3);
        else if (roll < 0.6) { const r = relicChoice(run, rng); if (r) run.relics.push(r); }
        else if (roll < 0.85) run.deck.push(rng.pick(cardChoices(run, rng, 3)));
        else run.gold += 30;
      }
      if (layer < 14) {
        const nexts = node.next.map(id => run.map[layer + 1].find(n => n.id === id));
        const score = n => ({ battle: 3, elite: run.rep > 16 ? 5 : 0, shop: run.gold > 90 ? 5 : 2,
          rest: run.rep < 16 ? 6 : 3, event: 4, boss: 9 })[n.type];
        node = nexts.sort((a, c) => score(c) - score(a))[0];
      }
    }
    nights++;
    if (mode === 'endless' && run.won && run.rep > 0 && nights < maxNights) {
      run.endlessNight++; run.map = genMap(rng); run.layer = -1; run.node = null;
      run.rep = Math.min(run.maxRep, run.rep + 6); run.won = false; continue;
    }
    break;
  }
  run.over = true; syncRng(run, rng);
  return { run, nights };
}
// Classic: find a winning seed, full run to settlement
let classic = null;
for (let s = 1; s <= 40 && !classic; s++) { const r = mapRun(s * 7919 + 13, 'classic'); if (r.run.won) classic = { seed: s * 7919 + 13, ...r }; }
ok('classic full playthrough win', !!classic, classic ? `seed ${classic.seed} rep ${classic.run.rep}` : 'no win in 40 seeds');
console.log('classic:', classic ? `WIN seed=${classic.seed} rep=${classic.run.rep} deck=${classic.run.deck.length} relics=${classic.run.relics.length} served=${classic.run.stats.served}` : 'NO WIN');
// Daily: deterministic + to settlement
const dSeed = dailySeed(new Date(2026, 11, 13));
const d1 = mapRun(dSeed, 'daily'), d2 = mapRun(dSeed, 'daily');
ok('daily deterministic', JSON.stringify(d1.run.map) === JSON.stringify(d2.run.map) && d1.run.won === d2.run.won && d1.run.rep === d2.run.rep);
console.log(`daily: seed=${dSeed} ${d1.run.won ? 'WIN' : 'LOSE'} rep=${d1.run.rep} layer=${d1.run.layer}`);
// Endless: survive into night 2+
let endless = null;
for (let s = 1; s <= 60 && !endless; s++) { const r = mapRun(s * 104729 + 555, 'endless', 3); if (r.nights >= 2) endless = { seed: s * 104729 + 555, ...r }; }
ok('endless reaches night 2', !!endless);
console.log('endless:', endless ? `nights=${endless.nights} seed=${endless.seed} finalRep=${endless.run.rep} wonLast=${endless.run.won}` : 'never cleared night 1 in 60');
// Boss Rush: 4 bosses back to back with elite rewards between
function bossRush(seed) {
  const run = newRun(seed, 'bossrush'); const rng = rngOf(run); const log = [];
  while (run.bossIndex < run.bossQueue.length && run.rep > 0) {
    run.layer = 10 + run.bossIndex;
    const b = battle(run, 'bossrush', rng);
    log.push(`${run.bossQueue[run.bossIndex]}:${b.guests[0].happy ? 'fed' : 'walked'}(rep ${run.rep})`);
    if (!b.guests[0].happy || run.rep <= 0) break;
    run.bossIndex++;
    if (run.bossIndex < run.bossQueue.length) reward(run, rng, true);
  }
  run.won = run.bossIndex >= run.bossQueue.length; run.over = true; syncRng(run, rng);
  return { run, log };
}
let rush = null, rushBest = null;
for (let s = 1; s <= 80; s++) { const r = bossRush(s * 31 + 7);
  if (!rushBest || r.run.bossIndex > rushBest.run.bossIndex) rushBest = { seed: s * 31 + 7, ...r };
  if (r.run.won) { rush = { seed: s * 31 + 7, ...r }; break; } }
ok('boss rush clearable', !!rush, rushBest ? `best ${rushBest.log.join(' ')}` : '');
console.log('bossrush:', rush ? `WIN seed=${rush.seed} ${rush.log.join(' ')}` : `NO CLEAR in 80, best: ${rushBest.log.join(' ')}`);
// save/load roundtrip
{ const r = mapRun(12345, 'classic').run; const back = JSON.parse(JSON.stringify(r));
  ok('save roundtrip', back.deck.length === r.deck.length && back.map.length === 15); }

console.log(`\nQA: ${pass} passed, ${fails.length} failed`);
for (const f of fails) console.log('FAIL', f);
process.exit(fails.length ? 1 : 0);
