// Procedural SVG art: ingredient icons, guest portraits, node/relic glyphs. No external assets.
const P = {
  rice:'<path d="M14 44h52l-7 20H21z" fill="#fff8ea"/><ellipse cx="40" cy="42" rx="27" ry="9" fill="#fff"/><circle cx="30" cy="38" r="6" fill="#fff"/><circle cx="44" cy="35" r="7" fill="#fff"/><circle cx="54" cy="39" r="5" fill="#fff"/>',
  greens:'<path d="M40 66C22 54 16 34 24 14c14 4 20 16 18 30C44 28 52 18 62 14c4 22-6 42-22 52z" fill="#58b368"/><path d="M40 66V24" stroke="#2f7d46" stroke-width="4"/>',
  egg:'<ellipse cx="40" cy="42" rx="27" ry="21" fill="#fff8ea"/><circle cx="40" cy="42" r="12" fill="#f7a81c"/><circle cx="36" cy="38" r="4" fill="#ffd97a"/>',
  garlic:'<path d="M40 12c4 14 20 20 20 36a20 18 0 1 1-40 0c0-16 16-22 20-36z" fill="#f3e9d2"/><path d="M40 26v38M29 34c-3 10-3 20 2 30M51 34c3 10 3 20-2 30" stroke="#cbb28a" fill="none"/>',
  chili:'<path d="M22 26c26-4 44 12 42 34C48 66 24 58 18 40c-2-7 0-12 4-14z" fill="#d93a2b"/><path d="M22 26c-2-8 4-14 12-15-2 6-4 10-4 15z" fill="#2f7d46"/><path d="M28 36c10 2 20 10 24 20" stroke="#ff9a8a" stroke-width="5" fill="none" stroke-linecap="round"/>',
  ginger:'<path d="M24 52c-10-4-8-20 4-22 2-12 20-14 26-4 12-2 20 10 12 18 4 12-10 20-20 14-8 8-24 4-22-6z" fill="#e9c46a"/><circle cx="36" cy="40" r="3" fill="#c99b3f"/><circle cx="52" cy="50" r="3" fill="#c99b3f"/>',
  noodle:'<path d="M12 48h56l-7 18H19z" fill="#8a1f2d"/><path d="M20 46c6-14 14 2 20-10 5-10 14 0 20-8" stroke="#f0d9a8" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M50 12l16 30M62 10l10 32" stroke="#8a6d4b" stroke-width="4" stroke-linecap="round"/>',
  tofu:'<rect x="18" y="26" width="44" height="38" rx="6" fill="#fff8ea"/><rect x="18" y="26" width="44" height="12" rx="6" fill="#f3e2c2"/><circle cx="32" cy="48" r="3" fill="#d9c49a"/><circle cx="48" cy="54" r="3" fill="#d9c49a"/>',
  mushroom:'<path d="M12 42a28 24 0 0 1 56 0z" fill="#a9714b"/><circle cx="30" cy="30" r="5" fill="#e8dcc0"/><circle cx="50" cy="26" r="4" fill="#e8dcc0"/><path d="M32 42h16l4 24H28z" fill="#f3e5c3"/>',
  meat:'<ellipse cx="40" cy="44" rx="29" ry="21" fill="#b03050"/><ellipse cx="40" cy="44" rx="19" ry="12" fill="#d96a7e"/><path d="M24 38c10 6 22 6 32 0M26 52c9-5 19-5 28 0" stroke="#f3c6cd" stroke-width="4" fill="none"/>',
  nut:'<path d="M40 12c16 10 18 34 6 48-4 5-16 5-20-2C16 44 22 20 40 12z" fill="#d9a05b"/><path d="M34 24c6 10 6 24 0 34" stroke="#a9714b" stroke-width="4" fill="none"/>',
  bottle:'<path d="M34 12h12v12l8 10v34H26V34l8-10z" fill="#6b4f8a"/><rect x="26" y="44" width="28" height="16" fill="#f3e5c3"/><rect x="33" y="6" width="14" height="8" rx="2" fill="#d93a2b"/>',
  crystal:'<path d="M40 10l20 24-20 34L20 34z" fill="#ffd9e8"/><path d="M20 34h40M40 10L30 34l10 34 10-34z" stroke="#ef8fb5" stroke-width="3" fill="none"/>',
  potato:'<ellipse cx="40" cy="44" rx="27" ry="20" fill="#e6cf9f"/><circle cx="30" cy="38" r="3" fill="#b89b62"/><circle cx="50" cy="48" r="3" fill="#b89b62"/><circle cx="44" cy="34" r="2.4" fill="#b89b62"/>',
  corn:'<path d="M34 12h14l4 44H30z" fill="#f4b942"/><path d="M30 56c-14 2-20-12-14-24 8 8 12 16 14 24zM52 56c14 2 20-12 14-24-8 8-12 16-14 24z" fill="#58b368"/><path d="M36 18v34M46 18v34M32 30h18M32 42h18" stroke="#d98a1c" stroke-width="3"/>',
  shrimp:'<path d="M58 18c14 16 8 40-12 48C28 73 12 60 14 44c2-14 18-20 28-12" stroke="#ff8c69" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M58 18l10-8M58 18l13 2" stroke="#e4572e" stroke-width="4" stroke-linecap="round"/><circle cx="56" cy="24" r="3.4" fill="#33241a"/>',
  squid:'<path d="M40 8c16 12 20 30 12 44H28C20 38 24 20 40 8z" fill="#e9d8c9"/><path d="M30 52c-4 8-10 10-14 8M40 54v12M50 52c4 8 10 10 14 8" stroke="#d9a05b" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="33" cy="38" r="3" fill="#33241a"/><circle cx="47" cy="38" r="3" fill="#33241a"/>',
  clam:'<path d="M14 58a28 28 0 0 1 52 0z" fill="#c9b8a3"/><path d="M40 30v28M24 38l8 20M56 38l-8 20" stroke="#8a7a62" stroke-width="4"/><circle cx="40" cy="52" r="7" fill="#fff8ea"/>',
  eggplant:'<path d="M52 22c14 16 10 38-6 48C32 78 16 68 18 52c2-18 20-30 34-30z" fill="#7d5ba6"/><path d="M52 22c-2-8 4-14 12-14-1 7-4 12-8 16z" fill="#2f7d46"/><ellipse cx="34" cy="48" rx="6" ry="13" fill="#a98cc9" transform="rotate(24 34 48)"/>',
  lotus:'<ellipse cx="40" cy="44" rx="28" ry="20" fill="#e8c8b0"/><circle cx="28" cy="40" r="5" fill="#fff8ea"/><circle cx="44" cy="36" r="5" fill="#fff8ea"/><circle cx="52" cy="50" r="5" fill="#fff8ea"/><circle cx="34" cy="54" r="4" fill="#fff8ea"/>',
  fruit:'<circle cx="40" cy="46" r="24" fill="#ffb84d"/><path d="M40 24c0-8 6-13 14-13 0 9-6 14-14 13z" fill="#58b368"/><ellipse cx="31" cy="38" rx="6" ry="10" fill="#ffd97a"/>',
  pepper:'<circle cx="30" cy="34" r="13" fill="#b83a48"/><circle cx="52" cy="30" r="11" fill="#d93a2b"/><circle cx="42" cy="54" r="14" fill="#8a1f2d"/><circle cx="26" cy="30" r="3" fill="#ff9a8a"/>',
  bowl:'<path d="M12 40h56l-8 24H20z" fill="#2e7f9e"/><ellipse cx="40" cy="39" rx="28" ry="8" fill="#f3e5c3"/><path d="M28 30c0-6 6-6 6-12M44 30c0-6 6-6 6-12" stroke="#cfd8dc" stroke-width="4" fill="none" stroke-linecap="round"/>',
  flame:'<path d="M40 6c6 16 22 24 22 42a22 20 0 1 1-44 0c0-12 8-18 12-28 3 6 6 8 10 10-2-10-2-18 0-24z" fill="#f49b33"/><path d="M40 34c5 8 12 12 12 22a12 11 0 1 1-24 0c0-9 7-13 12-22z" fill="#ffd54f"/>',
  wok:'<path d="M10 34h60c-3 20-16 30-30 30S13 54 10 34z" fill="#37474f"/><ellipse cx="40" cy="34" rx="30" ry="7" fill="#e8a34d"/><path d="M10 34L2 28M70 34l8-6" stroke="#263238" stroke-width="5" stroke-linecap="round"/><path d="M30 22c0-6 6-6 6-12M46 22c0-6 6-6 6-12" stroke="#cfd8dc" stroke-width="4" fill="none" stroke-linecap="round"/>',
  steam:'<path d="M18 52h44l-5 16H23z" fill="#a9714b"/><path d="M18 52h44M20 60h40" stroke="#7a5230" stroke-width="4"/><path d="M28 42c0-8 8-8 8-18M46 42c0-8 8-8 8-18" stroke="#e8f2f2" stroke-width="6" fill="none" stroke-linecap="round"/>',
  pot:'<path d="M16 34h48v30H16z" fill="#607d8b"/><rect x="12" y="26" width="56" height="10" rx="4" fill="#37474f"/><circle cx="40" cy="20" r="6" fill="#263238"/><path d="M28 48h24" stroke="#cfd8dc" stroke-width="5" stroke-linecap="round"/>',
  jar:'<path d="M26 22h28l4 12v34H22V34z" fill="#9bc53d"/><rect x="24" y="12" width="32" height="12" rx="4" fill="#8a6d4b"/><circle cx="34" cy="48" r="6" fill="#cfe8a8"/><circle cx="48" cy="58" r="5" fill="#cfe8a8"/>',
  ice:'<path d="M40 10l24 14v30L40 68 16 54V24z" fill="#a9d6e5"/><path d="M16 24l24 14 24-14M40 38v30" stroke="#e8f6fb" stroke-width="4" fill="none"/>',
  knife:'<path d="M14 58L52 14c10 4 14 14 10 24L30 62z" fill="#cfd8dc"/><path d="M14 58l-4 10 10-4 12-8-8-8z" fill="#5d3d22"/>',
  clock:'<circle cx="40" cy="40" r="30" fill="#f6efe0"/><circle cx="40" cy="40" r="30" fill="none" stroke="#8a6d4b" stroke-width="5"/><path d="M40 40V22M40 40l13 8" stroke="#33241a" stroke-width="5" stroke-linecap="round"/>',
  bun:'<path d="M14 56a26 22 0 0 1 52 0z" fill="#fff8ea"/><path d="M32 38c4-6 12-6 16 0M26 48c8-6 20-6 28 0" stroke="#e7cf9f" stroke-width="4" fill="none"/>',
  candy:'<circle cx="40" cy="40" r="19" fill="#ffd9e8"/><path d="M40 24a16 16 0 0 1 0 32 12 12 0 0 1 0-24 8 8 0 0 1 0 16" stroke="#ef8fb5" stroke-width="5" fill="none"/><path d="M22 32L8 22v20zM58 32l14-10v20z" fill="#f7a8c4"/>',
  star:'<path d="M40 8l9 21 23 2-17 15 5 23-20-12-20 12 5-23L8 31l23-2z" fill="#ffcf5c"/>',
  table:'<rect x="10" y="30" width="60" height="8" rx="3" fill="#5aa9a3"/><path d="M18 38l-6 30M62 38l6 30M24 38l8 30M56 38l-8 30" stroke="#8a6d4b" stroke-width="5"/>',
  qr:'<rect x="14" y="14" width="52" height="52" rx="6" fill="#fff8ea"/><path d="M22 22h14v14H22zM44 22h14v14H44zM22 44h14v14H22z" fill="#263238"/><path d="M44 44h6v6h-6zM56 50h6v12h-12v-6h6z" fill="#263238"/>',
  lantern:'<ellipse cx="40" cy="40" rx="24" ry="28" fill="#d93a2b"/><path d="M28 16c-6 16-6 32 0 48M52 16c6 16 6 32 0 48M40 12v56" stroke="#8a1f2d" stroke-width="3.4" fill="none"/><rect x="31" y="6" width="18" height="7" fill="#f7c948"/><rect x="31" y="67" width="18" height="7" fill="#f7c948"/>',
  shield:'<path d="M40 8l26 9v22c0 18-12 28-26 34C26 67 14 57 14 39V17z" fill="#4a6fa5"/><path d="M28 40l9 9 16-18" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/>',
  bag:'<path d="M20 28h40l4 42H16z" fill="#f4b942"/><path d="M30 28a10 12 0 0 1 20 0" stroke="#8a6d4b" stroke-width="5" fill="none"/><circle cx="40" cy="50" r="9" fill="#d93a2b"/>',
  cat:'<circle cx="40" cy="46" r="24" fill="#fff8ea"/><path d="M20 32L14 12l20 10M60 32l6-20-20 10" fill="#fff8ea"/><circle cx="31" cy="44" r="3.4" fill="#33241a"/><circle cx="49" cy="44" r="3.4" fill="#33241a"/><path d="M36 54c3 3 5 3 8 0" stroke="#33241a" stroke-width="3" fill="none"/><ellipse cx="56" cy="30" rx="9" ry="12" fill="#f4b942"/>',
  stool:'<ellipse cx="40" cy="26" rx="27" ry="10" fill="#7fbf5a"/><path d="M24 32l-5 34M56 32l5 34M40 36v30" stroke="#5d3d22" stroke-width="6" stroke-linecap="round"/>',
  ladle:'<ellipse cx="30" cy="52" rx="19" ry="14" fill="#f7c948"/><path d="M42 42L66 12" stroke="#c99327" stroke-width="7" stroke-linecap="round"/>',
  rain:'<ellipse cx="40" cy="30" rx="26" ry="17" fill="#90a4ae"/><path d="M24 54l-4 12M42 54l-4 12M60 54l-4 12" stroke="#7fb3d5" stroke-width="5" stroke-linecap="round"/>',
  camera:'<rect x="10" y="26" width="60" height="40" rx="8" fill="#37474f"/><circle cx="40" cy="46" r="13" fill="#a9d6e5"/><circle cx="40" cy="46" r="7" fill="#263238"/><rect x="28" y="16" width="24" height="12" rx="4" fill="#263238"/>',
  glasses:'<circle cx="26" cy="42" r="14" fill="none" stroke="#33241a" stroke-width="5"/><circle cx="56" cy="42" r="14" fill="none" stroke="#33241a" stroke-width="5"/><path d="M40 42h2M12 38L4 30M70 38l6-8" stroke="#33241a" stroke-width="5"/>',
  shop:'<path d="M14 34l6-20h40l6 20z" fill="#d93a2b"/><path d="M14 34a8 8 0 0 0 16 0 8 8 0 0 0 16 0 8 8 0 0 0 16 0" fill="#f3e5c3"/><rect x="20" y="44" width="40" height="26" fill="#5d3d22"/><rect x="34" y="52" width="13" height="18" fill="#ffcf5c"/>',
  rest:'<path d="M58 12a30 30 0 1 0 12 44A36 36 0 0 1 58 12z" fill="#ffcf5c"/><path d="M22 18l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fff"/>',
  event:'<path d="M40 8l7 18 19 1-15 12 5 19-16-10-16 10 5-19L14 27l19-1z" fill="#b8a9c9"/><circle cx="40" cy="38" r="7" fill="#fff8ea"/>',
  elite:'<path d="M16 58l-4-34 18 14L40 14l10 24 18-14-4 34z" fill="#f7c948"/><rect x="16" y="58" width="48" height="9" rx="3" fill="#c99327"/>',
  boss:'<path d="M12 62L6 20l22 18L40 10l12 28 22-18-6 42z" fill="#ffcf5c"/><circle cx="40" cy="46" r="8" fill="#d93a2b"/><rect x="12" y="62" width="56" height="8" rx="3" fill="#c99327"/>',
  durian:'<path d="M40 14l5 8 9-5-2 10 11-1-6 8 10 5-10 4 7 9-11-2 3 11-9-6-3 11-6-9-8 8 1-11-11 3 6-9-11-3 9-6-8-8 11 1-3-10 10 5z" fill="#8a9a3b"/><ellipse cx="40" cy="44" rx="17" ry="20" fill="#a8b84b"/><path d="M40 26v36M30 32c-4 8-4 16 0 24M50 32c4 8 4 16 0 24" stroke="#6d7d2e" stroke-width="3" fill="none"/><path d="M40 14c0-6 4-9 9-10" stroke="#5d3d22" stroke-width="5" fill="none" stroke-linecap="round"/>',
  chalkboard:'<rect x="12" y="12" width="56" height="42" rx="5" fill="#2e4a42"/><rect x="12" y="12" width="56" height="42" rx="5" fill="none" stroke="#8a6d4b" stroke-width="5"/><path d="M20 26h28M20 36h36M20 46h22" stroke="#e8f2e8" stroke-width="4" stroke-linecap="round"/><path d="M24 54l-6 16M56 54l6 16" stroke="#8a6d4b" stroke-width="5" stroke-linecap="round"/>',
  battle:'<path d="M10 34h60c-3 20-16 30-30 30S13 54 10 34z" fill="#f6efe0"/><ellipse cx="40" cy="34" rx="30" ry="7" fill="#e8a34d"/><path d="M30 22c0-6 6-6 6-12M46 22c0-6 6-6 6-12" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>',
};
export function icon(name, size = 64) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 80 80" aria-hidden="true"><defs><radialGradient id="iv-${name}" cx="34%" cy="24%" r="82%"><stop offset="0%" stop-color="#fff" stop-opacity=".38"/><stop offset="46%" stop-color="#fff" stop-opacity="0"/><stop offset="100%" stop-color="#2a1408" stop-opacity=".30"/></radialGradient></defs><ellipse cx="40" cy="72" rx="25" ry="5.5" fill="rgba(51,36,26,.28)"/>
<ellipse cx="40" cy="68" rx="31" ry="7.5" fill="rgba(255,248,234,.55)"/>
<ellipse cx="40" cy="67" rx="31" ry="7.5" fill="none" stroke="rgba(138,109,75,.45)" stroke-width="1.6"/>
<circle cx="18" cy="62" r="2.2" fill="#58b368"/><circle cx="63" cy="60" r="2.2" fill="#d93a2b"/>
<circle cx="58" cy="66" r="1.8" fill="#f7c948"/><circle cx="23" cy="67" r="1.8" fill="#f7c948"/><g style="filter:drop-shadow(0 3px 3px rgba(51,36,26,.35))">${P[name] || P.star}</g><rect x="4" y="4" width="72" height="70" rx="18" fill="url(#iv-${name})" pointer-events="none"/><ellipse cx="28" cy="20" rx="16" ry="8" fill="rgba(255,255,255,.24)" transform="rotate(-24 28 20)"/></svg>`;
}
export function guestArt(g, size = 108, mood = 'calm') {
  const face = mood === 'happy'
    ? '<path d="M42 50q5-6 10 0M68 50q5-6 10 0" stroke="#26222e" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M46 68c8 9 20 9 28 0c-3 10-25 10-28 0z" fill="#7e2a1e"/><ellipse cx="36" cy="64" rx="8" ry="5" fill="rgba(255,120,110,.55)"/><ellipse cx="84" cy="64" rx="8" ry="5" fill="rgba(255,120,110,.55)"/>'
    : mood === 'angry'
    ? '<path d="M40 44l13 6M80 44l-13 6" stroke="#26222e" stroke-width="4" stroke-linecap="round"/><circle cx="47" cy="56" r="3.8" fill="#26222e"/><circle cx="73" cy="56" r="3.8" fill="#26222e"/><circle cx="48.4" cy="54.6" r="1.2" fill="#fff"/><circle cx="74.4" cy="54.6" r="1.2" fill="#fff"/><path d="M50 76c6-5 14-5 20 0" stroke="#26222e" stroke-width="3.6" fill="none" stroke-linecap="round"/>'
    : mood === 'hungry'
    ? '<circle cx="47" cy="54" r="4.6" fill="#26222e"/><circle cx="73" cy="54" r="4.6" fill="#26222e"/><circle cx="48.6" cy="52.4" r="1.5" fill="#fff"/><circle cx="74.6" cy="52.4" r="1.5" fill="#fff"/><ellipse cx="60" cy="72" rx="7" ry="9" fill="#7e2a1e"/>'
    : '<circle cx="47" cy="55" r="3.8" fill="#26222e"/><circle cx="73" cy="55" r="3.8" fill="#26222e"/><circle cx="48.4" cy="53.6" r="1.2" fill="#fff"/><circle cx="74.4" cy="53.6" r="1.2" fill="#fff"/><path d="M48 72c7 6 17 6 24 0" stroke="#26222e" stroke-width="3.6" fill="none" stroke-linecap="round"/>';
  const acc = {
    tie: '<path d="M60 96l-6 26 6 10 6-10z" fill="#d93a2b"/>',
    glasses: '<g stroke="#22222e" stroke-width="3.4" fill="none"><circle cx="46" cy="52" r="11"/><circle cx="74" cy="52" r="11"/><path d="M57 52h6"/></g>',
    camera: '<rect x="86" y="86" width="30" height="22" rx="5" fill="#37474f"/><circle cx="101" cy="97" r="7" fill="#a9d6e5"/>',
    bun: '<circle cx="60" cy="14" r="13" fill="' + g.hair + '"/>',
    cap: '<path d="M28 40a32 26 0 0 1 64 0z" fill="#d93a2b"/><rect x="82" y="36" width="28" height="8" rx="4" fill="#a8231a"/>',
    headphones: '<path d="M26 58a34 34 0 0 1 68 0" stroke="#22222e" stroke-width="7" fill="none"/><rect x="18" y="54" width="15" height="26" rx="6" fill="#2ec4b6"/><rect x="87" y="54" width="15" height="26" rx="6" fill="#2ec4b6"/>',
    crown: '<path d="M30 30L24 4l18 14L60 2l18 16L96 4l-6 26z" fill="#ffcf5c"/><circle cx="60" cy="22" r="6" fill="#d93a2b"/>',
    none: '',
  }[g.acc] || '';
  const drunk = g.id === 'drunk' ? '<ellipse cx="38" cy="66" rx="9" ry="6" fill="rgba(255,110,90,.65)"/><ellipse cx="82" cy="66" rx="9" ry="6" fill="rgba(255,110,90,.65)"/>' : '';
  const royal = (g.id === 'king' || g.id === 'queen')
    ? '<path d="M92 104l14-34" stroke="#c99327" stroke-width="5" stroke-linecap="round"/><circle cx="108" cy="64" r="8" fill="#ffcf5c"/><circle cx="108" cy="64" r="3.4" fill="#d93a2b"/><path d="M30 98c10 8 50 8 60 0l-4 12c-16 6-36 6-52 0z" fill="rgba(255,207,92,.85)"/>'
    : '';
  const uid = (g.id || 'guest') + '-' + mood;
  return `<svg width="${size}" height="${size * 1.08}" viewBox="0 0 120 130" aria-hidden="true">
    <defs>
      <radialGradient id="skin-${uid}" cx="38%" cy="28%" r="85%"><stop offset="0%" stop-color="#fff" stop-opacity=".34"/><stop offset="45%" stop-color="#fff" stop-opacity="0"/><stop offset="100%" stop-color="#7a3c14" stop-opacity=".30"/></radialGradient>
      <linearGradient id="shirt-${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff" stop-opacity=".30"/><stop offset="42%" stop-color="#fff" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".34"/></linearGradient>
      <linearGradient id="hair-${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff" stop-opacity=".26"/><stop offset="45%" stop-color="#fff" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".36"/></linearGradient>
    </defs>
    <ellipse cx="60" cy="126" rx="42" ry="6" fill="rgba(0,0,0,.35)"/>
    <path d="M18 130c2-30 18-42 42-42s40 12 42 42z" fill="${g.shirt}"/><path d="M18 130c2-30 18-42 42-42s40 12 42 42z" fill="url(#shirt-${uid})" stroke="rgba(10,10,24,.45)" stroke-width="2.4"/>
    <path d="M18 130c2-30 18-42 42-42v42z" fill="rgba(255,255,255,.10)"/>
    <path d="M48 92h24l-12 16z" fill="rgba(255,255,255,.35)"/>
    <path d="M22 104c-7 8-9 17-7 26M98 104c7 8 9 17 7 26" stroke="${g.shirt}" stroke-width="13" fill="none" stroke-linecap="round"/>
    <circle cx="16" cy="130" r="7" fill="${g.skin}"/><circle cx="104" cy="130" r="7" fill="${g.skin}"/>
    <path d="M42 90c10 9 26 9 36 0" stroke="rgba(255,207,92,.8)" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <circle cx="60" cy="103" r="5" fill="#ffcf5c"/><circle cx="60" cy="103" r="2.2" fill="#d93a2b"/>
    <circle cx="26" cy="66" r="3" fill="#ffcf5c"/><circle cx="94" cy="66" r="3" fill="#ffcf5c"/>
    <path d="M60 108v22M44 116h10M66 116h10" stroke="rgba(0,0,0,.28)" stroke-width="3" stroke-linecap="round"/>
    <circle cx="60" cy="114" r="2.6" fill="rgba(255,255,255,.75)"/><circle cx="60" cy="124" r="2.6" fill="rgba(255,255,255,.75)"/>
    <rect x="50" y="80" width="20" height="16" rx="6" fill="${g.skin}"/>
    <circle cx="27" cy="56" r="7" fill="${g.skin}"/><circle cx="93" cy="56" r="7" fill="${g.skin}"/>
    <circle cx="27" cy="56" r="3" fill="rgba(0,0,0,.14)"/><circle cx="93" cy="56" r="3" fill="rgba(0,0,0,.14)"/>
    <circle cx="60" cy="54" r="34" fill="${g.skin}"/><circle cx="60" cy="54" r="34" fill="url(#skin-${uid})" stroke="rgba(90,50,30,.35)" stroke-width="2"/>
    <ellipse cx="46" cy="40" rx="15" ry="10" fill="rgba(255,255,255,.20)"/>
    <path d="M26 52a34 32 0 0 1 68 0c-8-16-20-22-34-22S34 36 26 52z" fill="${g.hair}"/><path d="M26 52a34 32 0 0 1 68 0c-8-16-20-22-34-22S34 36 26 52z" fill="url(#hair-${uid})"/>
    <path d="M34 38c8-8 18-11 28-10M40 32c7-5 15-7 24-6" stroke="rgba(255,255,255,.30)" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M30 44c6-9 15-14 26-15M90 44c-6-9-15-14-26-15M38 34c7-6 15-8 24-7" stroke="rgba(0,0,0,.28)" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <ellipse cx="38" cy="66" rx="7" ry="4.4" fill="rgba(255,140,120,.35)"/><ellipse cx="82" cy="66" rx="7" ry="4.4" fill="rgba(255,140,120,.35)"/>
    <path d="M38 46q9-5 17-1M65 45q8-4 17 1" stroke="rgba(38,34,46,.75)" stroke-width="3.2" fill="none" stroke-linecap="round"/>
    <path d="M60 58q3 6-1 9" stroke="rgba(120,70,40,.65)" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M34 104c4 8 4 17 1 26M86 104c-4 8-4 17-1 26" stroke="rgba(0,0,0,.20)" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M88 34a34 34 0 0 1 5 34" stroke="rgba(255,184,77,.85)" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <path d="M31 36a34 34 0 0 0-4 30" stroke="rgba(140,200,255,.55)" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <ellipse cx="60" cy="88" rx="17" ry="6" fill="rgba(120,60,30,.22)"/>
    ${face}
    ${drunk}${royal}${acc}</svg>`;
}
