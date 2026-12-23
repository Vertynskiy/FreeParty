const test = require('node:test');
const assert = require('node:assert/strict');
const FreeParty = require('../game.js');
const Cards = require('../cards.js');

function unoCard(color, rank, kind = 'number') {
  return { color, rank, kind };
}

function durakCard(suit, rank) {
  return { suit, rank };
}

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

test('Уно использует полную колоду из 108 карт и раздаёт по 7 карт', () => {
  const deck = Cards.makeUnoDeck();
  assert.equal(deck.length, 108);
  assert.equal(deck.filter((card) => card.kind === 'wild').length, 4);
  assert.equal(deck.filter((card) => card.kind === 'wildDraw4').length, 4);
  const game = FreeParty.createGame();
  Cards.startUno(game, () => 0.5);
  const cardGame = game.cardGame;
  assert.equal(cardGame.hands.player.length, 7);
  assert.equal(cardGame.hands.bot.length, 7);
  assert.equal(cardGame.deck.length + cardGame.hands.player.length + cardGame.hands.bot.length + cardGame.discardPile.length, 108);
  assert.equal(Cards.unoCardKind(cardGame.discard), 'number');
});

test('Уно побеждает при пустой руке', () => {
  const game = FreeParty.createGame();
  Cards.startUno(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.hands.player = [unoCard('red', 5)];
  cardGame.discard = unoCard('red', 2);
  cardGame.discardPile = [cardGame.discard];
  cardGame.activeColor = 'red';
  Cards.playUnoCard(game, 0);
  assert.equal(cardGame.gameOver, true);
  assert.equal(cardGame.winner, 'player');
  assert.equal(game.scores.player1, 100);
});

test('Уно позволяет брать карту только при отсутствии хода', () => {
  const game = FreeParty.createGame();
  Cards.startUno(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.hands.player = [unoCard('blue', 1)];
  cardGame.discard = unoCard('red', 2);
  cardGame.discardPile = [cardGame.discard];
  cardGame.deck = [unoCard('green', 3)];
  Cards.drawUnoCard(game, () => 0.5);
  assert.equal(cardGame.hands.player.length, 2);
  assert.equal(cardGame.current, 'bot');
});

test('Уно специальные карты пропускают ход и раздают добор', () => {
  const skipGame = FreeParty.createGame();
  Cards.startUno(skipGame, () => 0.5);
  const skip = skipGame.cardGame;
  skip.hands.player = [unoCard('red', 'skip', 'skip'), unoCard('red', 5)];
  skip.discard = unoCard('red', 2);
  skip.discardPile = [skip.discard];
  skip.activeColor = 'red';
  Cards.playUnoCard(skipGame, 0);
  assert.equal(skip.current, 'player');
  assert.equal(skip.hands.player.length, 1);

  const drawGame = FreeParty.createGame();
  Cards.startUno(drawGame, () => 0.5);
  const draw = drawGame.cardGame;
  draw.hands.player = [unoCard('red', 'draw2', 'draw2'), unoCard('red', 5)];
  draw.hands.bot = [unoCard('blue', 1)];
  draw.discard = unoCard('red', 2);
  draw.discardPile = [draw.discard];
  draw.activeColor = 'red';
  draw.deck = [unoCard('green', 3), unoCard('yellow', 4)];
  Cards.playUnoCard(drawGame, 0, undefined, () => 0.5);
  assert.equal(draw.hands.bot.length, 3);
  assert.equal(draw.current, 'player');
});

test('Уно джокер выбирает новый цвет', () => {
  const game = FreeParty.createGame();
  Cards.startUno(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.hands.player = [unoCard('wild', 'wild', 'wild'), unoCard('red', 5)];
  cardGame.discard = unoCard('blue', 2);
  cardGame.discardPile = [cardGame.discard];
  cardGame.activeColor = 'blue';
  Cards.playUnoCard(game, 0, 'green', () => 0.5);
  assert.equal(cardGame.activeColor, 'green');
  assert.equal(cardGame.current, 'bot');
});

test('Уно завершается при пустой колоде и сбросе', () => {
  const game = FreeParty.createGame();
  Cards.startUno(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.hands.player = [unoCard('blue', 1)];
  cardGame.hands.bot = [unoCard('red', 2), unoCard('green', 3)];
  cardGame.discard = unoCard('yellow', 4);
  cardGame.discardPile = [cardGame.discard];
  cardGame.deck = [];
  Cards.drawUnoCard(game, () => 0.5);
  Cards.runUnoBotTurn(game, () => 0.5);
  assert.equal(cardGame.gameOver, true);
  assert.equal(cardGame.winner, 'player');
});

test('Полные партии Уно завершаются без зависаний', () => {
  for (let seed = 1; seed <= 100; seed += 1) {
    const random = seededRandom(seed);
    const game = FreeParty.createGame();
    Cards.startUno(game, random);
    const cardGame = game.cardGame;
    let steps = 0;
    while (!cardGame.gameOver && steps < 1000) {
      if (cardGame.current === 'bot') {
        Cards.runUnoBotTurn(game, random);
      } else if (Cards.hasUnoPlayable(cardGame, 'player')) {
        const color = Cards.unoCardKind(cardGame.discard).startsWith('wild') ? cardGame.activeColor : cardGame.discard.color;
        const index = cardGame.hands.player.findIndex((card) => Cards.isUnoPlayable(card, cardGame.discard, color, cardGame.hands.player));
        Cards.playUnoCard(game, index, undefined, random);
      } else {
        Cards.drawUnoCard(game, random);
      }
      steps += 1;
    }
    assert.equal(cardGame.gameOver, true, `Уно зависло на seed ${seed}`);
  }
});

test('Дурак использует колоду из 36 карт и раздаёт по 6 карт', () => {
  const deck = Cards.makeDurakDeck();
  assert.equal(deck.length, 36);
  assert.equal(new Set(deck.map((card) => `${card.suit}-${card.rank}`)).size, 36);
  const game = FreeParty.createGame();
  Cards.startDurak(game, () => 0.5);
  const cardGame = game.cardGame;
  assert.equal(cardGame.hands.player.length, 6);
  assert.equal(cardGame.hands.bot.length, 6);
  assert.equal(cardGame.deck.length + cardGame.hands.player.length + cardGame.hands.bot.length, 36);
  assert.equal(cardGame.round, 1);
});

test('Дурак проверяет старшую масть и козырь', () => {
  const clubs9 = durakCard('clubs', 9);
  assert.equal(Cards.isDurakDefense(durakCard('clubs', 10), clubs9, 'hearts'), true);
  assert.equal(Cards.isDurakDefense(durakCard('clubs', 8), clubs9, 'hearts'), false);
  assert.equal(Cards.isDurakDefense(durakCard('hearts', 7), clubs9, 'hearts'), true);
  assert.equal(Cards.isDurakDefense(durakCard('spades', 14), clubs9, 'hearts'), false);
  const hearts9 = durakCard('hearts', 9);
  assert.equal(Cards.isDurakDefense(durakCard('hearts', 10), hearts9, 'hearts'), true);
  assert.equal(Cards.isDurakDefense(durakCard('hearts', 8), hearts9, 'hearts'), false);
  assert.equal(Cards.isDurakDefense(durakCard('clubs', 14), hearts9, 'hearts'), false);
});

test('Дурак защищается, добавляет атаку и проходит без искусственного ограничения раундов', () => {
  const game = FreeParty.createGame();
  Cards.startDurak(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.hands.player = [durakCard('clubs', 6), durakCard('hearts', 7), durakCard('spades', 8)];
  cardGame.hands.bot = [durakCard('hearts', 8), durakCard('spades', 9), durakCard('clubs', 10)];
  cardGame.trump = 'hearts';
  cardGame.attacker = 'player';
  cardGame.defender = 'bot';
  cardGame.attacks = [];
  cardGame.attackCard = null;
  cardGame.phase = 'attack';
  cardGame.deck = [];
  cardGame.discard = [];
  cardGame.defenderStartHand = 6;
  Cards.durakAttack(game, 0);
  Cards.runDurakBot(game, () => 0.5);
  assert.equal(cardGame.phase, 'attackerChoice');
  assert.equal(cardGame.attackCard, null);
  assert.equal(cardGame.attacks[0].defense.suit, 'hearts');
  assert.equal(cardGame.round, 1);
  assert.equal(cardGame.discard.length, 0);
  assert.equal(Cards.isDurakAttackAllowed(durakCard('spades', 8), cardGame), true);
  assert.equal(Cards.isDurakAttackAllowed(durakCard('hearts', 7), cardGame), false);
  Cards.durakPass(game);
  assert.equal(cardGame.round, 2);
  assert.equal(cardGame.attacker, 'bot');
  assert.equal(cardGame.defender, 'player');
  assert.equal(cardGame.discard.length, 2);
});

test('Дурак взятие забирает все карты текущей атаки', () => {
  const game = FreeParty.createGame();
  Cards.startDurak(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.attacker = 'bot';
  cardGame.defender = 'player';
  cardGame.hands.player = [durakCard('spades', 7)];
  cardGame.hands.bot = [durakCard('clubs', 9)];
  cardGame.trump = 'hearts';
  cardGame.attacks = [
    { card: durakCard('clubs', 6), defense: durakCard('hearts', 8) },
    { card: durakCard('diamonds', 6), defense: null }
  ];
  cardGame.attackCard = cardGame.attacks[1].card;
  cardGame.phase = 'defend';
  cardGame.deck = [];
  cardGame.discard = [];
  cardGame.defenderStartHand = 6;
  Cards.durakTake(game);
  assert.deepEqual(cardGame.hands.player, [
    durakCard('spades', 7),
    durakCard('clubs', 6),
    durakCard('hearts', 8),
    durakCard('diamonds', 6)
  ]);
  assert.equal(cardGame.attacker, 'bot');
  assert.equal(cardGame.defender, 'player');
  assert.equal(cardGame.round, 2);
  assert.equal(cardGame.attacks.length, 0);
});

test('Дурак добирает атакующего и защитника до шести карт', () => {
  const game = FreeParty.createGame();
  Cards.startDurak(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.attacker = 'player';
  cardGame.defender = 'bot';
  cardGame.hands.player = [durakCard('spades', 6)];
  cardGame.hands.bot = [durakCard('clubs', 7)];
  cardGame.attacks = [{ card: durakCard('clubs', 9), defense: durakCard('hearts', 8) }];
  cardGame.attackCard = null;
  cardGame.phase = 'attackerChoice';
  cardGame.trump = 'hearts';
  cardGame.deck = [
    durakCard('hearts', 10),
    durakCard('diamonds', 11),
    durakCard('clubs', 12),
    durakCard('spades', 13),
    durakCard('hearts', 14),
    durakCard('diamonds', 6),
    durakCard('diamonds', 7),
    durakCard('clubs', 8),
    durakCard('spades', 10),
    durakCard('hearts', 11)
  ];
  cardGame.discard = [];
  cardGame.defenderStartHand = 6;
  Cards.durakPass(game);
  assert.equal(cardGame.hands.player.length, 6);
  assert.equal(cardGame.hands.bot.length, 6);
  assert.equal(cardGame.deck.length, 0);
  assert.equal(cardGame.attacker, 'bot');
  assert.equal(cardGame.round, 2);
});

test('Дурак не ограничивает партию шестью раундами', () => {
  const game = FreeParty.createGame();
  Cards.startDurak(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.attacker = 'player';
  cardGame.defender = 'bot';
  cardGame.hands.player = [durakCard('spades', 7)];
  cardGame.hands.bot = [durakCard('clubs', 8)];
  cardGame.attacks = [{ card: durakCard('clubs', 9), defense: durakCard('hearts', 8) }];
  cardGame.attackCard = null;
  cardGame.phase = 'attackerChoice';
  cardGame.trump = 'hearts';
  cardGame.deck = [];
  cardGame.discard = [];
  cardGame.defenderStartHand = 6;
  cardGame.round = 6;
  Cards.durakPass(game);
  assert.equal(cardGame.round, 7);
  assert.equal(cardGame.gameOver, false);
  assert.equal(cardGame.attacker, 'bot');
});

test('Дурак завершается при пустой колоде и пустой руке', () => {
  const winGame = FreeParty.createGame();
  Cards.startDurak(winGame, () => 0.5);
  const win = winGame.cardGame;
  win.hands.player = [durakCard('clubs', 6)];
  win.hands.bot = [durakCard('hearts', 8), durakCard('spades', 9)];
  win.trump = 'hearts';
  win.attacker = 'player';
  win.defender = 'bot';
  win.attacks = [];
  win.attackCard = null;
  win.phase = 'attack';
  win.deck = [];
  win.discard = [];
  win.defenderStartHand = 6;
  Cards.durakAttack(winGame, 0);
  Cards.runDurakBot(winGame, () => 0.5);
  assert.equal(win.gameOver, true);
  assert.equal(win.winner, 'player');
  assert.equal(winGame.scores.player1, 100);

  const drawGame = FreeParty.createGame();
  Cards.startDurak(drawGame, () => 0.5);
  const draw = drawGame.cardGame;
  draw.hands.player = [durakCard('clubs', 6)];
  draw.hands.bot = [durakCard('hearts', 8)];
  draw.trump = 'hearts';
  draw.attacker = 'player';
  draw.defender = 'bot';
  draw.attacks = [];
  draw.attackCard = null;
  draw.phase = 'attack';
  draw.deck = [];
  draw.discard = [];
  draw.defenderStartHand = 6;
  Cards.durakAttack(drawGame, 0);
  Cards.runDurakBot(drawGame, () => 0.5);
  assert.equal(draw.gameOver, true);
  assert.equal(draw.winner, 'draw');
});

test('Дурак бот защищается и контратакует после прохода', () => {
  const game = FreeParty.createGame();
  Cards.startDurak(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.hands.player = [durakCard('clubs', 6), durakCard('hearts', 7)];
  cardGame.hands.bot = [durakCard('hearts', 8), durakCard('spades', 9), durakCard('clubs', 10)];
  cardGame.trump = 'hearts';
  cardGame.attacker = 'player';
  cardGame.defender = 'bot';
  cardGame.attacks = [];
  cardGame.attackCard = null;
  cardGame.phase = 'attack';
  cardGame.deck = [];
  cardGame.discard = [];
  cardGame.defenderStartHand = 6;
  Cards.durakAttack(game, 0);
  Cards.runDurakBot(game, () => 0.5);
  assert.equal(cardGame.phase, 'attackerChoice');
  assert.equal(cardGame.attacker, 'player');
  Cards.durakPass(game);
  Cards.runDurakBot(game, () => 0.5);
  assert.equal(cardGame.attacker, 'bot');
  assert.equal(cardGame.defender, 'player');
  assert.equal(cardGame.attackCard.suit, 'spades');
  Cards.durakDefend(game, 0);
  assert.equal(cardGame.gameOver, true);
  assert.equal(cardGame.winner, 'player');
  assert.equal(game.scores.player1, 100);
});

test('Полные партии Дурака завершаются без зависаний', () => {
  for (let seed = 1; seed <= 100; seed += 1) {
    const random = seededRandom(seed);
    const game = FreeParty.createGame();
    Cards.startDurak(game, random);
    const cardGame = game.cardGame;
    let steps = 0;
    while (!cardGame.gameOver && steps < 1500) {
      if (cardGame.defender === 'player' && cardGame.attackCard) {
        const index = cardGame.hands.player.findIndex((card) => Cards.isDurakDefense(card, cardGame.attackCard, cardGame.trump));
        if (index >= 0 && random() < 0.75) {
          Cards.durakDefend(game, index);
        } else {
          Cards.durakTake(game);
        }
      } else if (cardGame.attacker === 'player' && !cardGame.attackCard && (cardGame.phase === 'attack' || cardGame.phase === 'attackerChoice')) {
        const index = cardGame.hands.player.findIndex((card) => Cards.isDurakAttackAllowed(card, cardGame));
        if (index >= 0 && (cardGame.phase === 'attack' || random() < 0.35)) {
          Cards.durakAttack(game, index);
        } else if (cardGame.phase === 'attackerChoice' && cardGame.attacks.length > 0) {
          Cards.durakPass(game);
        } else if (index >= 0) {
          Cards.durakAttack(game, index);
        } else {
          assert.fail(`Нет действия для игрока на seed ${seed}`);
        }
      } else {
        Cards.runDurakBot(game, random);
      }
      steps += 1;
    }
    assert.equal(cardGame.gameOver, true, `Дурак завис на seed ${seed}`);
  }
});

test('стрельба наносит урон при попадании', () => {
  const game = FreeParty.createGame();
  FreeParty.startShootingDuel(game);
  game.duel.hp.player2 = 1;
  FreeParty.shoot(game, () => 0.1);
  assert.equal(game.duel.gameOver, true);
  assert.equal(game.duel.winner, 1);
  assert.equal(game.scores.player1, 100);
});

test('стрельба позволяет перезарядить пустой магазин', () => {
  const game = FreeParty.createGame();
  FreeParty.startShootingDuel(game);
  game.duel.ammo.player1 = 0;
  FreeParty.shoot(game, () => 0.1);
  assert.equal(game.duel.currentPlayer, 1);
  FreeParty.reload(game);
  assert.equal(game.duel.ammo.player1, 3);
  assert.equal(game.duel.currentPlayer, 2);
});
