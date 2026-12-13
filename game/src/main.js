// Neon Wok: Last Order - UI flow. Engine in engine.js, scene in scene.js, art in art.js.
import { CARD, GUEST, RELIC, EVENTS, FLAVOR_COLOR } from './data.js';
import { newRun, startBattle, playCard, unplayCard, serveDish, endTurn, dishPreview,
  cardChoices, relicChoice, shopStock, rngOf, syncRng, cardOf, feedOf, baseId, isUp, INTENT_TEXT, actOf } from './engine.js';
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
let muted = false, reduceShake = false, toastMsg = '';

function fit() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  $('#stage').style.transform = `scale(${s})`;
}
addEventListener('resize', fit); fit();
let lastT = performance.now();
(function loop(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
  scene.heat = battle && screen === 'battle' ? battle.heat : 3;
  scene.mode = (screen === 'battle' || screen === 'title') ? screen : 'bg';
  scene.frame(dt);
  requestAnimationFrame(loop);
})(lastT);

const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function save() {
  if (run && !SHOT) try { localStorage.setItem('neon-wok-save', JSON.stringify({ run, screen: screen === 'battle' ? 'map' : screen })); } catch (e) {}
}
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem('neon-wok-save')); return s && s.run && !s.run.over ? s : null; }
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
    <div class="art" style="background:linear-gradient(160deg, ${c.color}33, ${c.color}88)">${icon(c.icon, 76)}</div>
    <h4>${esc(c.name)}${up ? ' +' : ''}</h4>
    <div class="feed">FEED ${feedOf(inst, run)}${c.flavors.length ? ' - ' + c.flavors.join(' / ') : ''}</div>
    <p>${esc(c.text)}</p><div class="flavs">${flavs}</div></div>`;
}
function topbarHTML() {
  if (!run) return '';
  const relics = run.relics.map(id => `<div class="relicchip" title="${esc(RELIC[id].name)}: ${esc(RELIC[id].text)}">${icon(RELIC[id].icon, 27)}</div>`).join('');
  return `<div id="topbar">
    <div id="logo">NEON <span>WOK</span></div>
    <div class="stat" title="Reputation: your life. Walkouts and bad reviews cost it.">&#9733; ${run.rep}<small>REP</small></div>
    <div class="stat" title="Gold: spend it at supply shops.">&#9679; ${run.gold}<small>GOLD</small></div>
    <div class="stat" title="Your deck">${run.deck.length}<small>CARDS</small></div>
    <div class="stat"><small>${run.layer < 0 ? 'TONIGHT' : 'ROOM ' + (run.layer + 1) + ' / 15'}</small></div>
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
  ui.innerHTML = (screen === 'title' ? '' : topbarHTML()) + (screens[screen] || titleHTML)();
  bind();
}
function titleHTML() {
  const saved = loadSave();
  return `<div class="screen"><div class="centercol" style="justify-content:flex-start;padding-top:64px">
    <div class="bigtitle">NEON <span>WOK</span></div>
    <div style="font-size:30px;font-weight:900;letter-spacing:7px;color:#2ec4b6;text-shadow:0 0 20px rgba(46,196,182,.8)">LAST ORDER</div>
    <p class="subtitle">A roguelike deckbuilder where the enemies are hungry guests and your weapon is
      <b>order</b>: base first, main next, finish last. Every card you play ticks their patience down.
      Feed the King of the Night Market before the lanterns go out.</p>
    <div class="menurow">
      <button class="btn red" data-act="new" style="font-size:22px;padding:16px 38px">OPEN THE STALL</button>
      ${saved ? '<button class="btn teal" data-act="continue" style="font-size:22px;padding:16px 30px">CONTINUE TONIGHT</button>' : ''}
      <button class="btn ghost" data-act="help" style="font-size:20px;padding:16px 28px">HOW TO PLAY</button>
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
      <span class="kbd">Enter</span> serve, <span class="kbd">E</span> end turn. 64 cards - 18 relics - 15 floors - 15 customers - one last order.</p>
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
        stroke="${live ? 'rgba(255,207,92,.95)' : 'rgba(255,255,255,.22)'}" stroke-width="${live ? 4 : 2.5}" stroke-dasharray="${live ? '0' : '6 7'}"/>`;
    }
  }
  const avail = availableNodes();
  for (const layer of run.map) for (const n of layer) {
    const [x, y] = pos(n), [label, ic] = NODE_META[n.type];
    const cls = ['mapnode', n.type === 'boss' ? 'boss' : '', avail.includes(n.id) ? 'avail' : '',
      n.layer < run.layer || (n.layer === run.layer && run.node !== n.id) ? 'done' : '',
      run.node === n.id ? 'here' : ''].join(' ');
    nodes += `<div class="${cls}" style="left:${x}px;top:${y}px" ${avail.includes(n.id) ? `data-node="${n.id}"` : ''}
      title="${label}">${icon(ic, n.type === 'boss' ? 62 : 42)}<small>${n.type === 'boss' ? 'KING OF THE NIGHT MARKET' : label}</small></div>`;
  }
  const acts = [[2, 'ACT I - LANTERN LANE'], [7, 'ACT II - SMOKE ALLEY'], [12, 'ACT III - THE LAST STRETCH']]
    .map(([l, t]) => `<div class="actlabel" style="left:${60 + l * (W - 120) / 14}px;top:12px">${t}</div>`).join('');
  return `<div class="screen"><div style="padding-top:62px">
    <h2 class="screentitle">THE NIGHT MARKET</h2>
    <p class="screensub">Pick the next room. The lane ends at the final room: the King of the Night Market, three courses deep.</p>
    <div id="mapwrap">${acts}<svg width="${W}" height="${H}" style="position:absolute;inset:0">${paths}</svg>${nodes}</div>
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
    <div class="intent"><b>${intent[0]}</b><span class="sub">${intent[1]}</span><span class="patpill ${g.pat <= 4 ? 'low' : ''}">PATIENCE ${Math.max(0, g.pat)} - next: ${intent[1].toLowerCase()}</span></div>
    <div class="gcard">${guestArt({ ...meta, id: g.id }, g.id === 'king' ? 176 : 148, mood)}
      <h4>${esc(g.name)}</h4><div class="title">${esc(g.course || g.title)}</div>
      <div class="bowlbar"><i style="width:${pct}%"></i><span>APPETITE ${g.fed} / ${g.app}</span></div>
      <div class="patrow"><span class="pat ${g.pat <= 4 && !g.gone ? 'low' : ''}">&#8987; PATIENCE ${Math.max(0, g.pat)}</span>
      <span style="color:#ff9a8a" title="Reputation lost if they walk out">-${g.dmg} REP</span></div>
      <div class="tastes">${tastes}</div>
    </div></div>`;
}
function battleHTML() {
  const b = battle;
  const tgt = b.guests[target] && !b.guests[target].gone ? b.guests[target] : b.guests.find(g => !g.gone);
  const preview = b.wok.length && tgt ? dishPreview(b.wok, b.heat, tgt, run) : null;
  const slotLabels = ['1 - BASE', '2 - MAIN', '3 - FINISH'];
  const slots = [0, 1, 2].map(i => {
    const inst = b.wok[i];
    if (!inst) return `<div class="slot">${slotLabels[i]}<br><span style="opacity:.65">empty</span></div>`;
    const c = cardOf(inst);
    return `<div class="slot filled" data-wok="${i}" title="Click to take it back">${icon(c.icon, 40)}
      <div class="sname">${esc(c.name)}</div><div class="sfeed">FEED ${feedOf(inst, run)}</div></div>`;
  }).join('');
  const heatCols = ['#42a5f5', '#42a5f5', '#ffb300', '#fb8c00', '#ff6d00', '#ff3d00', '#d50000', '#4a148c', '#212121'];
  const heatbar = heatCols.map((col, i) => `<i class="${b.heat > i ? 'on' : ''}" style="background:${col}"></i>`).join('');
  const heatName = b.heat >= 7 ? 'BURNT ZONE - serve now or cool it!' : b.heat >= 5 ? 'WOK HEI x1.55'
    : b.heat >= 3 ? 'FIERCE x1.25' : 'GENTLE x1.0';
  const hand = b.hand.map((inst, i) => {
    const c = cardOf(inst), playable = c.cost <= b.energy && b.wok.length < 3;
    const rot = (i - (b.hand.length - 1) / 2) * 4.5, lift = Math.abs(i - (b.hand.length - 1) / 2) * 7;
    return cardHTML(inst, playable ? 'playable' : 'dim',
      `data-hand="${i}" style="transform:rotate(${rot}deg) translateY(${lift}px)"`);
  }).join('');
  const tut = tutorialHTML();
  const chainN = preview ? Math.round((preview.chainMul - 1) / 0.25) : 0;
  const remain = tgt ? Math.max(0, tgt.app - tgt.fed) : 0;
  const chainStrip = `<div id="chainstrip"><span>WOK HEI CHAIN</span>${[0,1,2].map(i =>
    `<span class="pep ${i < b.wok.length ? 'on' : ''}">${icon('chili', 22)}</span>`).join('')}
    <span class="chainval">x${preview ? preview.chainMul.toFixed(2) : '1.00'}</span>
    <span style="opacity:.85">HEAT x${preview ? preview.heatMul : '1.0'}</span></div>`;
  return `<div class="screen">
    <div id="vignette-bad"></div>
    ${tut}
    <div id="guests">${b.guests.map(guestHTML).join('')}</div>
    <div id="wokui">
      ${chainStrip}
      <div id="slots">${slots}</div>
      <div id="heatwrap"><div id="heatbar">${heatbar}</div>
        <div id="heatlabel">HEAT ${b.heat} - ${heatName}</div></div>
      ${preview ? `<div id="dishpreview">${esc(preview.name)}${preview.recipe ? ' - SECRET RECIPE!' : ''}
        <span id="versus"><span class="remain">APPETITE LEFT <b>${remain}</b></span><span class="vs">VS</span>
        <span class="serveval">SERVE <b>${preview.value}</b></span><span>${preview.value >= remain ? 'FULL!' : 'still hungry'}</span></span>
        <span style="opacity:.85">chain x${preview.chainMul.toFixed(2)} - heat x${preview.heatMul} - taste x${preview.tasteMul.toFixed(2)}${preview.recipeBonus ? ' + ' + preview.recipeBonus : ''}</span>
        ${preview.notes.length ? `<span class="warn">${esc(preview.notes.join(' - '))}</span>` : ''}</div>`
        : `<div id="dishpreview">Play cards into the wok in order: <b>BASE - MAIN - FINISH</b>. Click a guest to target them.</div>`}
      <br><button class="btn red" id="servebtn" data-act="serve" ${b.wok.length ? '' : 'disabled'}>
        SERVE THE DISH ${preview ? '(' + preview.value + ')' : ''}</button>
    </div>
    <div id="energy"><div><b>${b.energy}</b><small>FIRE / ${b.maxEnergy}</small></div></div>
    <div class="pile" id="drawpile" data-act="deck" title="Draw pile - click to view your deck"><div><b>${b.draw.length}</b><small>DECK</small></div></div>
    <div class="pile" id="discardpile" title="Discard - the wash basin"><div><b>${b.discard.length}</b><small>WASHED</small></div></div>
    <div id="hand">${hand}</div>
    <button class="btn teal" id="endturn" data-act="endturn">END TURN &#9654;</button>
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
      ${p.relic ? `<div class="reliccard panel" data-relic="${p.relic}">${icon(RELIC[p.relic].icon, 76)}
        <h4>${esc(RELIC[p.relic].name)}</h4><p>${esc(RELIC[p.relic].text)}</p><div class="price">RELIC - FREE</div></div>` : ''}
    </div>
    <button class="btn ghost" data-act="skipreward" style="margin-top:26px">SKIP - TAKE 25 GOLD</button>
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
        ${e.choices.map((c, i) => `<button class="btn ${i ? 'teal' : ''}" data-event="${i}" style="font-size:17px">${esc(c.label)}</button>`).join('')}
      </div>
    </div>
  </div></div>`;
}
function overHTML() {
  const won = run.won, s = run.stats;
  const stars = won ? (run.rep >= 16 ? 3 : run.rep >= 8 ? 2 : 1) : 0;
  return `<div class="screen"><div class="centercol">
    <div style="font-size:64px;color:#ffcf5c;text-shadow:0 0 30px rgba(255,184,77,.9)">${won ? '&#9733;'.repeat(stars) + '<span style="opacity:.3">' + '&#9733;'.repeat(3 - stars) + '</span>' : '&#9734;'}</div>
    <h2 class="screentitle" style="font-size:58px">${won ? 'LEGENDARY LAST ORDER' : 'THE LANTERNS GO OUT'}</h2>
    <p class="screensub" style="max-width:760px">${won
      ? 'The King of the Night Market sets down his chopsticks, closes his eyes, and smiles. Your stall becomes the story every night market tells.'
      : 'The lane goes quiet, the wok cools. But tomorrow night, the lanterns light again - and so do you.'}</p>
    <div class="statgrid">
      <div class="statbox panel"><b>${s.served}</b><small>DISHES SERVED</small></div>
      <div class="statbox panel"><b>${s.perfect}</b><small>PERFECT DISHES</small></div>
      <div class="statbox panel"><b>${run.recipesFound.length} / 12</b><small>RECIPES FOUND</small></div>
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
function showOverlay(html) { ui.insertAdjacentHTML('beforeend', html); bind(); }
function helpOverlay() {
  showOverlay(overlayHTML('HOW TO PLAY', `<div style="font-size:16px;line-height:1.6;max-width:820px;margin-top:14px">
    <p><b style="color:#ffcf5c">Goal.</b> Cross 15 rooms of the night market and feed the King of the Night Market
    through three courses. If your reputation hits zero, the night ends.</p>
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
    rest to heal or upgrade, gamble on night events, and collect 18 rule-bending relics. Four flavours of build:
    fierce-heat speed, slow-braise patience, spicy chains, sweet reputation.</p>
    <p style="margin-top:10px"><b style="color:#ffcf5c">Keys.</b> 1-7 play a card, Enter serve, E end turn,
    arrows switch guest, D deck, H help, M mute. Your run auto-saves.</p></div>`));
}
function deckOverlay(pickMode = null) {
  const sorted = [...run.deck].sort((a, b) => cardOf(a).name.localeCompare(cardOf(b).name));
  showOverlay(overlayHTML(pickMode === 'remove' ? 'CLEAR STOCK - PICK A CARD TO REMOVE'
    : pickMode === 'upgrade' ? 'ADD INGREDIENTS - PICK A CARD TO UPGRADE' : `YOUR DECK (${run.deck.length})`,
    `<div class="deckgrid">${sorted.map(inst => cardHTML(inst, pickMode ? 'pickable' : '',
      pickMode ? `data-pick="${esc(inst)}" data-pickmode="${pickMode}"` : '')).join('')}</div>
     ${run.relics.length ? `<p style="text-align:center;margin-top:14px;font-weight:800;color:#ffe9b0">Relics: ${run.relics.map(id => esc(RELIC[id].name)).join(' - ')}</p>` : ''}`));
}

// ---------- flow ----------
function startRun(seed) {
  run = newRun(seed); battle = null; pending = null; screen = 'map'; target = 0;
  save(); render();
}
function enterNode(id) {
  const layer = Number(id.split('-')[0]);
  const node = run.map[layer].find(n => n.id === id);
  run.layer = layer; run.node = id;
  const rng = rngOf(run);
  audio.ensure(); audio.play('click');
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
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
  for (const e of ev) {
    if (e.t === 'feed' || e.t === 'splash') {
      const [x, y] = guestXY(e.guest);
      floater(x, y, `+${e.value}`, e.t === 'splash' ? '#a9d6e5' : '#ffcf5c', e.value >= 40 ? 46 : 34);
    } else if (e.t === 'happy') {
      const [x, y] = guestXY(e.guest);
      floater(x - 20, y - 60, e.perfect ? 'PERFECT!' : 'FULL & HAPPY', '#8fe3a8', 30);
      floater(x, y - 20, `+${e.gold} GOLD`, '#ffd97a', 24);
      scene.burst(x + 60, y + 40, e.perfect ? 42 : 22, '#ffcf5c', 230, 0.9, 5, 160);
      audio.play(e.perfect ? 'star' : 'coin'); juice(e.perfect ? 'l' : 'm');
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
      scene.toss = 1; scene.steam(352, 360, 14);
      scene.burst(352, 392, 18, '#ffb84d', 190, 0.6, 4, 200);
      audio.play('serve'); setTimeout(() => audio.play('sizzle'), 90); juice('m');
    } else if (e.t === 'gold') audio.play('coin');
    else if (e.t === 'heckle') toast('A heckler throws junk into your wash basin!');
  }
  const done = ev.find(e => e.t === 'battleDone');
  if (run.rep <= 0) { run.over = true; run.won = false; finishRun(); return; }
  if (done) {
    run.tutorialDone = true;
    if (done.boss) { run.won = battle.guests[0].happy; run.over = true; finishRun(); return; }
    const rng = rngOf(run);
    pending = { choices: cardChoices(run, rng, 3, battle.type === 'elite'),
      relic: battle.type === 'elite' ? relicChoice(run, rng) : null, elite: battle.type === 'elite' };
    syncRng(run, rng);
    setTimeout(() => { screen = 'reward'; battle = null; save(); render(); audio.play('bell'); }, 1250);
  }
}
function finishRun() {
  screen = 'over'; battle = null;
  try { localStorage.removeItem('neon-wok-save'); } catch (e) {}
  setTimeout(() => { render(); audio.play(run.won ? 'win' : 'lose');
    if (run.won) for (let i = 0; i < 5; i++) setTimeout(() =>
      scene.burst(240 + i * 200, 220, 36, ['#ffcf5c', '#ff4d6d', '#2ec4b6'][i % 3], 260, 1.1, 5, 180), i * 180);
  }, 1100);
  render();
}
function afterRoom() { pending = null; screen = 'map'; save(); render(); }

// ---------- input ----------
function bind() {
  ui.querySelectorAll('[data-act]').forEach(el => el.onclick = () => act(el.dataset.act));
  ui.querySelectorAll('[data-node]').forEach(el => el.onclick = () => enterNode(el.dataset.node));
  ui.querySelectorAll('[data-hand]').forEach(el => el.onclick = () => playFromHand(Number(el.dataset.hand)));
  ui.querySelectorAll('[data-wok]').forEach(el => el.onclick = () => {
    if (unplayCard(run, battle, Number(el.dataset.wok))) { audio.play('click'); render(); } });
  ui.querySelectorAll('[data-guest]').forEach(el => el.onclick = () => {
    target = Number(el.dataset.guest); audio.ensure(); audio.play('click'); render(); });
  ui.querySelectorAll('[data-reward]').forEach(el => el.onclick = () => {
    run.deck.push(el.dataset.reward); audio.play('star');
    toast(`${CARD[el.dataset.reward].name} joins your deck`);
    if (pending.relic) { pending.choices = []; render(); } else afterRoom();
  });
  ui.querySelectorAll('[data-relic]').forEach(el => el.onclick = () => {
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
  if (mode === 'remove') run.deck.splice(i, 1);
  else if (!isUp(inst)) run.deck[i] = inst + '+';
  audio.play('star');
  const ov = $('#overlay'); if (ov) ov.remove();
  if (pending && pending.paidPick) { pending.paidPick = false; save(); render(); }
  else if (screen === 'rest') afterRoom();
  else render();
}
function applyEvent(i) {
  const fx = pending.event.choices[i].fx, rng = rngOf(run);
  const notes = [];
  if (fx.gold) { run.gold = Math.max(0, run.gold + fx.gold); notes.push(`${fx.gold > 0 ? '+' : ''}${fx.gold} gold`); }
  if (fx.rep) { run.rep = Math.min(run.maxRep, run.rep + fx.rep); notes.push(`${fx.rep > 0 ? '+' : ''}${fx.rep} rep`); }
  if (fx.card) for (let k = 0; k < fx.card; k++) { const id = cardChoices(run, rng, 1)[0];
    run.deck.push(id); notes.push(CARD[id].name); }
  if (fx.relic) { const id = relicChoice(run, rng);
    if (id) { run.relics.push(id); notes.push(RELIC[id].name); } else { run.gold += 40; notes.push('+40 gold'); } }
  syncRng(run, rng);
  audio.play(fx.rep < 0 ? 'bad' : 'star');
  if (run.rep <= 0) { run.over = true; run.won = false; finishRun(); return; }
  afterRoom(); toast(notes.join(' - '));
}
function playFromHand(i) {
  if (screen !== 'battle' || !battle) return;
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
  if (a === 'new') { audio.play('bell'); startRun((Date.now() % 2147483647) || 1); }
  else if (a === 'continue') { const s = loadSave(); if (s) { run = s.run; screen = 'map'; render(); } }
  else if (a === 'help') helpOverlay();
  else if (a === 'deck') { if (run) deckOverlay(); }
  else if (a === 'closeoverlay') { const ov = $('#overlay'); if (ov) ov.remove(); }
  else if (a === 'mute') { muted = !muted; audio.setMuted(muted); render(); }
  else if (a === 'shake') { reduceShake = !reduceShake; toast(reduceShake ? 'Screen shake off' : 'Screen shake on'); }
  else if (a === 'restart') { if (confirm('Abandon this night and start over?')) startRun((Date.now() % 2147483647) || 1); }
  else if (a === 'serve') {
    if (!battle || !battle.wok.length) return;
    if (battle.guests[target] && battle.guests[target].gone)
      target = battle.guests.findIndex(g => !g.gone);
    const ev = serveDish(run, battle, target);
    handleEvents(ev);
    if (screen === 'battle' && battle && !battle.done) render();
    else if (screen === 'battle') render();
  }
  else if (a === 'endturn') {
    if (!battle || battle.done) return;
    audio.play('turn');
    const ev = endTurn(run, battle);
    handleEvents(ev);
    if (screen === 'battle') render();
  }
  else if (a === 'skipreward') { run.gold += 25; audio.play('coin'); afterRoom(); }
  else if (a === 'leaveshop') afterRoom();
  else if (a === 'removecard') { if (run.gold >= pending.stock.removePrice) {
    run.gold -= pending.stock.removePrice; pending.paidPick = true; deckOverlay('remove'); } }
  else if (a === 'upgradecard') { if (run.gold >= pending.stock.upgradePrice) {
    run.gold -= pending.stock.upgradePrice; pending.paidPick = true; deckOverlay('upgrade'); } }
  else if (a === 'restheal') { run.rep = Math.min(run.maxRep, run.rep + 8); audio.play('star'); afterRoom(); toast('+8 reputation'); }
  else if (a === 'restupgrade') deckOverlay('upgrade');
  else if (a === 'restremove') deckOverlay('remove');
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { const ov = $('#overlay'); if (ov) ov.remove(); return; }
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
    king.app = 195; king.fed = 54; king.pat = 11; king.intent = 'picky';
    battle.hand = ['scallion', 'rice', 'egg', 'noodle', 'mango'];
    battle.wok = ['chilioil', 'crayfish', 'peanut'];
    battle.draw = run.deck.slice(0, 9); battle.discard = run.deck.slice(0, 7);
    battle.energy = 2; battle.heat = 5; target = 0; screen = 'battle';
    render();
    const pv = dishPreview(battle.wok, battle.heat, king, run);
    banner('MALA CRAYFISH', `WOK HEI x${pv.heatMul} - CHAIN x${pv.chainMul.toFixed(2)} - SECRET RECIPE!`);
    scene.steam(352, 350, 16); scene.burst(352, 392, 26, '#ffb84d', 210, 0.8, 4, 200);
  } else if (kind === 'map') {
    run.layer = 7; run.node = run.map[7][0].id; screen = 'map'; render();
  } else if (kind === 'reward') {
    run.layer = 9; run.node = run.map[9][0].id;
    pending = { choices: ['lobster', 'flambe', 'lastorder'], relic: 'goldladle', elite: true };
    screen = 'reward'; render();
  } else if (kind === 'over') {
    run.layer = 14; run.won = true; run.over = true; screen = 'over'; render();
    for (let i = 0; i < 4; i++) scene.burst(260 + i * 250, 200, 30, ['#ffcf5c', '#ff4d6d', '#2ec4b6'][i % 3], 240, 1.2, 5, 160);
  } else { screen = 'title'; render(); }
  syncRng(run, rng);
}
if (SHOT) stageShot(SHOT); else render();
