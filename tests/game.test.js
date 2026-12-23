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
  assert.equal(game.player.x, FreeParty.WORLD_WIDTH - 20);
  assert.equal(game.player.y, FreeParty.WORLD_HEIGHT - 20);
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

test('победа даёт 100 очков и не начисляется повторно', () => {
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
