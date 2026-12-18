'use strict';
/* Emberfall Duel — match flow.
   Each round the Cinder Warden commits first, face-up, into three
   courts. The player answers with energy-limited cards, then commits:
   every court compares power (suit advantage, surge and rally folded
   in), the loser of a court takes the difference as damage, guard
   shields it and drain heals the winner. Eight rounds or a life
   total of zero ends the duel. */

const MAX_ROUNDS = 8;
const STARTING_LIFE = 20;
const HAND_SIZE = 5;

const state = {
  random: makeSeededRandom(Date.now() % 2147483647),
  round: 1,
  maxRounds: MAX_ROUNDS,
  phase: 'title',
  phaseText: 'The Warden strikes first — face-up. Answer her.',
  playerLife: STARTING_LIFE,
  wardenLife: STARTING_LIFE,
  playerLanesWon: 0,
  wardenLanesWon: 0,
  energy: 7,
  maxEnergy: 7,
  playerDeck: [],
  wardenDeck: [],
  playerHand: [],
  wardenHand: [],
  lanes: [],
  laneVerdicts: [null, null, null],
  selectedUid: null,
};

function emptyLanes() {
  return [0, 1, 2].map(() => ({ warden: [], player: [] }));
}

function drawUpTo(hand, deck, size) {
  while (hand.length < size && deck.length > 0) hand.push(deck.pop());
}

function refreshTable() {
  renderWholeTable(state, { onCardClick: selectPlayerCard, onLaneClick: playSelectedToLane });
}

function startMatch(seed) {
  state.random = makeSeededRandom(seed || (Date.now() % 2147483647));
  state.round = 1;
  state.playerLife = STARTING_LIFE;
  state.wardenLife = STARTING_LIFE;
  state.playerLanesWon = 0;
  state.wardenLanesWon = 0;
  state.playerDeck = buildCourtDeck(state.random);
  state.wardenDeck = buildCourtDeck(state.random);
  state.playerHand = [];
  state.wardenHand = [];
  drawUpTo(state.playerHand, state.playerDeck, HAND_SIZE);
  drawUpTo(state.wardenHand, state.wardenDeck, HAND_SIZE);
  hideOverlay();
  beginRound();
}

function beginRound() {
  state.lanes = emptyLanes();
  state.laneVerdicts = [null, null, null];
  state.selectedUid = null;
  state.maxEnergy = 7;
  state.energy = state.maxEnergy;
  state.phase = 'player';

  /* The Warden commits first, in the open. */
  const wardenEnergy = 6;
  const plays = chooseWardenPlays(state.wardenHand, state.lanes, wardenEnergy,
    state.playerHand, state.random);
  for (const play of plays) {
    state.lanes[play.laneIndex].warden.push(play.card);
    state.wardenHand.splice(state.wardenHand.indexOf(play.card), 1);
  }
  state.phaseText = wardenTauntForRound(state.round, state.wardenLife, state.playerLife)
    + '  Your move — counter her courts.';
  refreshTable();
}

function selectPlayerCard(uid) {
  if (state.phase !== 'player') return;
  const card = state.playerHand.find((held) => held.uid === uid);
  if (!card) return;
  if (card.cost > state.energy) {
    showToast(card.name + ' costs ' + card.cost + ' — only ' + state.energy + ' energy left.');
    return;
  }
  state.selectedUid = state.selectedUid === uid ? null : uid;
  DuelAudio.playSelectTick();
  refreshTable();
}

function playSelectedToLane(laneIndex) {
  if (state.phase !== 'player') return;
  /* Clicking a court with nothing selected takes your last card back,
     refunding its energy — plans change before you commit. */
  if (!state.selectedUid) {
    const lane = state.lanes[laneIndex];
    if (lane.player.length === 0) return;
    const takenBack = lane.player.pop();
    state.playerHand.push(takenBack);
    state.energy += takenBack.cost;
    DuelAudio.playSelectTick();
    showToast(takenBack.name + ' returns to your hand (+' + takenBack.cost + ' energy).');
    refreshTable();
    return;
  }
  const index = state.playerHand.findIndex((held) => held.uid === state.selectedUid);
  if (index < 0) return;
  const card = state.playerHand[index];
  if (card.cost > state.energy) {
    showToast('Not enough energy for ' + card.name + '.');
    return;
  }
  state.playerHand.splice(index, 1);
  state.lanes[laneIndex].player.push(card);
  state.energy -= card.cost;
  state.selectedUid = null;
  DuelAudio.playCardSnap();
  refreshTable();
}

function resolveCourt(laneIndex) {
  const lane = state.lanes[laneIndex];
  const wardenTotal = lanePowerTotal(lane.warden, lane.player,
    rallyBonusForLane(state.lanes, laneIndex, 'warden'));
  const playerTotal = lanePowerTotal(lane.player, lane.warden,
    rallyBonusForLane(state.lanes, laneIndex, 'player'));
  if (playerTotal === wardenTotal) return { verdict: 'tied', damage: 0 };
  if (playerTotal > wardenTotal) {
    const raw = playerTotal - wardenTotal;
    const damage = Math.max(0, raw - guardShieldInLane(lane.warden));
    return { verdict: 'won', damage, heal: drainHealInLane(lane.player) };
  }
  const raw = wardenTotal - playerTotal;
  const damage = Math.max(0, raw - guardShieldInLane(lane.player));
  return { verdict: 'lost', damage, heal: drainHealInLane(lane.warden) };
}

function commitRound() {
  if (state.phase !== 'player') return;
  state.phase = 'resolving';
  state.selectedUid = null;
  const results = [0, 1, 2].map(resolveCourt);
  state.laneVerdicts = results.map((result) => result.verdict);

  let playerDamage = 0;
  let wardenDamage = 0;
  results.forEach((result) => {
    if (result.verdict === 'won') {
      state.playerLanesWon += 1;
      wardenDamage += result.damage;
      state.playerLife = Math.min(STARTING_LIFE, state.playerLife + (result.heal || 0));
    } else if (result.verdict === 'lost') {
      state.wardenLanesWon += 1;
      playerDamage += result.damage;
      state.wardenLife = Math.min(STARTING_LIFE, state.wardenLife + (result.heal || 0));
    }
  });
  state.wardenLife -= wardenDamage;
  state.playerLife -= playerDamage;
  state.phaseText = 'Courts clash! You deal ' + wardenDamage + ', you take ' + playerDamage + '.';
  refreshTable();
  if (wardenDamage >= playerDamage) DuelAudio.playLaneWin(); else DuelAudio.playLaneLoss();

  setTimeout(() => {
    if (state.wardenLife <= 0 || state.playerLife <= 0 || state.round >= MAX_ROUNDS) {
      endMatch();
      return;
    }
    state.round += 1;
    drawUpTo(state.playerHand, state.playerDeck, HAND_SIZE);
    drawUpTo(state.wardenHand, state.wardenDeck, HAND_SIZE);
    beginRound();
  }, 1700);
}

function endMatch() {
  const playerWon = state.wardenLife <= 0
    || (state.playerLife > 0 && state.playerLife > state.wardenLife)
    || (state.playerLife === state.wardenLife && state.playerLanesWon > state.wardenLanesWon);
  state.phase = playerWon ? 'won' : 'lost';
  state.phaseText = playerWon ? 'The Warden kneels in the ashes.' : 'The court belongs to the Warden.';
  refreshTable();
  if (playerWon) {
    DuelAudio.playVictoryFanfare();
    showOverlay({
      mode: 'win',
      title: 'VICTORY<br>✦',
      text: 'The Cinder Warden kneels. Final life <b>' + Math.max(0, state.playerLife)
        + ' — ' + Math.max(0, state.wardenLife) + '</b> · courts won <b>'
        + state.playerLanesWon + ' — ' + state.wardenLanesWon + '</b> in '
        + state.round + ' rounds. The four courts are yours.',
      rules: '',
      button: 'DUEL AGAIN',
    });
  } else {
    DuelAudio.playDefeatDirge();
    showOverlay({
      mode: 'lose',
      title: 'DEFEAT<br>♛',
      text: 'Ash settles over your hand. Final life <b>' + Math.max(0, state.playerLife)
        + ' — ' + Math.max(0, state.wardenLife) + '</b> · courts won <b>'
        + state.playerLanesWon + ' — ' + state.wardenLanesWon + '</b>. '
        + 'Counter her suits, save energy for surge, and guard the court you concede.',
      rules: '',
      button: 'RISE AND REMATCH',
    });
  }
}

function showTitleScreen() {
  state.phase = 'title';
  showOverlay({
    mode: 'title',
    title: 'EMBERFALL<br>DUEL',
    text: 'A lane-duelling card game against <b>The Cinder Warden</b>. '
      + 'She commits first, <b>face-up</b> — read her hand, then answer.',
    rules: '<div class="rule-row"><b>3 courts</b> — win a court, deal the power difference as damage.</div>'
      + '<div class="rule-row"><b>Suit advantage +2</b> — Ember burns Thorn, Thorn drinks Tide, Tide douses Ember. Moon is +1 vs all.</div>'
      + '<div class="rule-row"><b>7 energy</b> a round · SURGE, GUARD, DRAIN and RALLY bend every court.</div>'
      + '<div class="rule-row"><b>20 life, 8 rounds</b> — drop her to zero, or finish ahead.</div>',
    button: 'BEGIN THE DUEL',
  });
}

/* Deterministic demo scenes (?shot=title|table|win|lose) so the game
   can be screenshotted and previewed in its key states. */
function loadDemoScene(scene) {
  const demoRandom = makeSeededRandom(20261218);
  state.random = demoRandom;
  state.playerDeck = buildCourtDeck(demoRandom);
  state.wardenDeck = buildCourtDeck(demoRandom);
  const pick = (name) => instantiateCard(findCardTemplate(name));

  if (scene === 'table' || scene === 'win' || scene === 'lose') {
    state.round = 4;
    state.phase = 'player';
    state.wardenLife = 11;
    state.playerLife = 14;
    state.wardenLanesWon = 5;
    state.playerLanesWon = 6;
    state.maxEnergy = 7;
    state.energy = 3;
    state.wardenHand = [pick('Pyre Herald'), pick('Hedge Archer'), pick('Moon Moth')];
    state.playerHand = [pick('Eclipse Duelist'), pick('Tide Oracle'), pick('Ash Hound'),
      pick('Bramble Sprite'), pick('Ember Sovereign')];
    state.lanes = [
      { warden: [pick('Kiln Knight')], player: [pick('Drowned Bell')] },
      { warden: [pick('Thorn Matriarch'), pick('Bramble Sprite')], player: [pick('Reef Lancer')] },
      { warden: [pick('Cinder Imp')], player: [pick('Root Warden'), pick('Puddle Trickster')] },
    ];
    state.laneVerdicts = [null, null, null];
    state.phaseText = '“Read my cards. It will not save you.”  Your move — counter her courts.';
    state.selectedUid = state.playerHand[0].uid;
    hideOverlay();
    refreshTable();
    if (scene === 'win') {
      state.round = 7;
      state.wardenLife = 0;
      state.playerLife = 9;
      state.playerLanesWon = 12;
      state.wardenLanesWon = 8;
      endMatch();
    }
    if (scene === 'lose') {
      state.round = 8;
      state.playerLife = 0;
      state.wardenLife = 6;
      state.playerLanesWon = 7;
      state.wardenLanesWon = 13;
      endMatch();
    }
    return;
  }
  /* title scene: a dressed table behind the title card */
  state.round = 1;
  state.wardenLife = 20;
  state.playerLife = 20;
  state.wardenHand = [pick('Ash Hound'), pick('Tide Oracle'), pick('Moon Moth'), pick('Hedge Archer')];
  state.playerHand = [pick('Kiln Knight'), pick('Reef Lancer'), pick('Bramble Sprite'),
    pick('Eclipse Duelist'), pick('Cinder Imp')];
  state.lanes = [
    { warden: [pick('Cinder Imp')], player: [] },
    { warden: [pick('Root Warden')], player: [] },
    { warden: [pick('Puddle Trickster')], player: [] },
  ];
  state.energy = 7;
  state.maxEnergy = 7;
  refreshTable();
  showTitleScreen();
}

function handleKeyboard(event) {
  const key = event.key.toLowerCase();
  if (key === 'enter') {
    if (state.phase === 'player') commitRound();
    else if (state.phase !== 'resolving') startMatch();
    return;
  }
  if (key === 'r') { startMatch(); return; }
  if (state.phase !== 'player') return;
  if (key >= '1' && key <= '5') {
    const card = state.playerHand[Number(key) - 1];
    if (card) selectPlayerCard(card.uid);
  }
  const laneByKey = { q: 0, w: 1, e: 2 };
  if (key in laneByKey) playSelectedToLane(laneByKey[key]);
}

function bootEmberfallDuel() {
  elementById('commit-button').addEventListener('click', commitRound);
  elementById('overlay-button').addEventListener('click', () => startMatch());
  elementById('sound-button').addEventListener('click', (event) => {
    event.target.textContent = DuelAudio.toggleMute() ? '✕' : '♪';
  });
  document.addEventListener('keydown', handleKeyboard);
  const params = new URLSearchParams(window.location.search);
  const scene = params.get('shot');
  if (scene) loadDemoScene(scene);
  else {
    state.lanes = emptyLanes();
    refreshTable();
    showTitleScreen();
  }
}

document.addEventListener('DOMContentLoaded', bootEmberfallDuel);
