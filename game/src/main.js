// Neon Wok: Last Order - UI flow. Engine in engine.js, scene in scene.js, art in art.js.
import { CARD, GUEST, RELIC, EVENTS, FLAVOR_COLOR } from './data.js';
import { newRun, startBattle, playCard, unplayCard, serveDish, endTurn, dishPreview,
  cardChoices, relicChoice, shopStock, rngOf, syncRng, cardOf, feedOf, baseId, isUp, INTENT_TEXT, actOf, gainGold,
  MODES, dailySeed, genMap } from './engine.js';
import { Scene } from './scene.js';
import { AudioEngine } from './audio.js';
import { icon, guestArt } from './art.js';

const $ = (s, el = document) => el.querySelector(s);
const ui = $('#ui');
const fx = $('#fx'); // banners/floaters: outside #ui, survives re-renders
const scene = new Scene($('#scene'));
const audio = new AudioEngine();
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let run = null, battle = null, screen = 'title', target = 0, pending = null;
let muted = false, toastMsg = '', resolving = false;
let runGen = 0; // bumped on every run switch: stale timers from a previous run bail out
let lockUntil = 0; // brief click lock after a screen change, so a double-click cannot
                   // fall through onto whatever element lands under the cursor
const locked = () => performance.now() < lockUntil;
const lockBriefly = (ms = 320) => { lockUntil = Math.max(lockUntil, performance.now() + ms); };
const lastAction = {};
const debounced = (key, ms) => { const now = performance.now();
  if (now - (lastAction[key] || 0) < ms) return true; lastAction[key] = now; return false; };
// Comfort settings: shake / flash / motion / volume, persisted, and seeded
// from prefers-reduced-motion on first visit. Effects never change rules,
// balance or timing; with motion off the game plays identically, calmer.
const comfort = (() => {
  const base = { shake: true, flash: true, motion: 'full', volume: 0.55 };
  try {
    const saved = JSON.parse(localStorage.getItem('neon-wok-comfort'));
    if (saved && typeof saved === 'object') return {
      shake: typeof saved.shake === 'boolean' ? saved.shake : base.shake,
      flash: typeof saved.flash === 'boolean' ? saved.flash : base.flash,
      motion: ['full', 'reduced', 'off'].includes(saved.motion) ? saved.motion : base.motion,
      volume: Number.isFinite(saved.volume) ? Math.max(0, Math.min(1, saved.volume)) : base.volume };
  } catch (e) {}
  if (matchMedia('(prefers-reduced-motion: reduce)').matches)
    return { ...base, shake: false, flash: false, motion: 'reduced' };
  return base;
})();
function applyComfort() {
  $('#stage').classList.toggle('reduce-motion', comfort.motion !== 'full');
  scene.reduced = comfort.motion !== 'full';
  scene.particleScale = comfort.motion === 'full' ? 1 : comfort.motion === 'reduced' ? 0.4 : 0.12;
  if (!comfort.shake || comfort.motion === 'off') scene.shake = 0;
  audio.setVolume(comfort.volume);
  try { localStorage.setItem('neon-wok-comfort', JSON.stringify(comfort)); } catch (e) {}
}

function fit() {
  scene.resize();
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  // translate first: grid centring alone crops the stage in small windows
  $('#stage').style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener('resize', fit); fit(); applyComfort();
let lastT = performance.now();
(function loop(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
  scene.heat = battle && screen === 'battle' ? battle.heat : 3;
  scene.mode = screen;
  scene.frame(dt);
  requestAnimationFrame(loop);
})(lastT);

const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function save() {
  if (run && !SHOT && !run.over && screen !== 'title' && screen !== 'over' && !(battle && battle.done))
    try { localStorage.setItem('neon-wok-save', JSON.stringify({ run, screen, battle, pending, target })); } catch (e) {}
}
// Transition saves: written the moment a battle is decided / a run ends, so a
// refresh during the celebration delay restores the reward / result screen
// exactly instead of rolling back to the pre-serve battle (or losing the run).
function forceSave(nextScreen, nextBattle, nextPending) {
  if (SHOT) return;
  try { localStorage.setItem('neon-wok-save',
    JSON.stringify({ run, screen: nextScreen, battle: nextBattle, pending: nextPending, target })); } catch (e) {}
}
const isCardInst = (inst) => typeof inst === 'string' && !!CARD[baseId(inst)];
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem('neon-wok-save'));
    const r = s && s.run;
    const ok = r && MODES[r.mode] && isNum(r.rep) && isNum(r.maxRep) && r.maxRep > 0
      && isNum(r.gold) && r.gold >= 0 && isNum(r.seed) && isNum(r.rngState)
      && Number.isInteger(r.layer) && r.layer >= -1 && r.layer <= 14
      && Array.isArray(r.deck) && r.deck.length >= 5 && r.deck.every(isCardInst)
      && Array.isArray(r.relics) && r.relics.every(id => RELIC[id])
      && new Set(r.relics).size === r.relics.length
      && Array.isArray(r.map) && r.map.length === 15
      && r.map.every((layer, i) => Array.isArray(layer) && layer.length >= 1 && layer.every(n =>
        n && n.id === i + '-' + n.lane && ['battle','elite','shop','rest','event','boss'].includes(n.type)
        && Array.isArray(n.next) && n.next.every(id => typeof id === 'string')))
      && Array.isArray(r.recipesFound) && r.recipesFound.every(x => typeof x === 'string')
      && r.stats && ['served','perfect','walkouts','goldEarned','battles'].every(k => isNum(r.stats[k]))
      && Number.isInteger(r.bossIndex) && r.bossIndex >= 0 && r.bossIndex <= 4
      && Number.isInteger(r.endlessNight) && r.endlessNight >= 0
      && ['map','battle','reward','shop','rest','event','over'].includes(s.screen)
      && (!s.battle || (Array.isArray(s.battle.guests) && s.battle.guests.length >= 1
        && s.battle.guests.every(g => g && GUEST[g.id] && isNum(g.app) && g.app > 0 && isNum(g.fed) && isNum(g.pat)
          && Array.isArray(g.likes) && Array.isArray(g.hates))
        && ['hand','wok','draw','discard'].every(k => Array.isArray(s.battle[k]) && s.battle[k].every(isCardInst))
        && s.battle.wok.length <= 3 && isNum(s.battle.energy) && isNum(s.battle.heat)))
      && (!s.pending || (typeof s.pending === 'object'
        && (!s.pending.choices || (Array.isArray(s.pending.choices) && s.pending.choices.every(id => CARD[id])))
        && (!s.pending.relic || RELIC[s.pending.relic])
        && (!s.pending.stock || (Array.isArray(s.pending.stock.cards)
          && s.pending.stock.cards.every(c => c && CARD[c.id] && isNum(c.price) && c.price >= 0)
          && (!s.pending.stock.relic || (RELIC[s.pending.stock.relic.id] && isNum(s.pending.stock.relic.price)))))
        && (!s.pending.event || (s.pending.event && Array.isArray(s.pending.event.choices)
          && EVENTS.some(e => e.id === s.pending.event.id)))))
      && (s.target === undefined || (Number.isInteger(s.target) && s.target >= 0 && s.target <= 2));
    return ok ? s : null; }
  catch (e) { return null; }
}
function toast(msg) { toastMsg = msg; render(); setTimeout(() => { if (toastMsg === msg) { toastMsg = ''; render(); } }, 2400); }
// Juice tiers, scaled to event size; most frames stay calm. Layered within
// ~100ms of the input: sound first, then particles/floater/number tween.
//   tiny  play/unplay/target  same-frame slot pop + pitch-varied sizzle, NO shake
//   small serve / end turn    plate flight or steam vent, trauma 0.22
//   big   recipe / guest full hit-stop 70ms, confetti, trauma 0.45
//   huge  perfect/walkout/boss phase  hit-stop 90ms, banner/flash, trauma 0.8
// Shake moves the canvas scene only; the DOM HUD is never shaken.
function juice(tier) {
  const trauma = { tiny: 0, small: 0.22, big: 0.45, huge: 0.8 }[tier] || 0;
  if (comfort.shake && comfort.motion !== 'off')
    scene.shake = Math.max(scene.shake, trauma * (comfort.motion === 'reduced' ? 0.4 : 1));
  if ((tier === 'big' || tier === 'huge') && comfort.motion === 'full')
    scene.hitStop = Math.max(scene.hitStop, tier === 'huge' ? 0.09 : 0.07);
}
let lastFlash = 0;
function flashBad() { // vignette flash: comfort-gated, never more than ~3/sec
  if (!comfort.flash || comfort.motion === 'off') return;
  const now = performance.now();
  if (now - lastFlash < 340) return;
  lastFlash = now;
  const v = $('#vignette-bad');
  if (v) { v.style.opacity = comfort.motion === 'reduced' ? 0.45 : 1;
    setTimeout(() => v.style.opacity = 0, 420); }
}

// ---------- terminology layer ----------
// Every keyword in the HUD explains itself on hover / tap / focus.
// One dictionary feeds the tooltips and the Help glossary, so the two
// can never drift apart. Numbers match engine.js exactly.
const TERMS = {
  base: ['BASE - FIRST', 'Oil and aromatics (garlic, chili oil, ginger). Play a base first to start the flavour chain.'],
  main: ['MAIN', 'The body of the dish (rice, noodles, protein). Play it second, after a base, for a chain link.'],
  finish: ['FINISH - LAST', 'Garnish and sauce (scallion, peanut, vinegar). Play it last to complete the chain.'],
  technique: ['TECHNIQUE', 'A cooking move, not an ingredient. It can go anywhere in the wok and often draws cards, moves heat or buys patience.'],
  feed: ['FEED', 'The card base value before multipliers. The dish preview shows the final number after chain, heat and tastes.'],
  fire: ['FIRE (energy)', 'Your energy each turn. Cards cost 0-2 Fire; it refills when you end the turn.'],
  heat: ['HEAT', 'Every card played adds heat. Serving vents 3, ending the turn vents 2. Heat zones multiply the dish.'],
  gentle: ['GENTLE heat 0-2', 'Safe but plain: x1.0. Fine for a quick small dish.'],
  fierce: ['FIERCE heat 3-4', 'The sweet spot starts here: x1.25 to the whole dish.'],
  wokhei: ['WOK HEI heat 5-6', 'Breath of the wok: x1.55. The best zone - serve before it tips over.'],
  burnt: ['BURNT heat 7+', 'Too far: the dish collapses to x0.55. Serve now, or cool it with a blanch / ice bath card.'],
  chain: ['FLAVOUR CHAIN', 'Correct order multiplies the dish: +25% per link. Base then main, or main then finish, is 1 link; a full base-main-finish is 3 links, x1.75 before heat.'],
  appetite: ['APPETITE', 'How much food this guest needs. Fill the bowl to 100% and they leave happy and pay gold.'],
  patience: ['PATIENCE', 'Their clock. Every card you play costs every guest 1 patience, and their intent fires at turn end. At 0 they walk out.'],
  rep: ['REP (reputation)', 'Your life. Walkouts and bad choices cost it; at 0 the night ends. Rest stops and kind dishes restore it.'],
  gold: ['GOLD', 'Spend it at supply shops on cards, relics, upgrades and removing weak cards. Fed guests pay it.'],
  cards: ['CARDS', 'Your deck size. A lean deck draws its best cards more often; clear stock at shops and rest stops.'],
  deck: ['DECK (draw pile)', 'Cards left to draw. When it runs out, the washed pile is shuffled back in.'],
  washed: ['WASHED (discard)', 'Played and discarded cards, like dishes in the wash basin. They shuffle back when the deck empties.'],
  relics: ['RELICS', 'Permanent rule-benders for the whole run: wider heat zones, bigger chains, cheaper shops. Elites and shops grant them.'],
  loves: ['LOVES a taste', 'Each loved taste in the dish feeds +22%. Match the guest, not just the chain.'],
  hates: ['HATES a taste', 'One hated taste in the dish cuts it to 40%. The inspector hides his hates until you learn them.'],
  overfeed: ['OVERFEED', 'Serving more than the appetite left. A little over is fine; 8+ over is a PERFECT dish.'],
  perfect: ['PERFECT dish', 'Overflow the appetite by 8 or more: 1.5x gold tip, and some relics restore reputation.'],
  recipe: ['SECRET RECIPE', 'A hidden card combination (16 exist, e.g. chili oil + crayfish). It names the dish and adds flat bonus feed.'],
  serve: ['SERVE value', 'What this dish will actually feed after chain, heat, tastes and recipe. Compare it with APPETITE LEFT.'],
  intent: ['INTENT', 'What this guest will do at turn end. Plan around it: rushers need food now, generous guests tip if fed this turn.'],
  rush: ['RUSH', 'Leaves soon: -3 patience at turn end. Feed them first or lose them.'],
  impatient: ['IMPATIENT', '-2 patience at turn end. Do not dawdle.'],
  hungry: ['HUNGRY', 'Appetite +6 at turn end: the bowl grows. Feed them before it balloons.'],
  picky: ['PICKY', 'Gains a new dislike at turn end. Serve a clean dish now, before the rules change.'],
  generous: ['GENEROUS', '+10 gold if fed full this turn. Worth finishing them right now.'],
  heckling: ['HECKLING', 'Tosses a junk scallion into your washed pile at turn end. Harmless once, clogging over time.'],
  elite: ['ELITE guest', 'A harder guest with a bigger appetite and a relic reward. Worth it if your deck is ready.'],
};
const term = (key, label) => `<span class="term" data-term="${key}">${label}</span>`;
let tipEl = null;
function hideTip() { if (tipEl) { tipEl.remove(); tipEl = null; } }
function showTip(el) {
  const def = TERMS[el.dataset.term];
  if (!def) return;
  hideTip();
  tipEl = document.createElement('div');
  tipEl.id = 'termtip';
  tipEl.innerHTML = `<b>${esc(def[0])}</b><p>${esc(def[1])}</p>`;
  $('#stage').appendChild(tipEl);
  const stage = $('#stage').getBoundingClientRect(), scale = stage.width / 1280;
  const r = el.getBoundingClientRect();
  const ex = (r.left - stage.left) / scale, ey = (r.top - stage.top) / scale, ew = r.width / scale;
  const tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
  tipEl.style.left = Math.min(Math.max(8, ex + ew / 2 - tw / 2), 1280 - tw - 8) + 'px';
  let y = ey - th - 12;
  if (y < 58) y = ey + r.height / scale + 12;
  tipEl.style.top = Math.min(y, 720 - th - 8) + 'px';
}
{ // one delegated layer for every screen; capture click so a term tap
  // never also plays the card / retargets the guest underneath it
  const stageEl = $('#stage');
  stageEl.addEventListener('pointerover', (e) => {
    const t = e.target.closest && e.target.closest('[data-term]');
    if (t) showTip(t);
  });
  stageEl.addEventListener('pointerout', (e) => {
    const t = e.target.closest && e.target.closest('[data-term]');
    if (t && !t.contains(e.relatedTarget)) hideTip();
  });
  stageEl.addEventListener('focusin', (e) => {
    const t = e.target.closest && e.target.closest('[data-term]');
    if (t) showTip(t);
  });
  stageEl.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-term]');
    if (t) { e.preventDefault(); e.stopPropagation(); showTip(t); }
    else hideTip();
  }, true);
}

// ---------- shared components ----------
const ROLE_LABEL = { base: 'BASE - FIRST', main: 'MAIN', finish: 'FINISH - LAST', tech: 'TECHNIQUE' };
const ROLE_COLOR = { base: '#8a5210', main: '#c22f1d', finish: '#1f7a4d', tech: '#256b86' };
function cardHTML(inst, cls = '', attrs = '', keyNum = 0) {
  const c = cardOf(inst), up = isUp(inst);
  const flavs = c.flavors.length ? c.flavors.map(f => `<i style="background:${FLAVOR_COLOR[f]}" title="${f}"></i>`).join('')
    : '<i style="background:#d9c49a"></i>';
  return `<div class="card ${c.rarity}${up ? ' up' : ''} ${cls}" ${attrs}>
    <div class="cost">${c.cost}</div>
    <div class="role" style="background:${ROLE_COLOR[c.role]}">${term(c.role, ROLE_LABEL[c.role])}</div>
    <div class="art" style="background:radial-gradient(90px 60px at 50% 28%, #fffaf0, transparent 74%),linear-gradient(160deg, ${c.color}40, ${c.color}9e)">${icon(c.icon, 92)}</div>
    <h4>${esc(c.name)}${up ? ' +' : ''}</h4>
    <div class="feed">${term('feed', 'FEED')} ${feedOf(inst, run)}${c.flavors.length ? ' - ' + c.flavors.join(' / ') : ''}</div>
    <p>${esc(c.text)}</p>${keyNum ? `<div class="keybadge" title="Press ${keyNum} to play">${keyNum}</div>` : ''}<div class="flavs">${flavs}</div></div>`;
}
function topbarHTML() {
  if (!run) return '';
  const shownRelics = run.relics.slice(0, 5);
  const relics = shownRelics.map(id => `<div class="relicchip" title="${esc(RELIC[id].name)}: ${esc(RELIC[id].text)}">${icon(RELIC[id].icon, 26)}</div>`).join('')
    + (run.relics.length > 5 ? `<div class="relicchip" title="${esc(run.relics.slice(5).map(id => RELIC[id].name).join(' - '))}" style="font-weight:900;font-size:13px">+${run.relics.length - 5}</div>` : '');
  return `<div id="topbar">
    <div id="logo">NEON <span>WOK</span></div>
    <div class="stat">&#9733; ${num('rep', run.rep)}<small>${term('rep', 'REP')}</small></div>
    <div class="stat">&#9679; ${num('gold', run.gold)}<small>${term('gold', 'GOLD')}</small></div>
    <div class="stat">${num('deck', run.deck.length)}<small>${term('cards', 'CARDS')}</small></div>
    <div class="stat"><small>${(MODES[run.mode] || MODES.classic).name}${run.mode === 'endless' && run.endlessNight ? ' - NIGHT ' + (run.endlessNight + 1) : ''}${run.mode === 'bossrush' ? ' - BOSS ' + Math.min(4, run.bossIndex + 1) + ' / 4' : ''}</small>${run.mode === 'bossrush' ? '' : run.layer < 0 ? 'TONIGHT' : 'ACT ' + (run.layer < 5 ? 1 : run.layer < 10 ? 2 : 3) + ' - FLOOR ' + (run.layer + 1) + '/15'}</div>
    <div id="relicbar" title="Relics">${run.relics.length ? '<span class="relicword">RELICS</span>' : ''}${relics}</div>
  </div>${toastMsg ? `<div class="toast panel">${esc(toastMsg)}</div>` : ''}`;
}

// ---------- screens ----------
function render() {
  hideTip();
  const screens = { title: titleHTML, map: mapHTML, battle: battleHTML, reward: rewardHTML,
    shop: shopHTML, rest: restHTML, event: eventHTML, over: overHTML };
  ui.innerHTML = (screen === 'title' ? '' : topbarHTML()) + (screens[screen] || titleHTML)();
  bind(); animateNums(); save();
}
// Eased number tweens: values glide instead of snapping after each action.
// First sight of a key renders exact (screenshots, fresh screens).
const shownNums = new Map(), shownBars = new Map(), numAnims = new Map();
function animateNums() {
  ui.querySelectorAll('[data-num]').forEach(el => {
    const key = el.dataset.num, to = Number(el.dataset.val);
    if (!shownNums.has(key)) { shownNums.set(key, to); el.textContent = to; return; }
    const from = shownNums.get(key);
    if (from === to) { el.textContent = to; return; }
    cancelAnimationFrame(numAnims.get(key));
    const t0 = performance.now(), dur = 480;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      const v = from + (to - from) * e;
      shownNums.set(key, v);
      const cur = ui.querySelector(`[data-num="${key}"]`);
      if (cur) cur.textContent = Math.round(v);
      if (k < 1) numAnims.set(key, requestAnimationFrame(step));
      else shownNums.set(key, to);
    };
    numAnims.set(key, requestAnimationFrame(step));
  });
  ui.querySelectorAll('[data-bar]').forEach(el => {
    const key = el.dataset.bar, to = Number(el.dataset.val);
    if (!shownBars.has(key)) { shownBars.set(key, to); el.style.width = to + '%'; return; }
    el.style.width = shownBars.get(key) + '%';
    requestAnimationFrame(() => { el.style.width = to + '%'; shownBars.set(key, to); });
  });
}
const num = (key, val) => `<span data-num="${key}" data-val="${val}">${val}</span>`;
function clearBattleNums() {
  for (const k of [...shownNums.keys()])
    if (/^(app\d+|serve|remain|heat|energy)$/.test(k)) shownNums.delete(k);
  shownBars.clear();
}
function titleHTML() {
  const saved = loadSave();
  return `<div class="screen"><div class="centercol" style="justify-content:flex-start;padding-top:34px">
    <div class="bigtitle">NEON <span>WOK</span></div>
    <div style="font-size:30px;font-weight:900;letter-spacing:7px;color:#2ec4b6;text-shadow:0 0 20px rgba(46,196,182,.8)">LAST ORDER</div>
    <p class="subtitle">Feed hungry guests before their patience runs out.
      Your weapon is <b>order</b>: base first, main next, finish last.</p>
    <div class="menurow">
      <button class="btn red" data-act="new" style="font-size:22px;padding:16px 38px">OPEN THE STALL</button>
      ${saved ? '<button class="btn teal" data-act="continue" style="font-size:22px;padding:16px 30px">CONTINUE TONIGHT</button>' : ''}
      <button class="btn ghost" data-act="help" style="font-size:20px;padding:16px 28px">HOW TO PLAY</button>
    </div>
    <div class="menurow" style="margin-top:12px">
      <button class="btn ghost" data-act="daily" style="font-size:14px;padding:9px 18px" title="Same seed for every chef today">DAILY STALL</button>
      <button class="btn ghost" data-act="endless" style="font-size:14px;padding:9px 18px" title="The lane never ends - hungrier every night">ENDLESS NIGHT</button>
      <button class="btn ghost" data-act="bossrush" style="font-size:14px;padding:9px 18px" title="Inspector, Rival, Queen, King - back to back">BOSS RUSH</button>
    </div>
    <div class="howgrid">
      <div class="how panel"><b>1 - COOK IN ORDER</b>Play up to 3 cards into the wok. Base, then main, then finish
        builds a flavour chain: each correct link multiplies the dish.</div>
      <div class="how panel"><b>2 - MIND THE FIRE</b>Every card raises the heat. Fierce heat and WOK HEI multiply
        flavour - push too far and the dish burns.</div>
      <div class="how panel"><b>3 - BEAT THE PATIENCE</b>Guests show intents and tastes. Every card costs them
        1 patience. Feed them full, or they walk out and your reputation bleeds.</div>
    </div>
    <p style="margin-top:22px;font-size:13.5px;font-weight:700;color:rgba(246,239,224,.8)">
      Mouse or keys <span class="kbd">1</span>-<span class="kbd">7</span> play cards,
      <span class="kbd">Enter</span> serve, <span class="kbd">E</span> end turn. <span style="display:inline-block;background:rgba(20,16,40,.82);border:2px solid rgba(255,207,92,.65);border-radius:999px;padding:8px 22px;font-size:16px;letter-spacing:1px;color:#ffcf5c">82 CARDS - 16 RECIPES - 18 GUESTS - 24 RELICS</span></p>
  </div></div>`;
}
const NODE_META = { battle: ['Battle', 'battle'], elite: ['Elite', 'elite'], shop: ['Shop', 'shop'],
  rest: ['Rest', 'rest'], event: ['Event', 'event'], boss: ['FINAL ROOM', 'boss'] };
function mapHTML() {
  const W = 1140, H = 500;
  const pos = (n) => [60 + n.layer * (W - 120) / 14, H / 2 + (n.lane - (run.map[n.layer].length - 1) / 2) * 138];
  let paths = '', nodes = '';
  for (const layer of run.map) for (const n of layer) {
    const [x, y] = pos(n);
    for (const id of n.next) {
      const t = run.map[n.layer + 1].find(m => m.id === id), [tx, ty] = pos(t);
      const live = run.node === n.id || (run.layer === -1 && n.layer === 0);
      paths += `<path d="M${x} ${y} C ${x + 34} ${y}, ${tx - 34} ${ty}, ${tx} ${ty}" fill="none"
        stroke="${live ? 'rgba(255,207,92,.98)' : 'rgba(255,233,176,.40)'}" stroke-width="${live ? 6 : 3.2}" stroke-linecap="round"/>`;
    }
  }
  const avail = availableNodes();
  for (const layer of run.map) for (const n of layer) {
    const [x, y] = pos(n), [label, ic] = NODE_META[n.type];
    const cls = ['mapnode', n.type === 'boss' ? 'boss' : '', avail.includes(n.id) ? 'avail' : '',
      n.layer < run.layer ? 'done' : (n.layer === run.layer && run.node !== n.id) ? 'passed' : 'future',
      run.node === n.id ? 'here' : ''].join(' ');
    const showLabel = avail.includes(n.id) || run.node === n.id || n.type === 'boss';
    const NC={battle:'#8a3b2e',elite:'#8a6d1f',shop:'#1f6f66',rest:'#3d4a8a',event:'#6b4f8a',boss:'#8a1f2d'};
    nodes += `<div class="${cls}" style="left:${x}px;top:${y}px;background:radial-gradient(circle at 35% 28%, ${NC[n.type]}cc, #241f47 78%)" ${avail.includes(n.id) ? `data-node="${n.id}"` : ''}
      title="${label}">${icon(ic, n.type === 'boss' ? 60 : 42, false)}${showLabel ? `<small>${n.type === 'boss' ? 'KING - FINAL ROOM' : run.node === n.id ? 'YOU - ' + label : label}</small>` : ''}</div>`;
  }
  const acts = [[2, 'ACT I - LANTERN LANE'], [7, 'ACT II - SMOKE ALLEY'], [12, 'ACT III - THE LAST STRETCH']]
    .map(([l, t]) => `<div class="actlabel" style="left:${60 + l * (W - 120) / 14}px;top:38px">${t}</div>`).join('');
  return `<div class="screen"><div style="padding-top:62px">
    <h2 class="screentitle">THE NIGHT MARKET</h2>
    <p class="screensub">Pick the next room. The lane ends at the final room: the King of the Night Market, three courses deep.</p>
    <div id="mapwrap"><div style="position:absolute;inset:0;display:flex;border-radius:20px;overflow:hidden"><div style="flex:1;background:linear-gradient(180deg,rgba(217,58,43,.10),transparent 55%)"></div><div style="flex:1;background:linear-gradient(180deg,rgba(46,196,182,.09),transparent 55%)"></div><div style="flex:1;background:linear-gradient(180deg,rgba(255,207,92,.12),transparent 55%)"></div></div>${acts}<div style="position:absolute;left:16px;bottom:12px;z-index:6;background:rgba(8,9,26,.82);border:1.5px solid rgba(255,255,255,.25);border-radius:999px;padding:6px 16px;font-size:12.5px;font-weight:900"><span style="color:#2ec4b6">&#9673; YOU</span> &nbsp;<span style="color:#ffcf5c">&#9733; NEXT</span> &nbsp;<span style="color:#cfc9e8">&#10003; DONE</span></div><svg width="${W}" height="${H}" style="position:absolute;inset:0">${paths}</svg>${nodes}</div>
  </div></div>`;
}
function availableNodes() {
  if (run.layer === -1) return [run.map[0][0].id];
  const cur = run.map[run.layer].find(n => n.id === run.node);
  return cur ? cur.next : [];
}
function guestHTML(g, i, count = 1) {
  const meta = GUEST[g.id];
  const pct = Math.min(100, 100 * g.fed / g.app);
  const intent = INTENT_TEXT[g.intent];
  const tastes = `<span class="like">${term('loves', 'Loves')} ${g.likes.join('+') || 'anything'}</span>` +
    (g.hates.length ? ` - <span class="hate">${term('hates', 'Hates')} ${g.hiddenHates ? '???' : g.hates.join('+')}</span>` : '') +
      ` <span style="color:#ff9a8a">- -${g.dmg} REP</span>`;
  const mood = g.gone ? 'calm' : pct >= 75 ? 'happy' : g.pat <= 4 ? 'angry' : pct < 35 ? 'hungry' : 'calm';
  const royal = g.id === 'king' || g.id === 'queen';
  const gw = count >= 4 ? 192 : count >= 3 ? 232 : 276;
  const art = count >= 4 ? 104 : count >= 3 ? 112 : royal ? 158 : 140;
  return `<div class="guest ${i === target ? 'target' : ''} ${g.gone ? 'gone' : ''}" data-guest="${i}" style="width:${gw}px">
    ${i === target && !g.gone ? '<div class="targetflag">&#9660; TARGET</div>' : ''}
    <div class="intent"><b>${term({ tip: 'generous', heckle: 'heckling' }[g.intent] || g.intent, intent[0])}</b><span class="sub">${intent[1]}</span><span class="patpill ${g.pat <= 4 ? 'low' : ''}">${g.pat <= 4 ? '! ' : ''}${term('patience', 'PATIENCE')} ${Math.max(0, g.pat)}</span></div>
    <div class="gcard">${guestArt({ ...meta, id: g.id }, art, mood)}
      <h4>${esc(g.name)}</h4><div class="title">${esc(g.course || g.title)}</div>
      <div class="bowlbar"><i data-bar="app${i}" data-val="${pct.toFixed(1)}" style="width:${pct}%"></i><span>FED ${num('app' + i, g.fed)}/${g.app} - LEFT ${Math.max(0, g.app - g.fed)}</span></div>
      <div class="tastes">${tastes}</div>
    </div></div>`;
}
function battleHTML() {
  const b = battle;
  if (!b.guests[target] || b.guests[target].gone) {
    const alive = b.guests.findIndex(g => !g.gone);
    if (alive >= 0) target = alive;
  }
  const tgt = b.guests[target] && !b.guests[target].gone ? b.guests[target] : b.guests.find(g => !g.gone);
  const preview = b.wok.length && tgt ? dishPreview(b.wok, b.heat, tgt, run) : null;
  const slotLabels = ['1 - BASE', '2 - MAIN', '3 - FINISH'];
  const slots = [0, 1, 2].map(i => {
    const inst = b.wok[i];
    if (!inst) return `<div class="slot">${slotLabels[i]}<br><span style="opacity:.65">empty</span></div>`;
    const c = cardOf(inst);
    return `<div class="slot filled" data-wok="${i}" title="Click to take it back">${icon(c.icon, 42)}
      <div class="sname">${esc(c.name)}</div><div class="sfeed">${term('feed', 'FEED')} ${feedOf(inst, run)}</div></div>`;
  }).join('');
  const heatCols = ['#42a5f5', '#42a5f5', '#ffb300', '#fb8c00', '#ff6d00', '#ff3d00', '#d50000', '#4a148c', '#212121'];
  const burntAt = run.relics.includes('castiron') ? 8 : 7;
  const heatbar = heatCols.map((col, i) => `<i class="${b.heat > i ? 'on' : ''}${i >= burntAt ? ' burntseg' : ''}" style="background-color:${col}"></i>`).join('');
  const heatName = b.heat >= burntAt ? (run.relics.includes('icebucket') ? 'BURNT - ICE BUCKET SAVES IT' : 'BURNT ZONE - serve now or cool it!')
    : b.heat >= 5 ? 'WOK HEI x1.55' : b.heat >= 3 ? 'FIERCE x1.25' : 'GENTLE x1.0';
  const hand = b.hand.map((inst, i) => {
    const c = cardOf(inst), playable = c.cost <= b.energy && b.wok.length < 3;
    const rot = (i - (b.hand.length - 1) / 2) * 2.6, lift = Math.abs(i - (b.hand.length - 1) / 2) * 5;
    return cardHTML(inst, playable ? 'playable' : 'dim',
      `data-hand="${i}" style="transform:rotate(${rot}deg) translateY(${lift}px)"`, i + 1);
  }).join('');
  const tut = tutorialHTML();
  const chainN = preview ? Math.round((preview.chainMul - 1) / 0.25) : 0;
  const remain = tgt ? Math.max(0, tgt.app - tgt.fed) : 0;
  const roles = ['base', 'main', 'finish'];
  const orderStrip = `<div id="orderstrip">${roles.map((r, i) =>
    `<span class="ostep ${b.wok[i] && cardOf(b.wok[i]).role === r ? 'on' : ''}">${i + 1} ${r.toUpperCase()}</span>${i < 2 ? '<span class="oarrow">&#8594;</span>' : ''}`).join('')}
    <span class="chainval">CHAIN x${preview ? preview.chainMul.toFixed(2) : '1.00'}</span></div>`;
  return `<div class="screen">
    ${tut}
    <div id="guests">${b.guests.map((g, i) => guestHTML(g, i, b.guests.length)).join('')}</div>
    <div id="wokui" class="${b.guests.length >= 3 ? 'compact' : b.guests.length === 2 ? 'duo' : ''}${tut ? ' tut' : ''}">
      ${orderStrip}
      <div id="slots">${slots}</div>
      <div id="heatwrap"><div id="heatbar">${heatbar}</div>
        <div id="heatlabel">${term('heat', 'HEAT')} ${num('heat', b.heat)} - ${heatName}</div></div>
      ${preview ? `<div id="dishpreview">${esc(preview.name)}${preview.recipe ? ' - SECRET RECIPE!' : ''}
        <span id="equation">${preview.base} x ${preview.chainMul.toFixed(2)} CHAIN x ${preview.heatMul.toFixed(2)} HEAT = <b>${Math.round(preview.base * preview.chainMul * preview.heatMul)}</b>${(preview.tasteMul !== 1 || preview.boost !== 1 || preview.recipeBonus) ? `<br>${Math.round(preview.base * preview.chainMul * preview.heatMul)}${preview.tasteMul !== 1 ? ` x ${preview.tasteMul.toFixed(2)} TASTE` : ''}${preview.boost !== 1 ? ` x ${preview.boost.toFixed(2)} SPICE` : ''}${preview.recipeBonus ? ` + ${preview.recipeBonus} RECIPE` : ''} = <b>${preview.value}</b>` : ''}</span>
        <span id="versus"><span class="remain">${term('appetite', 'APPETITE LEFT')} <b>${num('remain', remain)}</b></span><span class="vs">VS</span>
        <span class="serveval">${term('serve', 'SERVE')} <b>${num('serve', preview.value)}</b></span><span class="verdict ${preview.value >= remain ? 'full' : 'need'}">${preview.value >= remain ? 'FULL! ' + term(preview.value - remain >= (run.relics.includes('stampcard') ? 6 : 8) ? 'perfect' : 'overfeed', (preview.value - remain >= (run.relics.includes('stampcard') ? 6 : 8) ? 'PERFECT +' : 'OVERFEED x') + (preview.value - remain >= (run.relics.includes('stampcard') ? 6 : 8) ? (preview.value - remain) : (preview.value / Math.max(1, remain)).toFixed(2))) : 'NEED ' + (remain - preview.value) + ' MORE'}</span></span>
</div>`
        : `<div id="dishpreview">Play cards into the wok in order: <span style="color:#ffcf5c;font-size:16px">BASE - MAIN - FINISH</span>. Click a guest to target them.</div>`}
      <br><button class="btn red" id="servebtn" data-act="serve" ${b.wok.length ? '' : 'disabled'}>
        ${b.wok.length ? 'SERVE THE DISH' : 'ADD CARDS, THEN SERVE'}</button>
    </div>
    <div id="energy"><div><b>${num('energy', b.energy)}</b><small>ENERGY / ${b.maxEnergy}</small></div></div>
    <div class="pile" id="drawpile" data-act="deck"><div><b>${b.draw.length}</b><small>${term('deck', 'DECK')}</small></div></div>
    <div class="pile" id="discardpile"><div><b>${b.discard.length}</b><small>${term('washed', 'WASHED')}</small></div></div>
    <div id="hand" style="transform:translateX(-50%) scale(${Math.min(1, 5.3 / Math.max(1, b.hand.length)).toFixed(3)})">${hand}</div>
    <button class="btn ${b.wok.length ? 'ghost' : 'teal'}" id="endturn" data-act="endturn">END TURN &#9654;</button>
  </div>`;
}
function tutorialHTML() {
  if (run.tutorialDone || run.layer !== 0 || !battle) return '';
  const step = battle.servedThisBattle > 0 ? 3 : battle.wok.length >= 2 ? 2 : battle.wok.length === 1 ? 1 : 0;
  const lines = [
    ['STEP 1 - Start with a BASE card (garlic, chili oil...), then a MAIN. Order builds the flavour chain.', 'Every card you play costs every guest 1 patience. Watch their intent bubbles.'],
    ['STEP 2 - Add a FINISH card last (scallion, peanut, vinegar) to complete the chain.', 'Heat is rising: fierce heat multiplies the dish, burnt heat ruins it.'],
    ['STEP 3 - Click a guest to target them, then SERVE. Match their loved tastes, avoid their hates.', 'Fill the appetite bowl before patience runs out.'],
    ['That is the whole job, chef. Now survive the lane: 15 rooms, one King.', 'Good luck - the lanterns are lit.'],
  ][step];
  return `<div id="tutorial" class="panel">${lines[0]}<small>${lines[1]} Hover or tap a keyword to explain it.</small></div>`;
}
function rewardHTML() {
  const p = pending;
  return `<div class="screen"><div class="centercol">
    <h2 class="screentitle">${p.elite ? 'ELITE FED!' : 'GUESTS FED!'}</h2>
    <p class="screensub">Take <b style="color:#8fe3a8">1 CARD${p.relic ? ' + RELIC FREE' : ''}</b> &nbsp;VS&nbsp; skip everything for <b style="color:#ffcf5c">25 GOLD</b></p>
    <div class="choiceRow">${p.choices.map(id => cardHTML(id, '', `data-reward="${id}"`)).join('')}
      ${p.relic ? `<div class="reliccard panel" data-relic="${p.relic}">${icon(RELIC[p.relic].icon, 96)}
        <h4>${esc(RELIC[p.relic].name)}</h4><p>${esc(RELIC[p.relic].text)}</p><div class="price">FREE WITH A CARD</div></div>` : ''}
    </div>
    ${p.takenCard || p.takenRelic ? '' : '<button class="btn ghost" data-act="skipreward" style="margin-top:26px">SKIP ALL - TAKE 25 GOLD</button>'}
  </div></div>`;
}
function shopHTML() {
  const s = pending.stock;
  const card = (item) => `<div style="text-align:center">${cardHTML(item.id, run.gold >= item.price ? 'playable' : 'dim', `data-buy="${item.id}" data-price="${item.price}"`)}
    <div class="price">&#9679; ${item.price}</div></div>`;
  return `<div class="screen"><div class="centercol">
    <h2 class="screentitle">SUPPLY SHOP</h2>
    <p class="screensub">Dawn-market prices at midnight. You have <b style="color:#ffcf5c">${run.gold} gold</b>.</p>
    <div class="choiceRow">${s.cards.map(card).join('')}
      ${s.relic ? `<div class="reliccard panel" data-buyrelic="${s.relic.id}" data-price="${s.relic.price}">${icon(RELIC[s.relic.id].icon, 70)}
        <h4>${esc(RELIC[s.relic.id].name)}</h4><p>${esc(RELIC[s.relic.id].text)}</p>
        <div class="price">&#9679; ${s.relic.price}</div></div>` : ''}
    </div>
    <div class="menurow" style="margin-top:24px">
      <button class="btn ghost" data-act="removecard" ${run.gold < s.removePrice ? 'disabled' : ''}>CLEAR STOCK - REMOVE A CARD (${s.removePrice}g)</button>
      <button class="btn ghost" data-act="upgradecard" ${run.gold < s.upgradePrice ? 'disabled' : ''}>ADD INGREDIENTS - UPGRADE (${s.upgradePrice}g)</button>
      <button class="btn" data-act="leaveshop">BACK TO THE LANE &#9654;</button>
    </div>
  </div></div>`;
}
function restHTML() {
  return `<div class="screen"><div class="centercol">
    <h2 class="screentitle">CATCH YOUR BREATH</h2>
    <p class="screensub">A plastic stool, a cup of plum tea, the lane humming softly. Choose one.</p>
    <div class="choiceRow">
      <div class="reliccard panel" data-act="restheal">${icon('rest', 76)}<h4>Rest</h4>
        <p>Restore 8 reputation. Word of mouth heals.</p><div class="price">+8 REP</div></div>
      <div class="reliccard panel" data-act="restupgrade">${icon('flame', 76)}<h4>Sharpen the Menu</h4>
        <p>Upgrade a card: +3 feed, forever. Add ingredients, add glory.</p><div class="price">UPGRADE A CARD</div></div>
      <div class="reliccard panel" data-act="restremove">${icon('bag', 76)}<h4>Clear Stock</h4>
        <p>Remove a card from your deck. A lean menu is a fast menu.</p><div class="price">REMOVE A CARD</div></div>
    </div>
  </div></div>`;
}
function eventHTML() {
  const e = pending.event;
  return `<div class="screen"><div class="centercol">
    <div class="panel" style="padding:34px 44px;max-width:760px;text-align:center">
      ${icon(e.icon, 84)}
      <h2 class="screentitle" style="font-size:38px;margin-top:8px">${esc(e.name)}</h2>
      <p style="font-size:18px;line-height:1.55;margin:16px 0 26px;color:#f0e4c8">${esc(e.text)}</p>
      <div style="display:flex;flex-direction:column;gap:13px">
        ${e.choices.map((c, i) => `<button class="btn ${i ? 'teal' : ''}" data-event="${i}" style="font-size:17px" ${c.fx.gold && run.gold < -c.fx.gold ? 'disabled title="Not enough gold"' : ''}>${esc(c.label)}</button>`).join('')}
      </div>
    </div>
  </div></div>`;
}
function overHTML() {
  const won = run.won, s = run.stats;
  const stars = won ? (run.rep >= 16 ? 3 : run.rep >= 8 ? 2 : 1) : 0;
  return `<div class="screen"><div class="centercol" style="justify-content:flex-start;padding-top:44px">
    <div style="display:flex;align-items:center;gap:18px">${won ? guestArt({ ...GUEST.king, id: 'king' }, 132, 'happy') : ''}<div style="font-size:64px;line-height:1;color:#ffcf5c;text-shadow:0 0 30px rgba(255,184,77,.9)">${won ? '&#9733;'.repeat(stars) + '<span style="opacity:.3">' + '&#9733;'.repeat(3 - stars) + '</span>' : '&#9734;'}</div></div>
    <h2 class="screentitle" style="font-size:54px">${won ? 'LEGENDARY LAST ORDER' : 'THE LANTERNS GO OUT'}</h2>
    <p class="screensub" style="max-width:760px">${won
      ? 'The King of the Night Market sets down his chopsticks, closes his eyes, and smiles. Your stall becomes the story every night market tells.'
      : 'The lane goes quiet, the wok cools. But tomorrow night, the lanterns light again - and so do you.'}</p>
    <div class="statgrid">
      <div class="statbox panel"><b>${s.served}</b><small>DISHES SERVED</small></div>
      <div class="statbox panel"><b>${s.perfect}</b><small>PERFECT DISHES</small></div>
      <div class="statbox panel"><b>${run.recipesFound.length} / 16</b><small>RECIPES FOUND</small></div>
      ${run.mode === 'endless' || run.mode === 'bossrush' ? `<div class="statbox panel"><b>${run.mode === 'endless' ? run.endlessNight + 1 : Math.min(4, run.bossIndex) + ' / 4'}</b><small>${run.mode === 'endless' ? 'NIGHTS SURVIVED' : 'BOSSES FED'}</small></div>` : ''}
      <div class="statbox panel"><b>${run.relics.length}</b><small>RELICS</small></div>
      <div class="statbox panel"><b>${run.deck.length}</b><small>FINAL DECK</small></div>
      <div class="statbox panel"><b>${s.goldEarned}</b><small>GOLD EARNED</small></div>
      <div class="statbox panel"><b>${s.walkouts}</b><small>WALKOUTS</small></div>
      <div class="statbox panel"><b>${Math.max(0, run.rep)}</b><small>REPUTATION LEFT</small></div>
    </div>
    ${run.recipesFound.length ? `<p style="font-weight:800;color:#ffe9b0;margin-bottom:20px">Recipe book: ${run.recipesFound.map(esc).join(' - ')}</p>` : ''}
    <div class="menurow">
      <button class="btn red" data-act="new" style="font-size:21px;padding:15px 34px">ONE MORE NIGHT</button>
      <button class="btn ghost" data-act="deck">VIEW FINAL DECK</button>
    </div>
  </div></div>`;
}
function overlayHTML(title, body) {
  return `<div id="overlay"><div class="panel"><h2 class="screentitle" style="font-size:34px">${title}</h2>${body}
    <div style="text-align:center;margin-top:20px"><button class="btn" data-act="closeoverlay">CLOSE</button></div></div></div>`;
}
let overlayReturnFocus = null;
function showOverlay(html) {
  const old = $('#overlay'); if (old) old.remove();
  overlayReturnFocus = document.activeElement;
  $('#stage').insertAdjacentHTML('beforeend', html); bind();
  const close = $('#overlay [data-act="closeoverlay"]');
  if (close) close.focus();
}
function closeOverlay() {
  const ov = $('#overlay'); if (ov) ov.remove();
  if (overlayReturnFocus && overlayReturnFocus.isConnected) overlayReturnFocus.focus();
  overlayReturnFocus = null;
  if (pending && pending.paidPick) { // paid for a pick, changed your mind: refund
    run.gold += pending.paidAmount || 0; pending.paidPick = false; pending.paidAmount = 0;
    toast('Gold refunded'); render();
  }
}
function comfortOverlay() {
  const onOff = (v) => v ? 'ON' : 'OFF';
  showOverlay(overlayHTML('COMFORT', `<div style="max-width:620px;margin:10px auto 0">
    <div class="comfortrow"><div>Screen shake<small>Scene only - the HUD never shakes.</small></div>
      <button class="btn ghost" data-comfort="shake">${onOff(comfort.shake)}</button></div>
    <div class="comfortrow"><div>Flashes<small>Red vignette on walkouts, at most 3 per second.</small></div>
      <button class="btn ghost" data-comfort="flash">${onOff(comfort.flash)}</button></div>
    <div class="comfortrow"><div>Motion<small>Reduced calms particles and looping animation; Off stills them.</small></div>
      <button class="btn ghost" data-comfort="motion">${comfort.motion.toUpperCase()}</button></div>
    <div class="comfortrow"><div>Volume<small>Music and effects. M mutes.</small></div>
      <input type="range" min="0" max="100" value="${Math.round(comfort.volume * 100)}" data-comfort-vol aria-label="Volume"></div>
    <p style="font-size:13px;color:#cfc4a8;margin-top:12px">Settings save on this device and never change the rules, balance or timing.</p>
  </div>`));
}
function menuOverlay() {
  showOverlay(overlayHTML('MENU', `<div style="display:flex;flex-direction:column;gap:12px;margin-top:18px;min-width:340px">
    <button class="btn ghost" data-act="deck">DECK (D)</button>
    <button class="btn ghost" data-act="help">HOW TO PLAY (H)</button>
    <button class="btn ghost" data-act="comfort">COMFORT</button>
    <button class="btn ghost" data-act="mute">${muted ? 'UNMUTE' : 'MUTE'} (M)</button>
    <button class="btn red" data-act="restart">ABANDON RUN - RESTART</button>
    <p style="text-align:center;font-size:13px;color:#cfc4a8">Esc closes this menu.</p></div>`));
}
function helpOverlay() {
  showOverlay(overlayHTML('HOW TO PLAY', `<div style="font-size:16px;line-height:1.6;max-width:820px;margin-top:14px">
    <p><b style="color:#ffcf5c">Goal.</b> Cross 15 rooms of the night market and feed the King of the Night Market
    through three courses. If your reputation hits zero, the night ends. Modes: Classic, Daily Stall (date seed),
    Endless Night (hungrier every night), Boss Rush (Inspector, Rival, Queen, King back to back).</p>
    <p style="margin-top:10px"><b style="color:#ffcf5c">Cooking.</b> Each turn you have 3 Fire and 5 cards.
    Play up to 3 cards into the wok, then SERVE to one guest. Card order matters:
    <b>BASE first, MAIN second, FINISH last</b> - each correct link adds +25% (a full base-main-finish chain is x1.75 before heat).</p>
    <p style="margin-top:10px"><b style="color:#ffcf5c">Heat.</b> Every card adds heat. Fierce (3-4) is x1.25,
    WOK HEI (5-6) is x1.55, burnt (7+) collapses to x0.55. Serving vents 3 heat; ending the turn vents 2.
    Click a wok card to take it back.</p>
    <p style="margin-top:10px"><b style="color:#ffcf5c">Guests.</b> No health bars, no blocking: fill the appetite
    bowl before patience runs out. <b>Every card you play costs every guest 1 patience</b>, and their intent
    bubble fires at turn end (rush, hungry, picky, heckling...). Loved tastes feed +22% each; a hated taste
    cuts the dish to 40%. Hidden recipe pairs trigger named dishes with bonus feed.</p>
    <p style="margin-top:10px"><b style="color:#ffcf5c">Build.</b> Win cards after battles, buy at supply shops,
    rest to heal or upgrade, gamble on night events, and collect 24 rule-bending relics from 82 cards and 18 customers. Four flavours of build:
    fierce-heat speed, slow-braise patience, spicy chains, sweet reputation.</p>
    <p style="margin-top:10px"><b style="color:#ffcf5c">Keys.</b> 1-7 play a card, Enter serve, E end turn,
    arrows switch guest, D deck, H help, M mute. Your run auto-saves.</p>
    <p style="margin-top:14px"><b style="color:#ffcf5c">Glossary.</b> Keywords anywhere in the game
    explain themselves on hover or tap. The full list:</p>
    <div class="glossgrid">${Object.entries(TERMS).map(([k, v]) =>
      `<div class="gloss"><b><span class="term" data-term="${k}" tabindex="0">${esc(v[0])}</span></b> - ${esc(v[1])}</div>`).join('')}</div>
    <p style="margin-top:14px"><b style="color:#ffcf5c">Comfort.</b> Press Esc for the menu - it sets screen shake,
    flashes, motion (full / reduced / off) and volume. Reduced motion is honoured from your system on first visit.</p></div>`));
}
function deckOverlay(pickMode = null) {
  const sorted = [...run.deck].sort((a, b) => cardOf(a).name.localeCompare(cardOf(b).name));
  showOverlay(overlayHTML(pickMode === 'remove' ? 'CLEAR STOCK - PICK A CARD TO REMOVE'
    : pickMode === 'upgrade' ? 'ADD INGREDIENTS - PICK A CARD TO UPGRADE' : `YOUR DECK (${run.deck.length})`,
    `<div class="deckgrid">${sorted.map(inst => {
      const blocked = pickMode === 'upgrade' && isUp(inst);
      return cardHTML(inst, blocked ? 'dim' : pickMode ? 'pickable' : '',
        pickMode && !blocked ? `data-pick="${esc(inst)}" data-pickmode="${pickMode}"` : '');
    }).join('')}</div>
     ${run.relics.length ? `<p style="text-align:center;margin-top:14px;font-weight:800;color:#ffe9b0">Relics: ${run.relics.map(id => esc(RELIC[id].name)).join(' - ')}</p>` : ''}`));
}

// ---------- flow ----------
function startRun(seed, mode = 'classic') {
  runGen++; lockBriefly();
  run = newRun(seed, mode); battle = null; pending = null; screen = 'map'; target = 0; resolving = false; shownNums.clear(); shownBars.clear();
  if (mode === 'bossrush') startBossFight();
  save(); render();
  if (mode === 'daily') toast('Daily Stall - seed ' + seed + ', same lane for every chef today');
  if (mode === 'endless') toast('Endless Night - beat the King, then a hungrier night begins');
}
function startBossFight() {
  clearBattleNums();
  const rng = rngOf(run);
  run.layer = 14; run.node = '14-0';
  battle = startBattle(run, 'bossrush', rng);
  syncRng(run, rng);
  target = 0; screen = 'battle';
  const g = battle.guests[0];
  setTimeout(() => banner('BOSS RUSH ' + (run.bossIndex + 1) + ' / 4', g.name.toUpperCase()), 350);
}
function enterNode(id) {
  if (locked()) return;
  lockBriefly();
  const layer = Number(id.split('-')[0]);
  const node = run.map[layer].find(n => n.id === id);
  run.layer = layer; run.node = id;
  const rng = rngOf(run);
  audio.ensure(); audio.play('click');
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    clearBattleNums();
    battle = startBattle(run, node.type, rng);
    target = 0; screen = 'battle';
    if (node.type === 'boss') setTimeout(() => banner('THE FINAL ROOM', 'KING OF THE NIGHT MARKET - THREE COURSES'), 350);
    else if (node.type === 'elite') setTimeout(() => banner('ELITE GUEST', battle.guests[0].name.toUpperCase()), 350);
  } else if (node.type === 'shop') { pending = { stock: shopStock(run, rng) }; screen = 'shop'; }
  else if (node.type === 'rest') { pending = {}; screen = 'rest'; }
  else { pending = { event: rng.pick(EVENTS) }; screen = 'event'; }
  syncRng(run, rng); save(); render();
}
function banner(title, sub) {
  const el = $('#banner'); if (!el) return;
  el.innerHTML = `<h2>${esc(title)}</h2><p>${esc(sub)}</p>`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}
function floater(x, y, text, color = '#ffcf5c', size = 34) {
  const el = document.createElement('div');
  el.className = 'floater'; el.textContent = text;
  el.style.cssText = `left:${x}px;top:${y}px;color:${color};font-size:${size}px`;
  fx.appendChild(el); setTimeout(() => el.remove(), 1300);
}
function guestXY(i) {
  const els = document.querySelectorAll('.guest');
  const stage = $('#stage').getBoundingClientRect();
  const scale = stage.width / 1280;
  if (els[i]) { const r = els[i].getBoundingClientRect();
    return [(r.left - stage.left) / scale + 70, (r.top - stage.top) / scale + 120]; }
  return [900, 220];
}
function handleEvents(ev) {
  if (!ev) return;
  if (ev.some(e => e.t === 'battleDone') || run.rep <= 0) resolving = true;
  for (const e of ev) {
    if (e.t === 'feed' || e.t === 'splash') {
      const [x, y] = guestXY(e.guest);
      floater(x, y, `+${e.value}`, e.t === 'splash' ? '#a9d6e5' : '#ffcf5c', e.value >= 40 ? 46 : 34);
    } else if (e.t === 'happy') {
      const [x, y] = guestXY(e.guest);
      floater(x - 20, y - 60, e.perfect ? 'PERFECT!' : 'FULL & HAPPY', '#8fe3a8', 30);
      floater(x, y - 20, `+${e.gold} GOLD`, '#ffd97a', 24);
      scene.burst(x + 60, y + 40, e.perfect ? 42 : 22, '#ffcf5c', 230, 0.9, 5, 160);
      scene.confetti(x + 60, y + 20, e.perfect ? 36 : 16);
      audio.play('gulp'); audio.play(e.perfect ? 'star' : 'coin', 0.96 + Math.random() * 0.08);
      juice(e.perfect ? 'huge' : 'big');
    } else if (e.t === 'walkout') {
      const [x, y] = guestXY(e.guest);
      floater(x - 30, y - 50, `WALKOUT! -${e.dmg} REP`, '#ff6b5e', 30);
      flashBad();
      audio.play('bad', 0.92); juice('huge');
    } else if (e.t === 'phase') {
      banner(e.course.toUpperCase(), 'THE KING DEMANDS MORE');
      audio.play('phase'); juice('huge'); scene.burst(940, 260, 46, '#ff4d6d', 280, 1, 6, 120);
    } else if (e.t === 'serve') {
      banner(e.name.toUpperCase(), `${e.heatName} - CHAIN x${e.chainMul.toFixed(2)}${e.recipe ? ' - SECRET RECIPE!' : ''}`);
      floater(700, 300, e.recipe ? 'SECRET RECIPE!' : 'PLATED!', '#8fe3a8', 30);
      scene.toss = 1; scene.steam(352, 360, 18);
      scene.burst(352, 392, 26, '#ffb84d', 230, 0.7, 4, 200);
      scene.confetti(352, 360, e.recipe ? 30 : 14);
      audio.play('serve'); audio.play('chain' + Math.min(3, e.links || 0));
      setTimeout(() => audio.play('sizzle', 1.06), 90);
      setTimeout(() => audio.play('plate', 0.97 + Math.random() * 0.06), 620);
      juice(e.recipe || e.value >= 40 ? 'big' : 'small');
      const gi = e.guest;
      setTimeout(() => { // flying plate, appended after the post-serve render
        const [gx, gy] = guestXY(gi);
        const el = document.createElement('div');
        el.className = 'dishfly'; el.innerHTML = icon('bowl', 74);
        el.style.left = '316px'; el.style.top = '356px';
        el.style.setProperty('--dx', Math.max(180, (gx - 316) * 0.62) + 'px');
        el.style.setProperty('--dy', (gy - 470) + 'px');
        fx.appendChild(el); setTimeout(() => el.remove(), 820);
      }, 30);
    } else if (e.t === 'gold') audio.play('coin', 0.96 + Math.random() * 0.08);
    else if (e.t === 'heckle') toast('A heckler tosses a scallion into your wash basin!');
  }
  const done = ev.find(e => e.t === 'battleDone');
  if (run.rep <= 0) { run.over = true; run.won = false; finishRun(); return; }
  if (done) {
    run.tutorialDone = true;
    if (done.boss && run.mode === 'bossrush') {
      if (!battle.guests[0].happy) { run.won = false; run.over = true; finishRun(); return; }
      run.bossIndex++;
      if (run.bossIndex >= run.bossQueue.length) { run.won = true; run.over = true; finishRun(); return; }
      const rng2 = rngOf(run);
      pending = { choices: cardChoices(run, rng2, run.relics.includes('chalkmenu') ? 4 : 3, true),
        relic: relicChoice(run, rng2), elite: true, nextBoss: true };
      syncRng(run, rng2);
      forceSave('reward', null, pending);
      const gen = runGen;
      setTimeout(() => { if (gen !== runGen) return; screen = 'reward'; battle = null; resolving = false; save(); render(); audio.play('bell'); }, 1250);
      return;
    }
    if (done.boss && run.mode === 'endless' && battle.guests[0].happy) {
      run.endlessNight++;
      const rng3 = rngOf(run);
      run.map = genMap(rng3); syncRng(run, rng3);
      run.layer = -1; run.node = null;
      run.rep = Math.min(run.maxRep, run.rep + 6);
      battle = null; screen = 'map'; resolving = false; save(); render();
      banner('NIGHT ' + (run.endlessNight + 1), 'THE LANE IS HUNGRIER - +6 REP');
      audio.play('win');
      return;
    }
    if (done.boss) { run.won = battle.guests[0].happy; run.over = true; finishRun(); return; }
    const rng = rngOf(run);
    pending = { choices: cardChoices(run, rng, run.relics.includes('chalkmenu') ? 4 : 3, battle.type === 'elite'),
      relic: battle.type === 'elite' ? relicChoice(run, rng) : null, elite: battle.type === 'elite' };
    syncRng(run, rng);
    forceSave('reward', null, pending);
    const gen = runGen;
    setTimeout(() => { if (gen !== runGen) return; screen = 'reward'; battle = null; resolving = false; save(); render(); audio.play('bell'); }, 1250);
  }
}
function finishRun() {
  resolving = true;
  forceSave('over', null, null);
  const gen = runGen;
  setTimeout(() => {
    if (gen !== runGen) return;
    screen = 'over'; battle = null; resolving = false; render(); audio.play(run.won ? 'win' : 'lose');
    if (run.won) for (let i = 0; i < 5; i++) setTimeout(() =>
      scene.burst(240 + i * 200, 220, 36, ['#ffcf5c', '#ff4d6d', '#2ec4b6'][i % 3], 260, 1.1, 5, 180), i * 180);
  }, 1100);
}
function afterRoom() {
  lockBriefly();
  const nextBoss = pending && pending.nextBoss;
  pending = null;
  if (nextBoss && run.mode === 'bossrush') { startBossFight(); save(); render(); return; }
  screen = 'map'; save(); render();
}

// ---------- input ----------
function bind() {
  const stage = $('#stage');
  stage.querySelectorAll('[data-act]').forEach(el => el.onclick = () => { el.blur(); act(el.dataset.act); });
  stage.querySelectorAll('[data-comfort]').forEach(el => el.onclick = () => {
    const k = el.dataset.comfort;
    if (k === 'motion') comfort.motion = comfort.motion === 'full' ? 'reduced' : comfort.motion === 'reduced' ? 'off' : 'full';
    else comfort[k] = !comfort[k];
    applyComfort(); audio.ensure(); audio.play('click', 1.1); comfortOverlay();
    const again = $(`#overlay [data-comfort="${k}"]`); if (again) again.focus();
  });
  stage.querySelectorAll('[data-comfort-vol]').forEach(el => el.oninput = () => {
    comfort.volume = Number(el.value) / 100; applyComfort();
  });
  // Clickable divs are keyboard-focusable; Enter/Space activates the focused one.
  stage.querySelectorAll('[data-hand],[data-guest],[data-node],[data-reward],[data-relic],[data-buy],[data-buyrelic],[data-wok],[data-pick]')
    .forEach(el => { el.tabIndex = 0; el.setAttribute('role', 'button');
      el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); el.click(); } }; });
  stage.querySelectorAll('[data-node]').forEach(el => el.onclick = () => enterNode(el.dataset.node));
  stage.querySelectorAll('[data-hand]').forEach(el => el.onclick = () => playFromHand(Number(el.dataset.hand)));
  stage.querySelectorAll('[data-wok]').forEach(el => el.onclick = () => {
    if (resolving || debounced('unplay', 160)) return;
    const r = unplayCard(run, battle, Number(el.dataset.wok));
    if (r) { audio.play('click', 0.8); scene.steam(352, 360, 5); if (Array.isArray(r)) handleEvents(r); render(); } });
  stage.querySelectorAll('[data-guest]').forEach(el => el.onclick = () => {
    if (resolving || battle.guests[Number(el.dataset.guest)].gone) return;
    target = Number(el.dataset.guest); audio.ensure(); audio.play('click', 1.12); render(); });
  stage.querySelectorAll('[data-reward]').forEach(el => el.onclick = () => {
    if (locked() || pending.takenCard) return;
    pending.takenCard = true; lockBriefly(300);
    run.deck.push(el.dataset.reward); audio.play('star');
    toast(`${CARD[el.dataset.reward].name} joins your deck`);
    if (pending.relic) { pending.choices = []; render(); } else afterRoom();
  });
  stage.querySelectorAll('[data-relic]').forEach(el => el.onclick = () => {
    if (locked() || pending.takenRelic) return;
    pending.takenRelic = true; lockBriefly(300);
    run.relics.push(el.dataset.relic); audio.play('star');
    toast(`${RELIC[el.dataset.relic].name} acquired`);
    if (pending.choices.length) { pending.relic = null; render(); } else afterRoom();
  });
  stage.querySelectorAll('[data-buy]').forEach(el => el.onclick = () => {
    if (locked()) return;
    const price = Number(el.dataset.price);
    if (run.gold < price) return;
    lockBriefly(260); run.gold -= price; run.deck.push(el.dataset.buy);
    pending.stock.cards = pending.stock.cards.filter(c => c.id !== el.dataset.buy);
    audio.play('coin'); save(); render();
  });
  stage.querySelectorAll('[data-buyrelic]').forEach(el => el.onclick = () => {
    if (locked()) return;
    const price = Number(el.dataset.price);
    if (run.gold < price) return;
    lockBriefly(260); run.gold -= price; run.relics.push(el.dataset.buyrelic); pending.stock.relic = null;
    audio.play('star'); save(); render();
  });
  stage.querySelectorAll('[data-event]').forEach(el => el.onclick = () => { if (!locked()) applyEvent(Number(el.dataset.event)); });
  stage.querySelectorAll('[data-pick]').forEach(el => el.onclick = () => { if (!locked()) applyPick(el.dataset.pick, el.dataset.pickmode); });
}
function applyPick(inst, mode) {
  const i = run.deck.indexOf(inst);
  if (i < 0) return;
  if (mode === 'upgrade' && isUp(inst)) { toast('Already upgraded - pick another card'); return; }
  if (mode === 'remove' && run.deck.length <= 5) { toast('A deck needs at least 5 cards'); return; }
  if (mode === 'remove') run.deck.splice(i, 1);
  else run.deck[i] = inst + '+';
  audio.play('star');
  const ov = $('#overlay'); if (ov) ov.remove();
  if (pending && pending.paidPick) { pending.paidPick = false; pending.paidAmount = 0; save(); render(); }
  else if (screen === 'rest') afterRoom();
  else render();
}
function applyEvent(i) {
  const fx = pending.event.choices[i].fx, rng = rngOf(run);
  if (fx.gold && run.gold < -fx.gold) { toast('Not enough gold for that'); return; }
  const notes = [];
  if (fx.gold) { gainGold(run, fx.gold); notes.push(`${fx.gold > 0 ? '+' : ''}${fx.gold} gold`); }
  if (fx.rep) { run.rep = Math.min(run.maxRep, run.rep + fx.rep); notes.push(`${fx.rep > 0 ? '+' : ''}${fx.rep} rep`); }
  if (fx.card) for (let k = 0; k < fx.card; k++) { const id = cardChoices(run, rng, 1)[0];
    run.deck.push(id); notes.push(CARD[id].name); }
  if (fx.relic) { const id = relicChoice(run, rng);
    if (id) { run.relics.push(id); notes.push(RELIC[id].name); } else { gainGold(run, 40); notes.push('+40 gold'); } }
  syncRng(run, rng);
  audio.play(fx.rep < 0 ? 'bad' : 'star');
  if (run.rep <= 0) { run.over = true; run.won = false; finishRun(); return; }
  afterRoom(); toast(notes.join(' - '));
}
function playFromHand(i) {
  if (screen !== 'battle' || !battle || resolving || debounced('play', 160)) return;
  audio.ensure();
  const ev = playCard(run, battle, i);
  if (!ev) { toast(battle.wok.length >= 3 ? 'The wok holds 3 cards - serve it!' : 'Not enough Fire for that card'); return; }
  scene.toss = Math.max(scene.toss, 0.55);
  scene.burst(352, 392, 9, '#ffb84d', 150, 0.5, 3.4, 190);
  audio.play('card', 0.95 + battle.wok.length * 0.07);
  audio.play('sizzle', 0.88 + battle.heat * 0.045);
  juice('tiny');
  handleEvents(ev);
  if (screen === 'battle') render();
}
function act(a) {
  audio.ensure();
  if (a === 'new') { audio.play('bell');
    const mode = run ? run.mode : 'classic'; // ONE MORE NIGHT keeps the mode you just played
    startRun(mode === 'daily' ? dailySeed() : (Date.now() % 2147483647) || 1, mode); }
  else if (a === 'daily') { audio.play('bell'); startRun(dailySeed(), 'daily'); }
  else if (a === 'endless') { audio.play('bell'); startRun((Date.now() % 2147483647) || 1, 'endless'); }
  else if (a === 'bossrush') { audio.play('phase'); startRun((Date.now() % 2147483647) || 1, 'bossrush'); }
  else if (a === 'continue') { const s = loadSave(); if (s) {
    runGen++; lockBriefly();
    run = s.run; battle = s.battle || null; pending = s.pending || null;
    target = s.target || 0; resolving = false; shownNums.clear(); shownBars.clear();
    if (pending && pending.paidPick) { run.gold += pending.paidAmount || 0; pending.paidPick = false; pending.paidAmount = 0; }
    if (s.screen === 'over') { screen = 'over'; battle = null; pending = null; render(); }
    else if (s.screen && s.screen !== 'title' && (s.screen !== 'battle' || battle)
        && (!['reward', 'shop', 'event'].includes(s.screen) || pending)) {
      screen = s.screen; render();
    } else if (run.mode === 'bossrush') { startBossFight(); render(); }
    else if (run.layer >= 0 && run.node) { enterNode(run.node); } // old save: replay the room, never skip it
    else { screen = 'map'; render(); }
  } }
  else if (a === 'help') helpOverlay();
  else if (a === 'deck') { if (run) deckOverlay(); }
  else if (a === 'closeoverlay') closeOverlay();
  else if (a === 'mute') { muted = !muted; audio.setMuted(muted); render(); if ($('#overlay')) menuOverlay(); }
  else if (a === 'comfort') comfortOverlay();
  else if (a === 'restart') { closeOverlay(); if (confirm('Abandon this night and start over?'))
    startRun(run && run.mode === 'daily' ? dailySeed() : (Date.now() % 2147483647) || 1, run ? run.mode : 'classic'); }
  else if (a === 'serve') {
    if (!battle || !battle.wok.length || resolving || debounced('serve', 300)) return;
    if (battle.guests[target] && battle.guests[target].gone)
      target = battle.guests.findIndex(g => !g.gone);
    const ev = serveDish(run, battle, target);
    handleEvents(ev);
    if (screen === 'battle') render();
    if (ev) for (const e of ev) if (e.t === 'feed' || e.t === 'splash') {
      const el = ui.querySelectorAll('.guest')[e.guest];
      if (el) el.classList.add('fed');
    }
  }
  else if (a === 'endturn') {
    if (!battle || battle.done || resolving || debounced('endturn', 420)) return;
    // a double-click must not skip a whole second turn
    audio.play('turn', 0.97 + Math.random() * 0.06);
    scene.steam(352, 356, 14); juice('small');
    const ev = endTurn(run, battle);
    handleEvents(ev);
    if (screen === 'battle') render();
  }
  else if (a === 'skipreward') { if (locked() || (pending && (pending.takenCard || pending.takenRelic))) return; gainGold(run, 25); audio.play('coin'); afterRoom(); }
  else if (a === 'leaveshop') { if (!locked()) afterRoom(); }
  else if (a === 'removecard') { if (run.deck.length <= 5) toast('A deck needs at least 5 cards');
    else if (run.gold >= pending.stock.removePrice) {
    run.gold -= pending.stock.removePrice; pending.paidPick = true; pending.paidAmount = pending.stock.removePrice; deckOverlay('remove'); } }
  else if (a === 'upgradecard') { if (!run.deck.some(inst => !isUp(inst))) toast('Every card is already upgraded');
    else if (run.gold >= pending.stock.upgradePrice) {
    run.gold -= pending.stock.upgradePrice; pending.paidPick = true; pending.paidAmount = pending.stock.upgradePrice; deckOverlay('upgrade'); } }
  else if (a === 'restheal') { if (locked()) return; run.rep = Math.min(run.maxRep, run.rep + 8); audio.play('star'); afterRoom(); toast('+8 reputation'); }
  else if (a === 'restupgrade') { if (!run.deck.some(inst => !isUp(inst))) toast('Every card is already upgraded'); else deckOverlay('upgrade'); }
  else if (a === 'restremove') { if (run.deck.length <= 5) toast('A deck needs at least 5 cards'); else deckOverlay('remove'); }
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    hideTip();
    if ($('#overlay')) closeOverlay();
    else if (run && screen !== 'title') menuOverlay();
    return;
  }
  if (e.repeat) return; // holding a key is one press, not a stream of turns/serves
  if ($('#overlay')) return;
  const ae = document.activeElement;
  if ((e.key === ' ' || e.key === 'Enter') && ae && ae !== document.body
      && (ae.tagName === 'BUTTON' || ae.getAttribute('role') === 'button')) return;
  if (screen === 'title' && (e.key === 'Enter' || e.key === ' ')) { act('new'); return; }
  const k = e.key.toLowerCase();
  if (k === 'h') helpOverlay();
  else if (k === 'd' && run) deckOverlay();
  else if (k === 'm') act('mute');
  else if (screen === 'battle' && battle) {
    if (/^[1-9]$/.test(k)) playFromHand(Number(k) - 1);
    else if (k === 'enter' || k === ' ') { e.preventDefault(); act('serve'); }
    else if (k === 'e') act('endturn');
    else if (k === 'arrowright' || k === 'arrowleft') {
      const alive = battle.guests.map((g, i) => g.gone ? -1 : i).filter(i => i >= 0);
      if (!alive.length || resolving) return;
      const cur = alive.indexOf(target);
      target = alive[(cur + (k === 'arrowright' ? 1 : alive.length - 1)) % alive.length];
      audio.play('click', 1.12); render();
    }
  }
});
addEventListener('pointerdown', () => audio.ensure(), { once: true });

// ---------- screenshot staging (?shot=cover|map|reward|over) ----------
function stageShot(kind) {
  run = newRun(20261213);
  run.rep = 19; run.gold = 186;
  run.deck = ['rice','rice','bokchoy','egg','flashfry','scallion','chilioil','crayfish','shrimp','noodle',
    'dan dan','mapo','sichuan','peanut','vinegar','pork','mango','toss','sear','goldrice','stinky','double'];
  run.relics = ['heirloom', 'chilijar', 'neonsign', 'lanterns'];
  run.recipesFound = ['Mala Crayfish', 'Egg Fried Rice', 'Dan Dan Fireworks', 'Garlic Shrimp Noodles'];
  run.stats = { served: 41, perfect: 6, walkouts: 2, goldEarned: 612, battles: 9 };
  const rng = rngOf(run);
  if (kind === 'cover') {
    run.layer = 14; run.node = '14-0'; run.tutorialDone = true;
    battle = startBattle(run, 'boss', rng);
    const king = battle.guests[0];
    king.phase = 1; king.course = 'Course II - The Main Event';
    king.likes = ['spicy', 'umami']; king.hates = ['fresh'];
    king.app = 128; king.fed = 20; king.pat = 11; king.intent = 'picky';
    battle.hand = ['scallion', 'rice', 'egg', 'noodle', 'mango'];
    battle.wok = ['chilioil', 'crayfish', 'peanut'];
    battle.draw = run.deck.slice(0, 9); battle.discard = run.deck.slice(0, 7);
    battle.energy = 2; battle.heat = 5; target = 0; screen = 'battle';
    render();
    // no banner in the cover staging: every HUD element stays unobstructed
    scene.steam(352, 350, 16); scene.burst(352, 392, 26, '#ffb84d', 210, 0.8, 4, 200);
  } else if (kind === 'map') {
    run.mode = 'endless'; run.endlessNight = 1;
    run.layer = 7; run.node = run.map[7][0].id; screen = 'map'; render();
  } else if (kind === 'reward') {
    run.layer = 9; run.node = run.map[9][0].id;
    pending = { choices: ['emperor', 'laksa', 'durian'], relic: 'chalkmenu', elite: true };
    screen = 'reward'; render();
  } else if (kind === 'over') {
    // Boss Rush lineup: Inspector, Rival, Queen, King in one frame.
    run.mode = 'bossrush'; run.bossIndex = 3; run.layer = 14; run.node = '14-0'; run.tutorialDone = true;
    battle = startBattle(run, 'boss', rng);
    const king = battle.guests[0];
    const mk = (id, app, fed, pat, intent) => ({ ...king, id, name: GUEST[id].name, title: GUEST[id].title,
      app, fed, pat, intent, likes: [...GUEST[id].likes], hates: [...GUEST[id].hates],
      hiddenHates: id === 'inspector', dmg: GUEST[id].dmg + 2, course: null, phase: 0, gone: false });
    battle.guests = [mk('inspector', 92, 30, 14, 'picky'), mk('rival', 96, 44, 12, 'heckle'),
      mk('queen', 104, 58, 13, 'tip'),
      { ...king, phase: 1, course: 'Course II - The Main Event', likes: ['spicy', 'umami'],
        hates: ['fresh'], app: 128, fed: 20, pat: 11, intent: 'picky' }];
    battle.hand = ['scallion', 'rice', 'egg', 'noodle', 'mango'];
    battle.wok = ['chilioil', 'crayfish', 'peanut'];
    battle.draw = run.deck.slice(0, 9); battle.discard = run.deck.slice(0, 7);
    battle.energy = 2; battle.heat = 5; target = 3; screen = 'battle';
    render();
    scene.steam(352, 350, 16); scene.burst(352, 392, 26, '#ffb84d', 210, 0.8, 4, 200);
  } else { screen = 'title'; render(); }
  syncRng(run, rng);
}
if (SHOT) stageShot(SHOT); else render();
