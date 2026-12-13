// Pure game logic: seeded RNG, map generation, battle rules, dish maths.
// No DOM here, so tools/sim.mjs can run thousands of headless runs against it.
import { CARD, CARDS, GUEST, GUESTS, RELIC, RELICS, RECIPES, STARTER, BOSS_PHASES } from './data.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const next = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  next.int = (n) => Math.floor(next() * n);
  next.pick = (a) => a[next.int(a.length)];
  next.shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = next.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  next.state = () => s;
  return next;
}
export const baseId = (inst) => inst.replace(/\+$/, '');
export const isUp = (inst) => inst.endsWith('+');
export const cardOf = (inst) => CARD[baseId(inst)];
export function feedOf(inst, run) {
  const c = cardOf(inst); let f = c.feed + (isUp(inst) ? 3 : 0);
  if (run && run.relics.includes('goldladle') && isUp(inst)) f += 3;
  if (run && run.relics.includes('steamer') && c.role === 'finish') f += 4;
  return f;
}

// ---------- map: 3 acts, 15 layers, branching lanes, final room last ----------
export function genMap(rng) {
  const plan = ['battle','battle','event','battle','elite','shop','battle','rest','battle','event','elite','shop','battle','rest','boss'];
  const layers = plan.map((type, i) => {
    const n = (i === 0 || i === plan.length - 1 || type === 'boss') ? 1 : 2 + (rng() < 0.45 ? 1 : 0);
    return Array.from({ length: n }, (_, lane) => ({ id: `${i}-${lane}`, layer: i, lane, type: varyType(type, i, rng), next: [] }));
  });
  for (let i = 0; i < layers.length - 1; i++) {
    for (const node of layers[i]) {
      const targets = layers[i + 1].filter(t => Math.abs(t.lane - node.lane) <= 1);
      node.next = (targets.length ? targets : layers[i + 1]).map(t => t.id);
    }
    // guarantee every next node is reachable
    for (const t of layers[i + 1]) if (!layers[i].some(n => n.next.includes(t.id)))
      layers[i][Math.min(t.lane, layers[i].length - 1)].next.push(t.id);
  }
  return layers;
}
function varyType(type, layer, rng) {
  if (layer > 0 && layer < 14 && type === 'battle' && rng() < 0.18) return rng() < 0.5 ? 'event' : 'shop';
  return type;
}
export const actOf = (layer) => layer < 5 ? 1 : layer < 10 ? 2 : 3;

export const MODES = {
  classic: { name: 'CLASSIC NIGHT', blurb: '15 floors to the King' },
  daily: { name: 'DAILY STALL', blurb: 'Same seed for every chef today' },
  endless: { name: 'ENDLESS NIGHT', blurb: 'The lane never ends - hungrier every night' },
  bossrush: { name: 'BOSS RUSH', blurb: 'Inspector, Rival, Queen, King - back to back' },
};
export const BOSS_QUEUE = ['inspector', 'rival', 'queen', 'king'];
export function dailySeed(date = new Date()) {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}
export function newRun(seed, mode = 'classic') {
  const rng = makeRng(seed);
  return { seed, mode, rngState: rng.state(), rep: 22, maxRep: 22, gold: 60,
    deck: [...STARTER], relics: [], map: genMap(rng), node: null, layer: -1,
    bossQueue: [...BOSS_QUEUE], bossIndex: 0, endlessNight: 0,
    recipesFound: [], stats: { served: 0, perfect: 0, walkouts: 0, goldEarned: 0, battles: 0 },
    tutorialDone: mode === 'bossrush', over: false, won: false };
}
export const rngOf = (run) => { const r = makeRng(run.rngState); return r; };
export function syncRng(run, rng) { run.rngState = rng.state(); }

// ---------- dish maths: order chain, heat, tastes, recipes ----------
export const ROLE_ORDER = { base: 0, main: 1, tech: 1, finish: 2 };
export function dishPreview(wok, heat, guest, run) {
  const cards = wok.map(cardOf);
  let base = wok.reduce((s, inst) => s + feedOf(inst, run), 0);
  let links = 0;
  for (let i = 0; i + 1 < cards.length; i++)
    if (ROLE_ORDER[cards[i].role] < ROLE_ORDER[cards[i + 1].role]) links++;
  if (cards.length === 3 && cards[0].role === 'base' && cards[2].role === 'finish') links += 1;
  const chainMul = 1 + links * (0.25 + (run.relics.includes('heirloom') ? 0.15 : 0));
  const burntAt = run.relics.includes('castiron') ? 8 : 7;
  let heatMul = 1, heatName = 'Gentle';
  if (heat >= burntAt) { heatMul = run.relics.includes('icebucket') ? 1 : 0.55; heatName = 'BURNT'; }
  else if (heat >= 5) { heatMul = 1.55; heatName = 'WOK HEI'; }
  else if (heat >= 3) { heatMul = 1.25; heatName = 'Fierce'; }
  const flavors = new Set(cards.flatMap(c => c.flavors));
  let tasteMul = 1; const notes = [];
  if (guest) {
    const liked = guest.likes.filter(f => flavors.has(f));
    if (liked.length) { tasteMul *= 1 + 0.22 * liked.length; notes.push('Loves ' + liked.join(' + ')); }
    const hated = guest.hates.filter(f => flavors.has(f));
    const pierce = cards.some(c => c.fx.pierce);
    if (hated.length && !pierce) { tasteMul *= 0.4; notes.push(guest.hiddenHates ? 'HATES ???!' : 'HATES ' + hated.join(' + ') + '!'); }
    if (hated.length && pierce) notes.push('Dislike ignored');
  }
  let boost = 1;
  if (flavors.has('spicy')) {
    if (run.relics.includes('chilijar')) boost *= 1.3;
    for (const c of cards) if (c.fx.spiceBoost) boost *= 1 + c.fx.spiceBoost;
  }
  if (flavors.has('sweet')) for (const c of cards) if (c.fx.sweetBoost) boost *= 1 + c.fx.sweetBoost;
  for (const f of ['fresh', 'sour', 'umami'])
    if (flavors.has(f)) for (const c of cards) if (c.fx[f + 'Boost']) boost *= 1 + c.fx[f + 'Boost'];
  if (flavors.has('sour') && run.relics.includes('picklecrock')) boost *= 1.3;
  if (flavors.has('fresh') && run.relics.includes('dawncrate')) boost *= 1.3;
  const recipe = RECIPES.filter(r => r.need.every(id => wok.some(w => baseId(w) === id)))
    .sort((a, b) => b.bonus - a.bonus)[0] || null;
  const recipeBonus = recipe ? recipe.bonus * (run.relics.includes('secretsauce') ? 2 : 1) : 0;
  const value = Math.max(1, Math.round(base * chainMul * heatMul * tasteMul * boost) + recipeBonus);
  return { value, base, links, chainMul, heatMul, heatName, tasteMul, boost, flavors: [...flavors],
    recipe: recipe ? recipe.name : null, recipeBonus, notes,
    name: recipe ? recipe.name : autoDishName(cards, flavors) };
}
function autoDishName(cards, flavors) {
  const main = cards.find(c => c.role === 'main') || cards[0];
  const adj = flavors.has('spicy') ? 'Fiery' : flavors.has('sweet') ? 'Honeyed' : flavors.has('sour') ? 'Tangy'
    : flavors.has('fresh') ? 'Garden' : flavors.has('umami') ? 'Savoury' : 'Midnight';
  return main ? `${adj} ${main.name}` : 'Empty Wok';
}

// ---------- battle ----------
export const REGULAR_IDS = GUESTS.filter(g => !['inspector', 'rival', 'queen', 'king'].includes(g.id)).map(g => g.id);
export const ELITE_IDS = ['inspector', 'rival', 'queen'];
export function startBattle(run, nodeType, rng) {
  const layer = run.layer, act = actOf(Math.max(0, layer));
  let guests;
  if (nodeType === 'boss') guests = [makeGuest('king', run, rng, act)];
  else if (nodeType === 'bossrush') guests = [makeGuest(run.bossQueue[run.bossIndex], run, rng, 2 + Math.min(1, run.bossIndex))];
  else if (nodeType === 'elite') guests = [makeGuest(rng.pick(ELITE_IDS), run, rng, act),
    makeGuest(rng.pick(REGULAR_IDS), run, rng, act)];
  else {
    const pool = REGULAR_IDS.map(id => GUEST[id]).filter(g => act === 1 ? g.app <= 32 : true);
    const n = layer === 0 ? 2 : (rng() < 0.55 ? 3 : 2);
    guests = rng.shuffle([...pool]).slice(0, n).map(g => makeGuest(g.id, run, rng, act));
  }
  const b = { type: nodeType, guests, draw: rng.shuffle([...run.deck]), hand: [], discard: [],
    wok: [], wokMeta: [], energy: 0, maxEnergy: 3 + (run.relics.includes('wokclock') ? 1 : 0), heat: 1,
    turn: 0, servedThisBattle: 0, basePlayed: false, log: [], done: false, target: 0 };
  drawCards(run, b, 5 + (run.relics.includes('foldtable') ? 1 : 0));
  b.energy = b.maxEnergy;
  run.stats.battles++;
  return b;
}
function makeGuest(id, run, rng, act) {
  const g = GUEST[id];
  const scale = [0, 1.85, 2.45, 3.0][act] * (run.relics.includes('wokclock') ? 1.1 : 1)
    * (run.relics.includes('stools') ? 0.92 : 1) * (1 + 0.18 * (run.endlessNight || 0));
  const boss = id === 'king';
  const bossScale = (run.relics.includes('wokclock') ? 1.1 : 1) * (run.relics.includes('stools') ? 0.92 : 1)
    * (1 + 0.18 * (run.endlessNight || 0));
  return { id, name: g.name, title: g.title, bossScale,
    app: Math.round((boss ? BOSS_PHASES[0].app : g.app) * (boss ? bossScale : scale)),
    fed: 0, pat: Math.max(5, g.pat - (act - 1) - (run.endlessNight || 0) + (run.relics.includes('neonsign') ? 3 : 0) + (run.relics.includes('stools') ? 2 : 0)),
    likes: boss ? [...BOSS_PHASES[0].likes] : [...g.likes], hates: boss ? [...BOSS_PHASES[0].hates] : [...g.hates],
    hiddenHates: id === 'inspector', dmg: g.dmg + 2, gold: g.gold, phase: 0, course: boss ? BOSS_PHASES[0].course : null,
    intent: g.intents[0], intentIdx: 0, gone: false, happy: false, fedThisTurn: false };
}
export const HAND_CAP = 10;
export function drawCards(run, b, n) {
  const drawn = [];
  for (let i = 0; i < n && b.hand.length < HAND_CAP; i++) {
    if (!b.draw.length) { if (!b.discard.length) break; b.draw = shuffleInPlace(b.discard.splice(0), run); }
    const inst = b.draw.pop(); b.hand.push(inst); drawn.push(inst);
  }
  return drawn;
}
function shuffleInPlace(a, run) { const r = rngOf(run); r.shuffle(a); syncRng(run, r); return a; }

// Play hand[index] into the wok. Returns event list for UI juice/sound.
// Every effect is recorded in wokMeta so unplayCard can reverse it exactly:
// taking a card back must never mint cards, energy, patience or heat.
export function playCard(run, b, index) {
  const inst = b.hand[index]; if (!inst || b.wok.length >= 3 || b.done || run.over) return null;
  const c = cardOf(inst);
  if (c.cost > b.energy) return null;
  b.energy -= c.cost; b.hand.splice(index, 1); b.wok.push(inst);
  const heatBefore = b.heat;
  b.heat = Math.max(0, Math.min(9, b.heat + 1 + (c.fx.heat || 0)));
  const meta = { heatDelta: b.heat - heatBefore, energyGain: c.fx.energy || 0,
    patienceGain: c.fx.patience || 0, drawn: [], wasBasePlayed: b.basePlayed, walkouts: [] };
  (b.wokMeta = b.wokMeta || []).push(meta);
  const ev = [{ t: 'play', card: inst }];
  // every card played, every guest's patience ticks down: the clock is your own hand
  for (const g of b.guests) if (!g.gone) g.pat -= 1;
  if (c.fx.draw) { meta.drawn.push(...drawCards(run, b, c.fx.draw)); ev.push({ t: 'draw', n: c.fx.draw }); }
  if (c.fx.energy) { b.energy += c.fx.energy; ev.push({ t: 'energy', n: c.fx.energy }); }
  if (c.fx.patience) for (const g of b.guests) if (!g.gone) g.pat += c.fx.patience;
  if (c.role === 'base' && !b.basePlayed) { b.basePlayed = true;
    if (run.relics.includes('cleaver')) meta.drawn.push(...drawCards(run, b, 1)); }
  const wo = checkWalkouts(run, b);
  meta.walkouts = wo.filter(e => e.t === 'walkout').map(e => ({ guest: e.guest, dmg: e.dmg }));
  ev.push(...wo);
  return ev;
}
export function unplayCard(run, b, wokIndex) {
  const inst = b.wok[wokIndex]; if (!inst || b.done || run.over) return false;
  const meta = (b.wokMeta || [])[wokIndex] || null;
  // Cards this card drew that were themselves played must come back first,
  // otherwise their effects would survive the reversal.
  if (meta) for (const d of [...meta.drawn].reverse()) {
    const inHand = b.hand.includes(d);
    const wi = b.wok.findIndex((w, i) => i !== wokIndex && w === d);
    if (!inHand && wi >= 0) { unplayCard(run, b, wi); wokIndex = b.wok.indexOf(inst); }
  }
  b.wok.splice(wokIndex, 1);
  if (b.wokMeta) b.wokMeta.splice(wokIndex, 1);
  b.hand.push(inst);
  b.energy += cardOf(inst).cost - (meta ? meta.energyGain : 0);
  b.heat = Math.max(0, Math.min(9, b.heat - (meta ? meta.heatDelta : 1)));
  for (const g of b.guests) if (!g.gone) g.pat += 1 - (meta ? meta.patienceGain : 0);
  if (meta) {
    // return drawn cards to the top of the draw pile, wherever they ended up
    for (const d of [...meta.drawn].reverse()) {
      let i = b.hand.slice(0, -1).lastIndexOf(d); // last slot is the card just taken back
      if (i >= 0) b.hand.splice(i, 1);
      else { i = b.discard.lastIndexOf(d); if (i >= 0) b.discard.splice(i, 1); else continue; }
      b.draw.push(d);
    }
    // a walkout caused by this very card is undone with it (misclick insurance)
    for (const w of meta.walkouts) {
      const g = b.guests[w.guest];
      if (g && g.gone && !g.happy) { g.gone = false; g.pat += 1 - meta.patienceGain;
        run.rep = Math.min(run.maxRep, run.rep + w.dmg); run.stats.walkouts--; }
    }
    b.basePlayed = meta.wasBasePlayed || b.wok.some(w => cardOf(w).role === 'base');
  }
  const ev = checkWalkouts(run, b);
  return ev.length ? ev : true;
}
export function serveDish(run, b, guestIdx) {
  const g = b.guests[guestIdx]; const dishSize = b.wok.length;
  if (!g || g.gone || !b.wok.length || b.done || run.over) return null;
  const p = dishPreview(b.wok, b.heat, g, run);
  const ev = [{ t: 'serve', guest: guestIdx, value: p.value, name: p.name, recipe: p.recipe,
    chainMul: p.chainMul, heatName: p.heatName, links: p.links }];
  const splashFrac = Math.max(...b.wok.map(w => cardOf(w).fx.splash || 0),
    (b.servedThisBattle === 0 && run.relics.includes('deliverbag')) ? 0.3 : 0);
  feedGuest(run, b, g, p.value, ev);
  if (splashFrac > 0) for (const o of b.guests) if (o !== g && !o.gone)
    feedGuest(run, b, o, Math.round(p.value * splashFrac), ev, true);
  for (const w of b.wok) {
    const c = cardOf(w);
    if (c.fx.rep) { run.rep = Math.min(run.maxRep, run.rep + c.fx.rep); ev.push({ t: 'rep', n: c.fx.rep }); }
    if (c.fx.gold) { gainGold(run, c.fx.gold); ev.push({ t: 'gold', n: c.fx.gold }); }
    if (c.fx.goldFierce && p.heatMul >= 1.25) { gainGold(run, c.fx.goldFierce); ev.push({ t: 'gold', n: c.fx.goldFierce }); }
  }
  if (p.flavors.includes('sweet') && run.relics.includes('plumtea'))
    { run.rep = Math.min(run.maxRep, run.rep + 1); ev.push({ t: 'rep', n: 1 }); }
  if (p.recipe && !run.recipesFound.includes(p.recipe)) run.recipesFound.push(p.recipe);
  b.discard.push(...b.wok); b.wok = []; b.wokMeta = []; b.heat = Math.max(0, b.heat - 3); b.servedThisBattle++;
  run.stats.served++;
  if (run.relics.includes('tipjar')) { gainGold(run, 4); ev.push({ t: 'gold', n: 4 }); }
  g.serves = (g.serves || 0) + 1;
  if (!g.gone) g.pat += Math.max(1, 4 - g.serves) + (run.relics.includes('teapot') ? 2 : 0); // diminishing patience back: no stall loop
  ev.push(...checkWalkouts(run, b));
  checkBattleDone(run, b, ev);
  return ev;
}
function feedGuest(run, b, g, value, ev, splash = false) {
  if (g.gone) return;
  g.fed += value; g.fedThisTurn = true;
  ev.push({ t: splash ? 'splash' : 'feed', guest: b.guests.indexOf(g), value });
  if (g.fed >= g.app) {
    const overflow = g.fed - g.app;
    if (g.id === 'king' && g.phase < 2) {
      g.phase++; const ph = BOSS_PHASES[g.phase];
      g.app = Math.round(ph.app * (g.bossScale || 1)); g.fed = 0; g.likes = [...ph.likes]; g.hates = [...ph.hates];
      g.course = ph.course; g.pat += 6;
      ev.push({ t: 'phase', phase: g.phase, course: ph.course });
      gainGold(run, 30); return;
    }
    g.gone = true; g.happy = true;
    const perfectAt = run.relics.includes('stampcard') ? 6 : 8;
    const tip = Math.round(g.gold * (overflow >= perfectAt ? 1.5 : 1) * (run.relics.includes('qrstand') ? 1.4 : 1));
    gainGold(run, tip);
    ev.push({ t: 'happy', guest: b.guests.indexOf(g), gold: tip, perfect: overflow >= perfectAt });
    if (g.intent === 'tip' && !g.tipPaid) { g.tipPaid = true; gainGold(run, 10); ev.push({ t: 'gold', n: 10 }); }
    if (overflow >= perfectAt) { run.stats.perfect++;
      if (run.relics.includes('lanterns')) run.rep = Math.min(run.maxRep, run.rep + 2); }
  }
}
export function gainGold(run, n) { run.gold += n; if (n > 0) run.stats.goldEarned += n; }
function checkWalkouts(run, b) {
  const ev = [];
  for (const g of b.guests) {
    if (!g.gone && g.pat <= 0) {
      g.gone = true; g.happy = false; run.stats.walkouts++;
      let dmg = g.dmg; if (run.relics.includes('apron')) dmg = Math.max(1, dmg - 1);
      run.rep -= dmg;
      ev.push({ t: 'walkout', guest: b.guests.indexOf(g), dmg });
    }
  }
  checkBattleDone(run, b, ev);
  return ev;
}
function checkBattleDone(run, b, ev) {
  if (!b.done && b.guests.every(g => g.gone)) {
    b.done = true;
    ev.push({ t: 'battleDone', boss: b.type === 'boss' || b.type === 'bossrush',
      happy: b.guests.filter(g => g.happy).length, total: b.guests.length });
  }
  if (run.rep <= 0) { run.over = true; run.won = false; }
}
export const INTENT_TEXT = {
  rush: ['RUSH', 'Leaves soon: -3 Patience at turn end'],
  impatient: ['IMPATIENT', '-2 Patience at turn end'],
  hungry: ['HUNGRY', 'Appetite +6 at turn end'],
  picky: ['PICKY', 'Gains a dislike at turn end'],
  tip: ['GENEROUS', '+10 gold if fed this turn'],
  heckle: ['HECKLING', 'Tosses a scallion into your wash basin'],
};
export function endTurn(run, b) {
  const ev = [];
  if (b.done || run.over) return ev;
  for (const g of b.guests) {
    if (g.gone) { // a guest fed full this turn still leaves the generous tip
      if (g.happy && g.intent === 'tip' && g.fedThisTurn && !g.tipPaid) { gainGold(run, 10); ev.push({ t: 'gold', n: 10 }); }
      g.fedThisTurn = false; continue;
    }
    const it = g.intent;
    if (it === 'rush') g.pat -= 3;
    else if (it === 'impatient') g.pat -= 2;
    else if (it === 'hungry') g.app += 6;
    else if (it === 'picky') {
      const pool = ['spicy','sweet','sour','umami','fresh'].filter(f => !g.hates.includes(f) && !g.likes.includes(f));
      if (pool.length) { const r = rngOf(run); g.hates.push(r.pick(pool)); syncRng(run, r); }
    } else if (it === 'tip' && g.fedThisTurn) { gainGold(run, 10); ev.push({ t: 'gold', n: 10 }); }
    else if (it === 'heckle') { b.discard.push('scallion'); ev.push({ t: 'heckle', guest: b.guests.indexOf(g) }); }
    g.fedThisTurn = false;
    const cycle = GUEST[g.id].intents; g.intentIdx = (g.intentIdx + 1) % cycle.length; g.intent = cycle[g.intentIdx];
  }
  ev.push(...checkWalkouts(run, b));
  if (b.done) return ev;
  b.discard.push(...b.hand); b.hand = [];
  b.turn++; b.energy = b.maxEnergy; b.heat = Math.max(0, b.heat - 2);
  drawCards(run, b, 5 + (run.relics.includes('foldtable') ? 1 : 0));
  ev.push({ t: 'turn', turn: b.turn });
  return ev;
}

// ---------- rewards / shop ----------
export function cardChoices(run, rng, n = 3, elite = false) {
  const pool = CARDS.filter(c => !STARTER.includes(c.id) || c.rarity !== 'c');
  const out = [];
  while (out.length < n) {
    const roll = rng();
    const rar = elite ? (roll < 0.5 ? 'r' : 'u') : (roll < 0.16 ? 'r' : roll < 0.52 ? 'u' : 'c');
    const c = rng.pick(pool.filter(x => x.rarity === rar));
    if (!out.includes(c.id)) out.push(c.id);
  }
  return out;
}
export function relicChoice(run, rng) {
  const pool = RELICS.filter(r => !run.relics.includes(r.id));
  return pool.length ? rng.pick(pool).id : null;
}
export function shopStock(run, rng) {
  const disc = run.relics.includes('luckycat') ? 0.75 : 1;
  const price = (base) => Math.round(base * disc);
  return { cards: cardChoices(run, rng, 4).map(id => ({ id, price: price({ c: 45, u: 75, r: 130 }[CARD[id].rarity]) })),
    relic: (() => { const id = relicChoice(run, rng); return id ? { id, price: price(RELIC[id].price) } : null; })(),
    removePrice: price(50), upgradePrice: price(60) };
}
