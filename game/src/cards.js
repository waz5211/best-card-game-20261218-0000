'use strict';
/* Emberfall Duel — card catalogue, suits and deck building.
   Four courts: Ember burns Thorn, Thorn drinks Tide, Tide douses Ember,
   and Moon is wild (+1 against every court). */

const SUITS = {
  ember: { name: 'EMBER', glyph: '▲', beats: 'thorn', color: '#ff7a3c' },
  thorn: { name: 'THORN', glyph: '✿', beats: 'tide', color: '#7ee08a' },
  tide: { name: 'TIDE', glyph: '≈', beats: 'ember', color: '#4fc3ff' },
  moon: { name: 'MOON', glyph: '☾', beats: null, color: '#c9a7ff' },
};

/* ability kinds:
   surge — +2 power if it is not the first card in its lane
   guard — shields its owner from 2 damage in this lane
   drain — heals its owner 2 if its lane is won
   rally — +1 power to every other friendly lane
   plain — no trick, just honest power for the cost            */
const CARD_CATALOGUE = [
  { name: 'Cinder Imp', suit: 'ember', cost: 1, power: 2, ability: 'plain', art: '♨', text: 'Small. Furious.' },
  { name: 'Ash Hound', suit: 'ember', cost: 2, power: 3, ability: 'surge', art: '♞', text: 'SURGE +2 if second in lane.' },
  { name: 'Kiln Knight', suit: 'ember', cost: 3, power: 5, ability: 'guard', art: '♜', text: 'GUARD shields 2 damage.' },
  { name: 'Pyre Herald', suit: 'ember', cost: 4, power: 6, ability: 'rally', art: '♝', text: 'RALLY +1 to other lanes.' },
  { name: 'Ember Sovereign', suit: 'ember', cost: 5, power: 9, ability: 'plain', art: '♚', text: 'The court bows or burns.' },
  { name: 'Bramble Sprite', suit: 'thorn', cost: 1, power: 2, ability: 'drain', art: '❀', text: 'DRAIN heals 2 on a lane win.' },
  { name: 'Hedge Archer', suit: 'thorn', cost: 2, power: 4, ability: 'plain', art: '➶', text: 'Never misses twice.' },
  { name: 'Root Warden', suit: 'thorn', cost: 3, power: 4, ability: 'guard', art: '♣', text: 'GUARD shields 2 damage.' },
  { name: 'Thorn Matriarch', suit: 'thorn', cost: 4, power: 7, ability: 'surge', art: '♛', text: 'SURGE +2 if second in lane.' },
  { name: 'Puddle Trickster', suit: 'tide', cost: 1, power: 3, ability: 'plain', art: '≋', text: 'Mostly splash, some bite.' },
  { name: 'Reef Lancer', suit: 'tide', cost: 2, power: 3, ability: 'surge', art: '♟', text: 'SURGE +2 if second in lane.' },
  { name: 'Tide Oracle', suit: 'tide', cost: 3, power: 4, ability: 'drain', art: '◉', text: 'DRAIN heals 2 on a lane win.' },
  { name: 'Drowned Bell', suit: 'tide', cost: 4, power: 7, ability: 'guard', art: '♩', text: 'GUARD shields 2 damage.' },
  { name: 'Moon Moth', suit: 'moon', cost: 2, power: 3, ability: 'rally', art: '☾', text: 'RALLY +1 to other lanes.' },
  { name: 'Eclipse Duelist', suit: 'moon', cost: 3, power: 5, ability: 'surge', art: '☽', text: 'SURGE +2 if second in lane.' },
  { name: 'Starless Crown', suit: 'moon', cost: 5, power: 8, ability: 'drain', art: '★', text: 'DRAIN heals 2 on a lane win.' },
];

function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffleInPlace(list, random) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const held = list[i];
    list[i] = list[j];
    list[j] = held;
  }
  return list;
}

let nextCardUid = 1;
function instantiateCard(template) {
  nextCardUid += 1;
  return Object.assign({}, template, { uid: nextCardUid });
}

function findCardTemplate(name) {
  const found = CARD_CATALOGUE.find((card) => card.name === name);
  if (!found) throw new Error('unknown card: ' + name);
  return found;
}

/* A 23-card court deck: every catalogue card once, cheap cards twice,
   so both duellists see their courts' tricks early and often. */
function buildCourtDeck(random) {
  const deck = [];
  for (const template of CARD_CATALOGUE) {
    deck.push(instantiateCard(template));
    if (template.cost <= 2) deck.push(instantiateCard(template));
  }
  return shuffleInPlace(deck, random);
}

function suitAdvantageBonus(card, opposingCards) {
  if (opposingCards.length === 0) return 0;
  if (card.suit === 'moon') return 1;
  const prey = SUITS[card.suit].beats;
  return opposingCards.some((other) => other.suit === prey) ? 2 : 0;
}

/* Effective power of one card inside its lane, before lane totals. */
function effectiveCardPower(card, laneCards, opposingCards) {
  let power = card.power + suitAdvantageBonus(card, opposingCards);
  if (card.ability === 'surge' && laneCards.indexOf(card) > 0) power += 2;
  return power;
}

function lanePowerTotal(laneCards, opposingCards, rallyBonus) {
  let total = rallyBonus || 0;
  for (const card of laneCards) total += effectiveCardPower(card, laneCards, opposingCards);
  return total;
}

function rallyBonusForLane(allLanes, laneIndex, side) {
  let bonus = 0;
  allLanes.forEach((lane, index) => {
    if (index === laneIndex) return;
    for (const card of lane[side]) if (card.ability === 'rally') bonus += 1;
  });
  return bonus;
}

function guardShieldInLane(laneCards) {
  return laneCards.reduce((sum, card) => sum + (card.ability === 'guard' ? 2 : 0), 0);
}

function drainHealInLane(laneCards) {
  return laneCards.reduce((sum, card) => sum + (card.ability === 'drain' ? 2 : 0), 0);
}
