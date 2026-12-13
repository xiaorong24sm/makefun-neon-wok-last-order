# Neon Wok: Last Order - order is the weapon (82 cards, 24 relics, 15 floors, 18 customers, 4 modes)

[![make.fun bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/xiaorong24sm/makefun-neon-wok-last-order/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/xiaorong24sm/makefun-neon-wok-last-order/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

**The enemies are hungry. Your weapon is order.**

A roguelike deckbuilder set at a midnight night-market stall. You do not fight
monsters - you feed guests. Every card you play ticks every guest's patience
down, so the clock is your own hand.

Entered in the make.fun bounty
[Make the best roguelike deckbuilder game](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600).

## How to play

- **Cook in order.** Play up to 3 cards into the wok: **BASE** first (garlic,
  chili oil), **MAIN** next (crayfish, noodles), **FINISH** last (scallion,
  peanut). Each correct link in the flavour chain multiplies the dish; a full
  base-main-finish chain is x1.75 before heat.
- **Mind the fire.** Every card raises the heat. Fierce heat (3-4) feeds x1.25,
  WOK HEI (5-6) feeds x1.55, and burnt (7+) collapses to x0.55. Serving vents
  heat; so does ending the turn. Click a wok card to take it back.
- **Beat the patience.** Guests have appetites, loved and hated tastes, and
  intent bubbles (RUSH, HUNGRY, PICKY, HECKLING...) that fire at turn end.
  There is no blocking: fill the bowl before patience runs out, or they walk
  out and your reputation bleeds. Reputation is your life.
- **Find the recipes.** Sixteen hidden combinations (Mala Crayfish, Dan Dan
  Fireworks, Truffle Gold Rice, Laksa Prawn Fire...) trigger named dishes with bonus feed.
- **Cross the lane.** 15 rooms across three acts - stall battles, elite guests,
  supply shops, rest stools, night events - ending in the final room: the King
  of the Night Market, three courses deep, each with new tastes.
- **Four modes.** Classic Night, Daily Stall (same date seed for every chef),
  Endless Night (beat the King, then a hungrier night begins), and Boss Rush
  (Inspector, Rival, Queen of the Lantern Lane and King back to back).

Keys: `1`-`7` play a card, `Enter` serve, `E` end turn, arrows switch guest,
`D` deck, `H` help, `M` mute. Runs auto-save; one night takes about 20 minutes.

Every dotted word in the HUD (FEED, FIRE, WOK HEI, PATIENCE, intents...)
explains itself on hover or tap, and `H` opens the full glossary.

## Content

- 82 cards (44 ingredients, 21 techniques, 17 signature dishes;
  43 common / 28 rare / 11 legendary), five tastes, four build flavours
- 14 regular guests, 3 elites (a Michelin inspector with hidden dislikes, a
  rival who heckles junk into your discard, the Queen of the Lantern Lane),
  and a three-course final boss - 18 customers in all
- 24 relics that bend rules, 12 night events, 16 recipes, card upgrades and removal
- Animated serve: flying plate, wok-toss ingredient arcs, confetti, chain-pitch
  chimes, plate clink and a plucked pentatonic market loop, all procedural
- Tiered juice: card plays are quiet and shake-free, serves land small, recipes
  and full guests hit-stop and confetti, walkouts and boss phases go huge;
  the HUD never shakes. Comfort settings (shake / flash / motion / volume)
  persist and honour prefers-reduced-motion
- Balance checked headlessly: greedy / noisy / archetype bots play full runs
  in `tools/sim.mjs` (greedy win rate about 60% over 600 seeded runs)

## Tech

Static files under `game/`, no build step, no network requests: procedural
Canvas night-market scene (neon signs, lanterns, wet-street reflections, a
chef working behind her stall counter, flame and steam particles), DOM cards
with procedural SVG food illustrations - one unique plate-framed picture per
card, 82 in all - and a WebAudio synth for sizzle, bells, the till and a plucked
pentatonic market loop. Pure game logic lives in `game/src/engine.js` so the
simulation and unit tests run it headlessly in Node.

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `dossier.json` via the vendored make.fun library.

## License

MIT - see `LICENSE`.
