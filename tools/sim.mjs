// Headless balance simulation: greedy / random / flavour-archetype bots, full runs.
import { newRun, startBattle, playCard, serveDish, endTurn, dishPreview, cardChoices, relicChoice,
  shopStock, rngOf, syncRng, cardOf, feedOf } from '../game/src/engine.js';
import { CARD, RELIC } from '../game/src/data.js';

function bestDish(run, b, rng, mode, flavour) {
  // try every ordered subset of up to 3 affordable hand cards (hand <= 7, cheap)
  const idx = b.hand.map((_, i) => i);
  let best = null;
  const subsets = [];
  const rec = (cur, rest) => { if (cur.length) subsets.push([...cur]);
    if (cur.length === 3) return;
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
        const p = dishPreview(wok, heat, g, run);
        const need = g.app - g.fed;
        let score = Math.min(p.value, need * 1.15) - cost * 2 - perm.length * 1.5;
        if (p.value >= need) score += 25 + Math.min(10, g.dmg * 2);
        if (g.pat <= 4) score += 12;
        if (mode === 'archetype' && p.flavors.includes(flavour)) score += 14;
        if (mode === 'random') score += rng() * 60;
        if (!best || score > best.score) best = { score, perm, gi, value: p.value };
      }
    }
  }
  return best;
}
function battle(run, type, rng, mode, flavour) {
  const b = startBattle(run, type, rng);
  let guard = 0;
  while (!b.done && run.rep > 0 && guard++ < 80) {
    let acted = true, inner = 0;
    while (acted && !b.done && inner++ < 6) {
      acted = false;
      const plan = bestDish(run, b, rng, mode, flavour);
      if (!plan) break;
      const g = b.guests[plan.gi];
      const urgent = b.guests.some(x => !x.gone && x.pat <= 3);
      // greedy waits for a fuller wok unless it can finish a guest or someone is about to leave
      const finishes = plan.value >= g.app - g.fed;
      if (mode !== 'random' && plan.perm.length < 3 && !finishes && !urgent && b.hand.length >= 3 && inner === 1 && b.energy >= 3) break;
      const sorted = [...plan.perm].sort((a, c) => c - a);
      // play in planned order: re-find indices as hand mutates
      const cards = plan.perm.map(i => b.hand[i]);
      for (const inst of cards) {
        const i = b.hand.indexOf(inst);
        if (i >= 0) playCard(run, b, i);
      }
      if (b.wok.length) { serveDish(run, b, plan.gi); acted = true; }
    }
    if (!b.done) endTurn(run, b);
  }
  return b;
}
function runOnce(seed, mode) {
  const run = newRun(seed);
  const rng = rngOf(run);
  const flavour = ['spicy','sweet','umami'][seed % 3];
  let node = run.map[0][0];
  for (let layer = 0; layer < 15 && run.rep > 0; layer++) {
    run.layer = layer; run.node = node.id;
    const type = node.type;
    if (type === 'battle' || type === 'elite' || type === 'boss') {
      const b = battle(run, type, rng, mode, flavour);
      if (run.rep <= 0) break;
      if (type === 'boss') { run.won = b.guests[0].happy; break; }
      const choices = cardChoices(run, rng, 3, type === 'elite');
      const pick = mode === 'random' ? rng.pick(choices)
        : choices.sort((a, c) => (CARD[c].feed + (mode==='archetype' && CARD[c].flavors.includes(flavour) ? 8 : 0))
            - (CARD[a].feed + (mode==='archetype' && CARD[a].flavors.includes(flavour) ? 8 : 0)))[0];
      if (run.deck.length < 26) run.deck.push(pick);
      if (type === 'elite') { const r = relicChoice(run, rng); if (r) run.relics.push(r); }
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
      node = mode === 'random' ? rng.pick(nexts)
        : nexts.sort((a, c) => scoreNode(run, c) - scoreNode(run, a))[0];
    }
  }
  syncRng(run, rng);
  return run;
}
function scoreNode(run, n) {
  return { battle: 3, elite: run.rep > 16 ? 5 : 0, shop: run.gold > 90 ? 5 : 2,
    rest: run.rep < 16 ? 6 : 3, event: 4, boss: 9 }[n.type];
}
const N = Number(process.argv[2] || 300);
for (const mode of ['greedy', 'random', 'archetype']) {
  let wins = 0, rep = 0, served = 0, walk = 0, perfect = 0, gold = 0, deck = 0, relics = 0, layers = 0;
  const t0 = Date.now();
  for (let s = 1; s <= N; s++) {
    const r = runOnce(s * 7919 + 13, mode);
    if (r.won) wins++;
    rep += Math.max(0, r.rep); served += r.stats.served; walk += r.stats.walkouts;
    perfect += r.stats.perfect; gold += r.gold; deck += r.deck.length; relics += r.relics.length; layers += r.layer;
  }
  console.log(`${mode}: win ${(100 * wins / N).toFixed(1)}% avgRep ${(rep / N).toFixed(1)} served ${(served / N).toFixed(1)} walkouts ${(walk / N).toFixed(2)} perfect ${(perfect / N).toFixed(1)} endGold ${(gold / N).toFixed(0)} deck ${(deck / N).toFixed(1)} relics ${(relics / N).toFixed(1)} avgLayer ${(layers / N).toFixed(1)} (${Date.now() - t0}ms)`);
}
