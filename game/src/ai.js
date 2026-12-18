'use strict';
/* The Cinder Warden's brain. She commits first, face-up, every round:
   her plan is readable, so the player's job is to counter it.
   She scores every affordable play by the lane pressure it creates,
   favours suit advantage against the player's known hand, and keeps
   a little unpredictability so no two duels read the same. */

function scoreWardenPlay(card, laneIndex, lanes, playerHand) {
  const lane = lanes[laneIndex];
  const alreadyThere = lane.warden.length;
  /* Power per energy, with a curve penalty so she spreads across
     courts instead of slamming one 5-cost sovereign every round. */
  let score = card.power * 2 - card.cost - card.cost * card.cost * 0.35;
  if (card.ability === 'surge' && alreadyThere > 0) score += 4;
  if (card.ability === 'guard') score += 2;
  if (card.ability === 'drain') score += 2;
  if (card.ability === 'rally') score += 3;
  /* Prefer lanes she has not already flooded. */
  score -= alreadyThere * 3;
  /* Prefer suits the player's hand answers badly. */
  const prey = SUITS[card.suit].beats;
  if (card.suit === 'moon') score += 2;
  if (prey && playerHand.some((held) => held.suit === prey)) score += 3;
  const hunter = Object.keys(SUITS).find((suit) => SUITS[suit].beats === card.suit);
  if (hunter && playerHand.some((held) => held.suit === hunter)) score -= 2;
  return score;
}

function chooseWardenPlays(hand, lanes, energy, playerHand, random) {
  const plays = [];
  let energyLeft = energy;
  const simulatedLanes = lanes.map((lane) => ({
    warden: lane.warden.slice(),
    player: lane.player.slice(),
  }));
  const remaining = hand.slice();

  while (remaining.length > 0) {
    let best = null;
    for (const card of remaining) {
      if (card.cost > energyLeft) continue;
      for (let laneIndex = 0; laneIndex < 3; laneIndex += 1) {
        const jitter = random() * 2.5;
        const score = scoreWardenPlay(card, laneIndex, simulatedLanes, playerHand) + jitter;
        if (!best || score > best.score) best = { card, laneIndex, score };
      }
    }
    if (!best || best.score < 1) break;
    plays.push({ card: best.card, laneIndex: best.laneIndex });
    simulatedLanes[best.laneIndex].warden.push(best.card);
    energyLeft -= best.card.cost;
    remaining.splice(remaining.indexOf(best.card), 1);
    /* She rarely empties her whole hand: two or three commitments. */
    if (plays.length >= 3) break;
  }
  return plays;
}

function wardenTauntForRound(round, wardenLife, playerLife) {
  if (wardenLife <= 6) return '“My crown is ash, but my hand is not empty.”';
  if (playerLife <= 6) return '“One more lane, little duellist. One more.”';
  const taunts = [
    '“Read my cards. It will not save you.”',
    '“Every court burns, drinks or drowns.”',
    '“Commit, then. The felt is waiting.”',
    '“I have buried better hands than yours.”',
  ];
  return taunts[(round - 1) % taunts.length];
}
