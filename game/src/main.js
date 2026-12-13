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
const scene = new Scene($('#scene'));
const audio = new AudioEngine();
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let run = null, battle = null, screen = 'title', target = 0, pending = null;
let muted = false, reduceShake = false, toastMsg = '', resolving = false;

function fit() {
  scene.resize();
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  $('#stage').style.transform = `scale(${s})`;
}
addEventListener('resize', fit); fit();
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
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem('neon-wok-save'));
    return s && s.run && !s.run.over && Array.isArray(s.run.deck) && Array.isArray(s.run.relics)
      && Array.isArray(s.run.map) && s.run.map.length === 15 ? s : null; }
  catch (e) { return null; }
}
function toast(msg) { toastMsg = msg; render(); setTimeout(() => { if (toastMsg === msg) { toastMsg = ''; render(); } }, 2400); }
function juice(tier) { if (!reduceShake) scene.shake = Math.max(scene.shake, { s: 0.14, m: 0.38, l: 0.8 }[tier] || 0.2); }

// ---------- shared components ----------
const ROLE_LABEL = { base: 'BASE - FIRST', main: 'MAIN', finish: 'FINISH - LAST', tech: 'TECHNIQUE' };
const ROLE_COLOR = { base: '#c98a4b', main: '#d93a2b', finish: '#4fb286', tech: '#2e7f9e' };
function cardHTML(inst, cls = '', attrs = '') {
  const c = cardOf(inst), up = isUp(inst);
  const flavs = c.flavors.length ? c.flavors.map(f => `<i style="background:${FLAVOR_COLOR[f]}" title="${f}"></i>`).join('')
    : '<i style="background:#d9c49a"></i>';
  return `<div class="card ${c.rarity}${up ? ' up' : ''} ${cls}" ${attrs} title="${esc(c.text)}">
    <div class="cost">${c.cost}</div>
    <div class="role" style="background:${ROLE_COLOR[c.role]}">${ROLE_LABEL[c.role]}</div>
    <div class="art" style="background:radial-gradient(90px 60px at 50% 30%, #fff8ea, transparent 72%),linear-gradient(160deg, ${c.color}66, ${c.color}cc)">${icon(c.icon, 92)}</div>
    <h4>${esc(c.name)}${up ? ' +' : ''}</h4>
    <div class="feed">FEED ${feedOf(inst, run)}${c.flavors.length ? ' - ' + c.flavors.join(' / ') : ''}</div>
    <p>${esc(c.text)}</p><div class="flavs">${flavs}</div></div>`;
}
function topbarHTML() {
  if (!run) return '';
  const shownRelics = run.relics.slice(0, 9);
  const relics = shownRelics.map(id => `<div class="relicchip" title="${esc(RELIC[id].name)}: ${esc(RELIC[id].text)}">${icon(RELIC[id].icon, 27)}</div>`).join('')
    + (run.relics.length > 9 ? `<div class="relicchip" title="${esc(run.relics.slice(9).map(id => RELIC[id].name).join(' - '))}" style="font-weight:900;font-size:13px">+${run.relics.length - 9}</div>` : '');
  return `<div id="topbar">
    <div id="logo">NEON <span>WOK</span></div>
    <div class="stat" title="Reputation: your life. Walkouts and bad reviews cost it.">&#9733; ${num('rep', run.rep)}<small>REP</small></div>
    <div class="stat" title="Gold: spend it at supply shops.">&#9679; ${num('gold', run.gold)}<small>GOLD</small></div>
    <div class="stat" title="Your deck">${num('deck', run.deck.length)}<small>CARDS</small></div>
    <div class="stat"><small>${(MODES[run.mode] || MODES.classic).name}${run.mode === 'endless' && run.endlessNight ? ' - NIGHT ' + (run.endlessNight + 1) : ''}${run.mode === 'bossrush' ? ' - BOSS ' + Math.min(4, run.bossIndex + 1) + ' / 4' : ''}</small></div>
    <div class="stat" style="font-size:19px">${run.layer < 0 ? 'TONIGHT' : 'ACT ' + (run.layer < 5 ? 1 : run.layer < 10 ? 2 : 3) + ' - FLOOR ' + (run.layer + 1) + '/15'}</div>
    <div id="relicbar">${relics}</div>
    <button class="iconbtn" data-act="deck" title="View deck (D)">&#9776;</button>
    <button class="iconbtn" data-act="help" title="How to play (H)">?</button>
    <button class="iconbtn" data-act="shake" title="Toggle screen shake">${reduceShake ? '&#9675;' : '&#9673;'}</button>
    <button class="iconbtn" data-act="mute" title="Toggle sound (M)">${muted ? '&#215;' : '&#9834;'}</button>
    <button class="iconbtn" data-act="restart" title="Abandon run and restart">&#8635;</button>
  </div>${toastMsg ? `<div class="toast panel">${esc(toastMsg)}</div>` : ''}`;
}

// ---------- screens ----------
function render() {
  const screens = { title: titleHTML, map: mapHTML, battle: battleHTML, reward: rewardHTML,
    shop: shopHTML, rest: restHTML, event: eventHTML, over: overHTML };
  const ov = $('#overlay');
  ui.innerHTML = (screen === 'title' ? '' : topbarHTML()) + (screens[screen] || titleHTML)()
    + (ov ? ov.outerHTML : '');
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
      <span class="kbd">Enter</span> serve, <span class="kbd">E</span> end turn. <span style="display:inline-block;background:rgba(20,16,40,.82);border:2px solid rgba(255,207,92,.65);border-radius:999px;padding:8px 22px;font-size:16px;letter-spacing:1px;color:#ffcf5c">82 CARDS - 24 RELICS - 15 FLOORS - 18 CUSTOMERS - 16 RECIPES - 4 MODES</span></p>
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
        stroke="${live ? 'rgba(255,207,92,.95)' : 'rgba(255,233,176,.62)'}" stroke-width="${live ? 4.5 : 3}" stroke-dasharray="${live ? '0' : '6 7'}"/>`;
    }
  }
  const avail = availableNodes();
  for (const layer of run.map) for (const n of layer) {
    const [x, y] = pos(n), [label, ic] = NODE_META[n.type];
    const cls = ['mapnode', n.type === 'boss' ? 'boss' : '', avail.includes(n.id) ? 'avail' : '',
      n.layer < run.layer || (n.layer === run.layer && run.node !== n.id) ? 'done' : '',
      run.node === n.id ? 'here' : ''].join(' ');
    const NC={battle:'#8a3b2e',elite:'#8a6d1f',shop:'#1f6f66',rest:'#3d4a8a',event:'#6b4f8a',boss:'#8a1f2d'};
    nodes += `<div class="${cls}" style="left:${x}px;top:${y}px;background:radial-gradient(circle at 35% 28%, ${NC[n.type]}cc, #241f47 78%)" ${avail.includes(n.id) ? `data-node="${n.id}"` : ''}
      title="${label}">${icon(ic, n.type === 'boss' ? 62 : 42)}<small>${n.type === 'boss' ? 'KING OF THE NIGHT MARKET' : label}</small></div>`;
  }
  const acts = [[2, 'ACT I - LANTERN LANE'], [7, 'ACT II - SMOKE ALLEY'], [12, 'ACT III - THE LAST STRETCH']]
    .map(([l, t]) => `<div class="actlabel" style="left:${60 + l * (W - 120) / 14}px;top:38px">${t}</div>`).join('');
  return `<div class="screen"><div style="padding-top:62px">
    <h2 class="screentitle">THE NIGHT MARKET</h2>
    <p class="screensub">Pick the next room. The lane ends at the final room: the King of the Night Market, three courses deep.</p>
    <p style="text-align:center;font-weight:900;letter-spacing:1.5px;color:#8fe3d8;text-shadow:0 2px 8px #000;margin:2px 0 10px;position:relative;z-index:6">${(MODES[run.mode] || MODES.classic).name}${run.mode === 'endless' ? ' - NIGHT ' + (run.endlessNight + 1) : ''} - 82 CARDS - 24 RELICS - 18 CUSTOMERS - 16 RECIPES</p>
    <div id="mapwrap"><div style="position:absolute;inset:0;display:flex;border-radius:20px;overflow:hidden"><div style="flex:1;background:linear-gradient(180deg,rgba(217,58,43,.10),transparent 55%)"></div><div style="flex:1;background:linear-gradient(180deg,rgba(46,196,182,.09),transparent 55%)"></div><div style="flex:1;background:linear-gradient(180deg,rgba(255,207,92,.12),transparent 55%)"></div></div>${acts}<div style="position:absolute;left:16px;bottom:12px;z-index:6;background:rgba(8,9,26,.82);border:1.5px solid rgba(255,255,255,.25);border-radius:999px;padding:6px 16px;font-size:12.5px;font-weight:900"><span style="color:#2ec4b6">● YOU</span> &nbsp;<span style="color:#ffcf5c">● NEXT</span> &nbsp;<span style="color:#9a93b8">● DONE</span></div><svg width="${W}" height="${H}" style="position:absolute;inset:0">${paths}</svg>${nodes}</div>
  </div></div>`;
}
function availableNodes() {
  if (run.layer === -1) return [run.map[0][0].id];
  const cur = run.map[run.layer].find(n => n.id === run.node);
  return cur ? cur.next : [];
}
function guestHTML(g, i) {
  const meta = GUEST[g.id];
  const pct = Math.min(100, 100 * g.fed / g.app);
  const intent = INTENT_TEXT[g.intent];
  const tastes = `<span class="like">Loves ${g.likes.join(' + ') || 'anything'}</span>` +
    (g.hates.length ? ` - <span class="hate">${g.hiddenHates ? 'Hates ???' : 'Hates ' + g.hates.join(' + ')}</span>` : '');
  const mood = g.gone ? 'calm' : pct >= 75 ? 'happy' : g.pat <= 4 ? 'angry' : pct < 35 ? 'hungry' : 'calm';
  return `<div class="guest ${i === target ? 'target' : ''} ${g.gone ? 'gone' : ''}" data-guest="${i}">
    <div class="intent"><b>${intent[0]}</b><span class="sub">${intent[1]}</span><span class="patpill ${g.pat <= 4 ? 'low' : ''}">PATIENCE ${Math.max(0, g.pat)}</span></div>
    <div class="gcard">${guestArt({ ...meta, id: g.id }, (g.id === 'king' || g.id === 'queen') ? 192 : 164, mood)}
      <h4>${esc(g.name)}</h4><div class="title">${esc(g.course || g.title)}</div>
      <div class="bowlbar"><i data-bar="app${i}" data-val="${pct.toFixed(1)}" style="width:${pct}%"></i><span>APPETITE ${num('app' + i, g.fed)} / ${g.app}</span></div>
      <div class="patrow"><span style="color:#8fe3d8">Intent fires at turn end</span>
      <span style="color:#ff9a8a" title="Reputation lost if they walk out">-${g.dmg} REP if they walk</span></div>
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
    return `<div class="slot filled" data-wok="${i}" title="Click to take it back">${icon(c.icon, 50)}
      <div class="sname">${esc(c.name)}</div><div class="sfeed">FEED ${feedOf(inst, run)}</div></div>`;
  }).join('');
  const heatCols = ['#42a5f5', '#42a5f5', '#ffb300', '#fb8c00', '#ff6d00', '#ff3d00', '#d50000', '#4a148c', '#212121'];
  const heatbar = heatCols.map((col, i) => `<i class="${b.heat > i ? 'on' : ''}" style="background:${col}"></i>`).join('');
  const burntAt = run.relics.includes('castiron') ? 8 : 7;
  const heatName = b.heat >= burntAt ? (run.relics.includes('icebucket') ? 'BURNT - ICE BUCKET SAVES IT' : 'BURNT ZONE - serve now or cool it!')
    : b.heat >= 5 ? 'WOK HEI x1.55' : b.heat >= 3 ? 'FIERCE x1.25' : 'GENTLE x1.0';
  const hand = b.hand.map((inst, i) => {
    const c = cardOf(inst), playable = c.cost <= b.energy && b.wok.length < 3;
    const rot = (i - (b.hand.length - 1) / 2) * 2.6, lift = Math.abs(i - (b.hand.length - 1) / 2) * 5;
    return cardHTML(inst, playable ? 'playable' : 'dim',
      `data-hand="${i}" style="transform:rotate(${rot}deg) translateY(${lift}px)"`);
  }).join('');
  const tut = tutorialHTML();
  const chainN = preview ? Math.round((preview.chainMul - 1) / 0.25) : 0;
  const remain = tgt ? Math.max(0, tgt.app - tgt.fed) : 0;
  const chainStrip = `<div id="chainstrip"><span>WOK HEI CHAIN</span>${[0,1,2].map(i =>
    `<span class="pep ${preview && i < preview.links ? 'on' : ''}">${icon('chili', 22)}</span>`).join('')}
    <span class="chainval">x${preview ? preview.chainMul.toFixed(2) : '1.00'}</span>
</div>`;
  return `<div class="screen">
    <div id="vignette-bad"></div>
    ${tut}
    <div id="guests">${b.guests.map(guestHTML).join('')}</div>
    <div id="wokui">
      ${chainStrip}
      <div id="slots">${slots}</div>
      <div id="heatwrap"><div id="heatbar">${heatbar}</div>
        <div id="heatlabel">HEAT ${num('heat', b.heat)} - ${heatName}</div></div>
      ${preview ? `<div id="dishpreview">${esc(preview.name)}${preview.recipe ? ' - SECRET RECIPE!' : ''}
        <span id="versus"><span class="remain">APPETITE LEFT <b>${num('remain', remain)}</b></span><span class="vs">VS</span>
        <span class="serveval">SERVE <b>${num('serve', preview.value)}</b></span><span>${preview.value >= remain ? 'FULL! OVERFEED x' + (preview.value / Math.max(1, remain)).toFixed(2) : 'NEED ' + (remain - preview.value) + ' MORE'}</span></span>
        ${preview.notes.length ? `<span class="warn">${esc(preview.notes.join(' - '))}</span>` : ''}</div>`
        : `<div id="dishpreview">Play cards into the wok in order: <b>BASE - MAIN - FINISH</b>. Click a guest to target them.</div>`}
      <br><button class="btn red" id="servebtn" data-act="serve" ${b.wok.length ? '' : 'disabled'}>
        SERVE THE DISH</button>
    </div>
    <div id="energy"><div><b>${num('energy', b.energy)}</b><small>FIRE / ${b.maxEnergy}</small></div></div>
    <div class="pile" id="drawpile" data-act="deck" title="Draw pile - click to view your deck"><div><b>${b.draw.length}</b><small>DECK</small></div></div>
    <div class="pile" id="discardpile" title="Discard - the wash basin"><div><b>${b.discard.length}</b><small>WASHED</small></div></div>
    <div id="hand" style="transform:translateX(-50%) scale(${Math.min(1, 7.4 / Math.max(1, b.hand.length)).toFixed(3)})">${hand}</div>
    <button class="btn ${b.wok.length ? 'ghost' : 'teal'}" id="endturn" data-act="endturn">END TURN &#9654;</button>
    <div id="banner"></div>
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
  return `<div id="tutorial" class="panel">${lines[0]}<small>${lines[1]}</small></div>`;
}
function rewardHTML() {
  const p = pending;
  return `<div class="screen"><div class="centercol">
    <h2 class="screentitle">${p.elite ? 'ELITE FED!' : 'GUESTS FED!'}</h2>
    <p class="screensub">The stall glows. Choose one card for your deck${p.relic ? ', and take the relic they left behind' : ''} - or skip for 25 gold.</p>
    <div class="choiceRow">${p.choices.map(id => cardHTML(id, '', `data-reward="${id}"`)).join('')}
      ${p.relic ? `<div class="reliccard panel" data-relic="${p.relic}">${icon(RELIC[p.relic].icon, 96)}
        <h4>${esc(RELIC[p.relic].name)}</h4><p>${esc(RELIC[p.relic].text)}</p><div class="price">RELIC - FREE</div></div>` : ''}
    </div>
    ${p.takenCard || p.takenRelic ? '' : '<button class="btn ghost" data-act="skipreward" style="margin-top:26px">SKIP - TAKE 25 GOLD</button>'}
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
function showOverlay(html) {
  const old = $('#overlay'); if (old) old.remove();
  ui.insertAdjacentHTML('beforeend', html); bind();
}
function closeOverlay() {
  const ov = $('#overlay'); if (ov) ov.remove();
  if (pending && pending.paidPick) { // paid for a pick, changed your mind: refund
    run.gold += pending.paidAmount || 0; pending.paidPick = false; pending.paidAmount = 0;
    toast('Gold refunded'); render();
  }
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
    arrows switch guest, D deck, H help, M mute. Your run auto-saves.</p></div>`));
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
  ui.appendChild(el); setTimeout(() => el.remove(), 1300);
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
      audio.play('gulp'); audio.play(e.perfect ? 'star' : 'coin'); juice(e.perfect ? 'l' : 'm');
    } else if (e.t === 'walkout') {
      const [x, y] = guestXY(e.guest);
      floater(x - 30, y - 50, `WALKOUT! -${e.dmg} REP`, '#ff6b5e', 30);
      const v = $('#vignette-bad'); if (v) { v.style.opacity = 1; setTimeout(() => v.style.opacity = 0, 420); }
      audio.play('bad'); juice('l');
    } else if (e.t === 'phase') {
      banner(e.course.toUpperCase(), 'THE KING DEMANDS MORE');
      audio.play('phase'); juice('l'); scene.burst(940, 260, 46, '#ff4d6d', 280, 1, 6, 120);
    } else if (e.t === 'serve') {
      banner(e.name.toUpperCase(), `${e.heatName} - CHAIN x${e.chainMul.toFixed(2)}${e.recipe ? ' - SECRET RECIPE!' : ''}`);
      floater(700, 300, e.recipe ? 'SECRET RECIPE!' : 'PLATED!', '#8fe3a8', 30);
      scene.toss = 1; scene.steam(352, 360, 18);
      scene.burst(352, 392, 26, '#ffb84d', 230, 0.7, 4, 200);
      scene.confetti(352, 360, e.recipe ? 30 : 14);
      audio.play('serve'); audio.play('chain' + Math.min(3, e.links || 0));
      setTimeout(() => audio.play('sizzle'), 90);
      setTimeout(() => audio.play('plate'), 620);
      juice('m');
      const gi = e.guest;
      setTimeout(() => { // flying plate, appended after the post-serve render
        const [gx, gy] = guestXY(gi);
        const el = document.createElement('div');
        el.className = 'dishfly'; el.innerHTML = icon('bowl', 74);
        el.style.left = '316px'; el.style.top = '356px';
        el.style.setProperty('--dx', Math.max(180, (gx - 316) * 0.62) + 'px');
        el.style.setProperty('--dy', (gy - 470) + 'px');
        ui.appendChild(el); setTimeout(() => el.remove(), 820);
      }, 30);
    } else if (e.t === 'gold') audio.play('coin');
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
      setTimeout(() => { screen = 'reward'; battle = null; resolving = false; save(); render(); audio.play('bell'); }, 1250);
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
    setTimeout(() => { screen = 'reward'; battle = null; resolving = false; save(); render(); audio.play('bell'); }, 1250);
  }
}
function finishRun() {
  resolving = true;
  try { localStorage.removeItem('neon-wok-save'); } catch (e) {}
  setTimeout(() => {
    screen = 'over'; battle = null; resolving = false; render(); audio.play(run.won ? 'win' : 'lose');
    if (run.won) for (let i = 0; i < 5; i++) setTimeout(() =>
      scene.burst(240 + i * 200, 220, 36, ['#ffcf5c', '#ff4d6d', '#2ec4b6'][i % 3], 260, 1.1, 5, 180), i * 180);
  }, 1100);
}
function afterRoom() {
  const nextBoss = pending && pending.nextBoss;
  pending = null;
  if (nextBoss && run.mode === 'bossrush') { startBossFight(); save(); render(); return; }
  screen = 'map'; save(); render();
}

// ---------- input ----------
function bind() {
  ui.querySelectorAll('[data-act]').forEach(el => el.onclick = () => { el.blur(); act(el.dataset.act); });
  ui.querySelectorAll('[data-node]').forEach(el => el.onclick = () => enterNode(el.dataset.node));
  ui.querySelectorAll('[data-hand]').forEach(el => el.onclick = () => playFromHand(Number(el.dataset.hand)));
  ui.querySelectorAll('[data-wok]').forEach(el => el.onclick = () => {
    if (resolving) return;
    const r = unplayCard(run, battle, Number(el.dataset.wok));
    if (r) { audio.play('click'); if (Array.isArray(r)) handleEvents(r); render(); } });
  ui.querySelectorAll('[data-guest]').forEach(el => el.onclick = () => {
    if (resolving || battle.guests[Number(el.dataset.guest)].gone) return;
    target = Number(el.dataset.guest); audio.ensure(); audio.play('click'); render(); });
  ui.querySelectorAll('[data-reward]').forEach(el => el.onclick = () => {
    if (pending.takenCard) return;
    pending.takenCard = true;
    run.deck.push(el.dataset.reward); audio.play('star');
    toast(`${CARD[el.dataset.reward].name} joins your deck`);
    if (pending.relic) { pending.choices = []; render(); } else afterRoom();
  });
  ui.querySelectorAll('[data-relic]').forEach(el => el.onclick = () => {
    if (pending.takenRelic) return;
    pending.takenRelic = true;
    run.relics.push(el.dataset.relic); audio.play('star');
    toast(`${RELIC[el.dataset.relic].name} acquired`);
    if (pending.choices.length) { pending.relic = null; render(); } else afterRoom();
  });
  ui.querySelectorAll('[data-buy]').forEach(el => el.onclick = () => {
    const price = Number(el.dataset.price);
    if (run.gold < price) return;
    run.gold -= price; run.deck.push(el.dataset.buy);
    pending.stock.cards = pending.stock.cards.filter(c => c.id !== el.dataset.buy);
    audio.play('coin'); save(); render();
  });
  ui.querySelectorAll('[data-buyrelic]').forEach(el => el.onclick = () => {
    const price = Number(el.dataset.price);
    if (run.gold < price) return;
    run.gold -= price; run.relics.push(el.dataset.buyrelic); pending.stock.relic = null;
    audio.play('star'); save(); render();
  });
  ui.querySelectorAll('[data-event]').forEach(el => el.onclick = () => applyEvent(Number(el.dataset.event)));
  ui.querySelectorAll('[data-pick]').forEach(el => el.onclick = () => applyPick(el.dataset.pick, el.dataset.pickmode));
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
  if (screen !== 'battle' || !battle || resolving) return;
  audio.ensure();
  const ev = playCard(run, battle, i);
  if (!ev) { toast(battle.wok.length >= 3 ? 'The wok holds 3 cards - serve it!' : 'Not enough Fire for that card'); return; }
  scene.toss = Math.max(scene.toss, 0.55);
  scene.burst(352, 392, 9, '#ffb84d', 150, 0.5, 3.4, 190);
  audio.play('sizzle'); juice('s');
  handleEvents(ev);
  if (screen === 'battle') render();
}
function act(a) {
  audio.ensure();
  if (a === 'new') { audio.play('bell'); startRun((Date.now() % 2147483647) || 1, 'classic'); }
  else if (a === 'daily') { audio.play('bell'); startRun(dailySeed(), 'daily'); }
  else if (a === 'endless') { audio.play('bell'); startRun((Date.now() % 2147483647) || 1, 'endless'); }
  else if (a === 'bossrush') { audio.play('phase'); startRun((Date.now() % 2147483647) || 1, 'bossrush'); }
  else if (a === 'continue') { const s = loadSave(); if (s) {
    run = s.run; battle = s.battle || null; pending = s.pending || null;
    target = s.target || 0; resolving = false; shownNums.clear(); shownBars.clear();
    if (pending && pending.paidPick) { run.gold += pending.paidAmount || 0; pending.paidPick = false; pending.paidAmount = 0; }
    if (s.screen && s.screen !== 'title' && s.screen !== 'over' && (s.screen !== 'battle' || battle)
        && (!['reward', 'shop', 'event'].includes(s.screen) || pending)) {
      screen = s.screen; render();
    } else if (run.mode === 'bossrush') { startBossFight(); render(); }
    else if (run.layer >= 0 && run.node) { enterNode(run.node); } // old save: replay the room, never skip it
    else { screen = 'map'; render(); }
  } }
  else if (a === 'help') helpOverlay();
  else if (a === 'deck') { if (run) deckOverlay(); }
  else if (a === 'closeoverlay') closeOverlay();
  else if (a === 'mute') { muted = !muted; audio.setMuted(muted); render(); }
  else if (a === 'shake') { reduceShake = !reduceShake; toast(reduceShake ? 'Screen shake off' : 'Screen shake on'); }
  else if (a === 'restart') { if (confirm('Abandon this night and start over?'))
    startRun(run && run.mode === 'daily' ? dailySeed() : (Date.now() % 2147483647) || 1, run ? run.mode : 'classic'); }
  else if (a === 'serve') {
    if (!battle || !battle.wok.length || resolving) return;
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
    if (!battle || battle.done || resolving) return;
    audio.play('turn');
    const ev = endTurn(run, battle);
    handleEvents(ev);
    if (screen === 'battle') render();
  }
  else if (a === 'skipreward') { if (pending && (pending.takenCard || pending.takenRelic)) return; gainGold(run, 25); audio.play('coin'); afterRoom(); }
  else if (a === 'leaveshop') afterRoom();
  else if (a === 'removecard') { if (run.deck.length <= 5) toast('A deck needs at least 5 cards');
    else if (run.gold >= pending.stock.removePrice) {
    run.gold -= pending.stock.removePrice; pending.paidPick = true; pending.paidAmount = pending.stock.removePrice; deckOverlay('remove'); } }
  else if (a === 'upgradecard') { if (!run.deck.some(inst => !isUp(inst))) toast('Every card is already upgraded');
    else if (run.gold >= pending.stock.upgradePrice) {
    run.gold -= pending.stock.upgradePrice; pending.paidPick = true; pending.paidAmount = pending.stock.upgradePrice; deckOverlay('upgrade'); } }
  else if (a === 'restheal') { run.rep = Math.min(run.maxRep, run.rep + 8); audio.play('star'); afterRoom(); toast('+8 reputation'); }
  else if (a === 'restupgrade') { if (!run.deck.some(inst => !isUp(inst))) toast('Every card is already upgraded'); else deckOverlay('upgrade'); }
  else if (a === 'restremove') { if (run.deck.length <= 5) toast('A deck needs at least 5 cards'); else deckOverlay('remove'); }
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeOverlay(); return; }
  if ($('#overlay')) return;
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
      render();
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
    const pv = dishPreview(battle.wok, battle.heat, king, run);
    banner('MALA CRAYFISH', `WOK HEI x${pv.heatMul} - CHAIN x${pv.chainMul.toFixed(2)} - SECRET RECIPE!`);
    scene.steam(352, 350, 16); scene.burst(352, 392, 26, '#ffb84d', 210, 0.8, 4, 200);
  } else if (kind === 'map') {
    run.mode = 'endless'; run.endlessNight = 1;
    run.layer = 7; run.node = run.map[7][0].id; screen = 'map'; render();
  } else if (kind === 'reward') {
    run.layer = 9; run.node = run.map[9][0].id;
    pending = { choices: ['emperor', 'laksa', 'durian'], relic: 'chalkmenu', elite: true };
    screen = 'reward'; render();
  } else if (kind === 'over') {
    run.layer = 14; run.won = true; run.over = true; screen = 'over'; render();
    for (let i = 0; i < 4; i++) scene.burst(260 + i * 250, 200, 30, ['#ffcf5c', '#ff4d6d', '#2ec4b6'][i % 3], 240, 1.2, 5, 160);
  } else { screen = 'title'; render(); }
  syncRng(run, rng);
}
if (SHOT) stageShot(SHOT); else render();
