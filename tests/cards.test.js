const test = require('node:test');
const assert = require('node:assert/strict');
const FreeParty = require('../game.js');
const Cards = require('../cards.js');

test('Уно раздаёт карты и побеждает при пустой руке', () => {
  const game = FreeParty.createGame();
  Cards.startUno(game, () => 0.5);
  const cardGame = game.cardGame;
  assert.equal(cardGame.hands.player.length, 5);
  assert.equal(cardGame.hands.bot.length, 5);
  cardGame.hands.player = [{ color: 'red', rank: 5 }];
  cardGame.discard = { color: 'red', rank: 2 };
  cardGame.discardPile = [cardGame.discard];
  Cards.playUnoCard(game, 0);
  assert.equal(cardGame.gameOver, true);
  assert.equal(cardGame.winner, 'player');
  assert.equal(game.scores.player1, 100);
});

test('Уно позволяет брать карту только при отсутствии хода', () => {
  const game = FreeParty.createGame();
  Cards.startUno(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.hands.player = [{ color: 'blue', rank: 1 }];
  cardGame.discard = { color: 'red', rank: 2 };
  cardGame.discardPile = [cardGame.discard];
  cardGame.deck = [{ color: 'green', rank: 3 }];
  Cards.drawUnoCard(game, () => 0.5);
  assert.equal(cardGame.hands.player.length, 2);
  assert.equal(cardGame.current, 'bot');
});

test('Дурак принимает козырную защиту и меняет роли', () => {
  const game = FreeParty.createGame();
  Cards.startDurak(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.attacker = 'bot';
  cardGame.defender = 'player';
  cardGame.attackCard = { suit: 'clubs', rank: 9 };
  cardGame.trump = 'hearts';
  cardGame.hands.player = [{ suit: 'hearts', rank: 7 }, { suit: 'spades', rank: 8 }];
  Cards.durakDefend(game, 0);
  assert.equal(cardGame.hands.player.length, 1);
  assert.equal(cardGame.attackCard, null);
  assert.equal(cardGame.attacker, 'player');
  assert.equal(cardGame.defender, 'bot');
});

test('Уно завершается при пустой колоде и сбросе', () => {
  const game = FreeParty.createGame();
  Cards.startUno(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.hands.player = [{ color: 'blue', rank: 1 }];
  cardGame.hands.bot = [{ color: 'red', rank: 2 }, { color: 'green', rank: 3 }];
  cardGame.discard = { color: 'yellow', rank: 4 };
  cardGame.discardPile = [cardGame.discard];
  cardGame.deck = [];
  Cards.drawUnoCard(game, () => 0.5);
  Cards.runUnoBotTurn(game, () => 0.5);
  assert.equal(cardGame.gameOver, true);
  assert.equal(cardGame.winner, 'player');
});

test('Дурак позволяет взять атаку', () => {
  const game = FreeParty.createGame();
  Cards.startDurak(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.attacker = 'bot';
  cardGame.defender = 'player';
  cardGame.attackCard = { suit: 'clubs', rank: 9 };
  cardGame.hands.player = [{ suit: 'hearts', rank: 7 }];
  Cards.durakTake(game);
  assert.equal(cardGame.hands.player.length, 2);
  assert.equal(cardGame.attackCard, null);
  assert.equal(cardGame.attacker, 'player');
});

test('Дурак чередует атаку и защиту без лишнего хода бота', () => {
  const game = FreeParty.createGame();
  Cards.startDurak(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.hands.player = [{ suit: 'clubs', rank: 6 }, { suit: 'hearts', rank: 7 }, { suit: 'spades', rank: 8 }];
  cardGame.hands.bot = [{ suit: 'hearts', rank: 8 }, { suit: 'spades', rank: 9 }, { suit: 'clubs', rank: 10 }];
  cardGame.trump = 'hearts';
  Cards.durakAttack(game, 0);
  Cards.runDurakBot(game);
  assert.equal(cardGame.round, 2);
  assert.equal(cardGame.attacker, 'bot');
  assert.equal(cardGame.defender, 'player');
  assert.equal(cardGame.attackCard.suit, 'spades');
  Cards.durakDefend(game, 0);
  assert.equal(cardGame.round, 3);
  assert.equal(cardGame.attacker, 'player');
  assert.equal(cardGame.defender, 'bot');
  assert.equal(cardGame.attackCard, null);
});

test('Дурак бот защищается и контратакует', () => {
  const game = FreeParty.createGame();
  Cards.startDurak(game, () => 0.5);
  const cardGame = game.cardGame;
  cardGame.hands.player = [{ suit: 'clubs', rank: 6 }, { suit: 'hearts', rank: 7 }];
  cardGame.hands.bot = [{ suit: 'hearts', rank: 8 }, { suit: 'spades', rank: 9 }, { suit: 'clubs', rank: 10 }];
  cardGame.trump = 'hearts';
  cardGame.attacker = 'player';
  cardGame.defender = 'bot';
  cardGame.attackCard = null;
  Cards.durakAttack(game, 0);
  Cards.runDurakBot(game);
  assert.equal(cardGame.defender, 'player');
  assert.equal(cardGame.attacker, 'bot');
  assert.equal(cardGame.attackCard.suit, 'spades');
  Cards.durakDefend(game, 0);
  assert.equal(cardGame.gameOver, true);
  assert.equal(cardGame.winner, 'player');
  assert.equal(game.scores.player1, 100);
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

test('стрельба позволяет перезарядить патроны', () => {
  const game = FreeParty.createGame();
  FreeParty.startShootingDuel(game);
  game.duel.ammo.player1 = 0;
  FreeParty.shoot(game, () => 0.1);
  assert.equal(game.duel.currentPlayer, 1);
  FreeParty.reload(game);
  assert.equal(game.duel.ammo.player1, 3);
  assert.equal(game.duel.currentPlayer, 2);
});
