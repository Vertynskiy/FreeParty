const test = require('node:test');
const assert = require('node:assert/strict');
const FreeParty = require('../game.js');

test('игрок перемещается и находит ближайшего NPC', () => {
  const game = FreeParty.createGame();
  const npc = game.npcs[0];
  game.player.x = npc.x + 10;
  game.player.y = npc.y;
  FreeParty.updateNearby(game);
  assert.equal(game.nearbyIndex, 0);
  FreeParty.movePlayer(game, 1000, 1000);
  assert.equal(game.player.x, FreeParty.WORLD_WIDTH - 24);
  assert.equal(game.player.y, FreeParty.WORLD_HEIGHT - 24);
});

test('поцелуй, пинок и эмоция изменяют состояние NPC', () => {
  const game = FreeParty.createGame();
  const npc = game.npcs[0];
  const affection = npc.affection;
  FreeParty.performInteraction(game, 0, 'kiss');
  assert.equal(npc.affection, affection + 5);
  FreeParty.performInteraction(game, 0, 'kick');
  assert.equal(npc.affection, affection - 5);
  FreeParty.performInteraction(game, 0, 'emote');
  assert.notEqual(npc.emotion, 'в шоке');
});

test('победа даёт 100 очков за каждый вызов', () => {
  const game = FreeParty.createGame();
  FreeParty.awardWin(game, 1);
  assert.equal(game.scores.player1, 100);
  assert.equal(game.wins.player1, 1);
  FreeParty.awardWin(game, 1);
  assert.equal(game.scores.player1, 200);
});

test('выстрел завершает дуэль и начисляет победителю очки', () => {
  const game = FreeParty.createGame();
  FreeParty.startDuel(game, () => 0.5);
  game.duel.hp.player2 = 1;
  game.duel.chambers.player1 = ['хлопушка'];
  FreeParty.shoot(game);
  assert.equal(game.duel.gameOver, true);
  assert.equal(game.duel.winner, 1);
  assert.equal(game.scores.player1, 100);
  FreeParty.shoot(game);
  assert.equal(game.scores.player1, 100);
});

test('перезарядка расходует заряд и передаёт ход', () => {
  const game = FreeParty.createGame();
  FreeParty.startDuel(game, () => 0.5);
  const oldReloads = game.duel.reloads.player1;
  FreeParty.reload(game, () => 0.5);
  assert.equal(game.duel.reloads.player1, oldReloads - 1);
  assert.equal(game.duel.currentPlayer, 2);
});

test('вода не наносит урон, но передаёт ход', () => {
  const game = FreeParty.createGame();
  FreeParty.startDuel(game, () => 0.5);
  game.duel.chambers.player1 = ['вода'];
  FreeParty.shoot(game);
  assert.equal(game.duel.hp.player2, 3);
  assert.equal(game.duel.currentPlayer, 2);
});

test('битовая дуэль наносит урон и начисляет победу', () => {
  const game = FreeParty.createGame();
  FreeParty.startBatDuel(game);
  game.duel.hp.player2 = 1;
  FreeParty.batAttack(game, () => 0.1);
  assert.equal(game.duel.gameOver, true);
  assert.equal(game.duel.winner, 1);
  assert.equal(game.scores.player1, 100);
});

test('защита битой отбивает удар и имеет ограниченный заряд', () => {
  const game = FreeParty.createGame();
  FreeParty.startBatDuel(game);
  FreeParty.batDefend(game);
  assert.equal(game.duel.guards.player1, 1);
  assert.equal(game.duel.currentPlayer, 2);
  FreeParty.batAttack(game, () => 0.1);
  assert.equal(game.duel.hp.player1, 5);
  assert.equal(game.duel.block.player1, false);
});

test('стрельба не перезаряжает непустой магазин', () => {
  const game = FreeParty.createGame();
  FreeParty.startShootingDuel(game);
  FreeParty.reload(game);
  assert.equal(game.duel.ammo.player1, 3);
  assert.equal(game.duel.currentPlayer, 1);
  game.duel.ammo.player1 = 0;
  FreeParty.reload(game);
  assert.equal(game.duel.ammo.player1, 3);
  assert.equal(game.duel.currentPlayer, 2);
});

test('защита битой не позволяет бесконечно пропускать ход', () => {
  const game = FreeParty.createGame();
  FreeParty.startBatDuel(game);
  FreeParty.batDefend(game);
  FreeParty.batDefend(game);
  FreeParty.batDefend(game);
  FreeParty.batDefend(game);
  const currentPlayer = game.duel.currentPlayer;
  FreeParty.batDefend(game);
  assert.equal(game.duel.currentPlayer, currentPlayer);
  assert.equal(game.duel.guards.player1, 0);
  assert.match(game.duel.message, /Защита истощена/);
});

test('дуэли завершаются даже при постоянных промахах', () => {
  const batGame = FreeParty.createGame();
  FreeParty.startBatDuel(batGame);
  for (let step = 0; step < 200 && !batGame.duel.gameOver; step += 1) {
    FreeParty.batAttack(batGame, () => 0.99);
  }
  assert.equal(batGame.duel.gameOver, true);

  const shootingGame = FreeParty.createGame();
  FreeParty.startShootingDuel(shootingGame);
  for (let step = 0; step < 300 && !shootingGame.duel.gameOver; step += 1) {
    if (shootingGame.duel.ammo[shootingGame.duel.currentPlayer === 1 ? 'player1' : 'player2'] === 0) {
      FreeParty.reload(shootingGame);
    } else {
      FreeParty.shoot(shootingGame, () => 0.99);
    }
  }
  assert.equal(shootingGame.duel.gameOver, true);
});

test('игровые локации определяются рядом с игроком', () => {
  const game = FreeParty.createGame();
  const location = game.locations.find((item) => item.id === 'durak');
  game.player.x = location.x;
  game.player.y = location.y;
  FreeParty.updateNearby(game);
  assert.equal(game.locations[game.nearbyLocationIndex].id, 'durak');
});

test('колесо эмоций передаёт выбранное действие и анимацию', () => {
  const game = FreeParty.createGame();
  FreeParty.performInteraction(game, 0, 'emote', 'dance');
  assert.equal(game.npcs[0].emotion, 'танцует');
  assert.equal(game.lastInteraction.emotion, 'dance');
  assert.equal(game.lastInteraction.actor, 'player');
});
