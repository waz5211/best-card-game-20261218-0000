'use strict';
/* Rendering: DOM cards with CSS court art, lane totals, life bars,
   energy orbs and overlays. Everything is rebuilt from state each
   render so the picture can never drift from the rules. */

const LANE_NAMES = ['WEST COURT', 'CENTRAL COURT', 'EAST COURT'];
const LANE_KEYS = ['Q', 'W', 'E'];

function elementById(id) {
  return document.getElementById(id);
}

function createCardElement(card, options) {
  const opts = options || {};
  const suit = SUITS[card.suit];
  const el = document.createElement('div');
  el.className = 'card suit-' + card.suit + (opts.small ? ' card-small' : '')
    + (opts.selected ? ' card-selected' : '')
    + (opts.unaffordable ? ' card-unaffordable' : '')
    + (opts.justPlayed ? ' card-just-played' : '');
  el.dataset.uid = String(card.uid);
  el.title = card.name + ' — cost ' + card.cost + ', power ' + card.power + '. ' + card.text;

  const bonus = opts.bonus || 0;
  const shownPower = card.power + bonus;
  el.innerHTML =
    '<div class="card-top"><span class="cost-gem" title="Energy cost">' + card.cost + '</span>' +
    '<span class="card-suit">' + suit.glyph + ' ' + suit.name + '</span>' +
    '<span class="power-badge" title="Power">' + shownPower + (bonus ? '<em>+' + bonus + '</em>' : '') + '</span></div>' +
    '<div class="card-art" aria-hidden="true"><span class="art-glyph">' + card.art + '</span>' +
    '<span class="art-ring"></span></div>' +
    '<div class="card-name">' + card.name + '</div>' +
    '<div class="card-text">' + card.text + '</div>' +
    (opts.keyHint ? '<div class="key-hint">' + opts.keyHint + '</div>' : '');
  return el;
}

function createLaneElement(lane, laneIndex, state) {
  const wardenTotal = lanePowerTotal(lane.warden, lane.player,
    rallyBonusForLane(state.lanes, laneIndex, 'warden'));
  const playerTotal = lanePowerTotal(lane.player, lane.warden,
    rallyBonusForLane(state.lanes, laneIndex, 'player'));
  const verdict = state.laneVerdicts[laneIndex];

  const el = document.createElement('section');
  el.className = 'lane' + (verdict ? ' lane-' + verdict : '')
    + (state.selectedUid ? ' lane-targetable' : '');
  el.dataset.lane = String(laneIndex);

  const wardenCards = lane.warden.map((card) => createCardElement(card, {
    small: true,
    bonus: effectiveCardPower(card, lane.warden, lane.player) - card.power,
  }).outerHTML).join('');
  const playerCards = lane.player.map((card) => createCardElement(card, {
    small: true,
    bonus: effectiveCardPower(card, lane.player, lane.warden) - card.power,
  }).outerHTML).join('');

  el.innerHTML =
    '<div class="lane-head"><span class="lane-name">' + LANE_NAMES[laneIndex] + '</span>' +
    '<span class="lane-key">' + LANE_KEYS[laneIndex] + '</span></div>' +
    '<div class="lane-side warden-side">' + (wardenCards || '<div class="empty-slot">Warden holds back</div>') + '</div>' +
    '<div class="lane-totals"><span class="total warden-total">' + wardenTotal + '</span>' +
    '<span class="versus">⚔</span>' +
    '<span class="total player-total">' + playerTotal + '</span></div>' +
    '<div class="lane-side player-side">' + (playerCards || '<div class="empty-slot">Play a card here</div>') + '</div>';
  return el;
}

function renderLanes(state, onLaneClick) {
  const lanesEl = elementById('lanes');
  lanesEl.innerHTML = '';
  state.lanes.forEach((lane, laneIndex) => {
    const laneEl = createLaneElement(lane, laneIndex, state);
    laneEl.addEventListener('click', () => onLaneClick(laneIndex));
    lanesEl.appendChild(laneEl);
  });
}

function renderPlayerHand(state, onCardClick) {
  const handEl = elementById('player-hand');
  handEl.innerHTML = '';
  state.playerHand.forEach((card, index) => {
    const cardEl = createCardElement(card, {
      selected: card.uid === state.selectedUid,
      unaffordable: card.cost > state.energy,
      keyHint: String(index + 1),
    });
    cardEl.addEventListener('click', () => onCardClick(card.uid));
    handEl.appendChild(cardEl);
  });
  if (state.playerHand.length === 0) {
    handEl.innerHTML = '<div class="empty-hand">Hand spent — commit when ready.</div>';
  }
}

function renderWardenHand(state) {
  const handEl = elementById('warden-hand');
  handEl.innerHTML = '';
  state.wardenHand.forEach((card) => {
    handEl.appendChild(createCardElement(card, { small: true }));
  });
  elementById('warden-deck-count').textContent = String(state.wardenDeck.length);
}

function renderEnergyOrbs(state) {
  const orbsEl = elementById('energy-orbs');
  let html = '<span class="energy-label">ENERGY</span>';
  for (let i = 0; i < state.maxEnergy; i += 1) {
    html += '<span class="orb' + (i < state.energy ? ' orb-full' : '') + '">◆</span>';
  }
  html += '<span class="energy-count">' + state.energy + ' / ' + state.maxEnergy + '</span>';
  orbsEl.innerHTML = html;
}

function renderScoreboard(state) {
  elementById('warden-life').textContent = String(Math.max(0, state.wardenLife));
  elementById('player-life').textContent = String(Math.max(0, state.playerLife));
  elementById('warden-score').textContent = String(state.wardenLanesWon);
  elementById('player-score').textContent = String(state.playerLanesWon);
  elementById('warden-life-fill').style.width =
    Math.max(0, Math.min(100, state.wardenLife * 5)) + '%';
  elementById('player-life-fill').style.width =
    Math.max(0, Math.min(100, state.playerLife * 5)) + '%';
  elementById('round-label').textContent =
    'ROUND ' + Math.min(state.round, state.maxRounds) + ' OF ' + state.maxRounds;
  elementById('phase-label').textContent = state.phaseText;
  elementById('commit-button').disabled = state.phase !== 'player';
}

function renderWholeTable(state, handlers) {
  renderScoreboard(state);
  renderWardenHand(state);
  renderLanes(state, handlers.onLaneClick);
  renderPlayerHand(state, handlers.onCardClick);
  renderEnergyOrbs(state);
}

let toastTimer = null;
function showToast(message) {
  const toast = elementById('toast');
  toast.textContent = message;
  toast.classList.add('toast-visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('toast-visible'), 2600);
}

function showOverlay(config) {
  const overlay = elementById('overlay');
  overlay.classList.remove('hidden');
  overlay.dataset.mode = config.mode;
  elementById('overlay-title').innerHTML = config.title;
  elementById('overlay-text').innerHTML = config.text;
  elementById('overlay-rules').innerHTML = config.rules || '';
  elementById('overlay-button').textContent = config.button;
}

function hideOverlay() {
  elementById('overlay').classList.add('hidden');
}
