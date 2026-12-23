(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.FreeParty = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const WORLD_WIDTH = 960;
  const WORLD_HEIGHT = 540;
  const NPC_RADIUS = 70;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function createGame() {
    return {
      player: { x: 480, y: 270 },
      npcs: [
        { name: 'Маша', x: 280, y: 150, color: '#f27595', emotion: 'нейтральная', affection: 0, feminine: true },
        { name: 'Петя', x: 680, y: 180, color: '#739df2', emotion: 'нейтральный', affection: 0, feminine: false },
        { name: 'Лиса', x: 330, y: 390, color: '#f2a651', emotion: 'нейтральная', affection: 0, feminine: true },
        { name: 'Робот', x: 740, y: 390, color: '#8dd6a5', emotion: 'нейтральный', affection: 0, feminine: false }
      ],
      nearbyIndex: -1,
      message: 'Добро пожаловать в FreeParty! Гуляйте и общайтесь с NPC.',
      scores: { player1: 0, player2: 0 },
      wins: { player1: 0, player2: 0 },
      duel: null,
      cardGame: null
    };
  }

  function updateNearby(game) {
    let nearest = -1;
    let nearestDistance = NPC_RADIUS;
    game.npcs.forEach((npc, index) => {
      const distance = Math.hypot(game.player.x - npc.x, game.player.y - npc.y);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = index;
      }
    });
    game.nearbyIndex = nearest;
    return nearest;
  }

  function movePlayer(game, dx, dy) {
    game.player.x = clamp(game.player.x + dx, 20, WORLD_WIDTH - 20);
    game.player.y = clamp(game.player.y + dy, 20, WORLD_HEIGHT - 20);
    updateNearby(game);
    return game;
  }

  function performInteraction(game, index, action) {
    const npc = game.npcs[index];
    if (!npc) {
      return '';
    }
    if (action === 'kiss') {
      npc.affection += 5;
      npc.emotion = npc.feminine ? 'влюблённая' : 'влюблённый';
      game.message = `${npc.name} улыбается. Дружба +5`;
    } else if (action === 'kick') {
      npc.affection -= 10;
      npc.emotion = 'в шоке';
      const dx = npc.x - game.player.x;
      const dy = npc.y - game.player.y;
      const length = Math.hypot(dx, dy) || 1;
      npc.x = clamp(npc.x + (dx / length) * 35, 20, WORLD_WIDTH - 20);
      npc.y = clamp(npc.y + (dy / length) * 35, 20, WORLD_HEIGHT - 20);
      game.message = `${npc.name} отскочил(-а). Дружба -10`;
    } else if (action === 'emote') {
      const emotions = ['весёлая', 'грустная', 'удивлённая'];
      const current = emotions.indexOf(npc.emotion);
      npc.emotion = emotions[(current + 1) % emotions.length];
      game.message = `${npc.name} показывает эмоцию: ${npc.emotion}`;
    } else {
      return '';
    }
    updateNearby(game);
    return game.message;
  }

  function playerKey(player) {
    return player === 1 ? 'player1' : 'player2';
  }

  function playerName(player) {
    return player === 1 ? 'Игрок 1' : 'Игрок 2';
  }

  function awardWin(game, player) {
    if (player !== 1 && player !== 2) {
      return;
    }
    const key = playerKey(player);
    game.scores[key] += 100;
    game.wins[key] += 1;
  }

  function makeChambers(random) {
    const chambers = ['хлопушка', 'хлопушка', 'лягушка', 'вода', 'вода', 'вода'];
    for (let i = chambers.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [chambers[i], chambers[j]] = [chambers[j], chambers[i]];
    }
    return chambers;
  }

  function startDuel(game, random = Math.random) {
    game.cardGame = null;
    game.duel = {
      mode: 'roulette',
      currentPlayer: 1,
      hp: { player1: 3, player2: 3 },
      reloads: { player1: 2, player2: 2 },
      chambers: {
        player1: makeChambers(random),
        player2: makeChambers(random)
      },
      gameOver: false,
      winner: null,
      message: 'Начинает Игрок 1'
    };
    return game.duel;
  }

  function startShootingDuel(game) {
    game.cardGame = null;
    game.duel = {
      mode: 'shooting',
      currentPlayer: 1,
      hp: { player1: 3, player2: 3 },
      ammo: { player1: 3, player2: 3 },
      gameOver: false,
      winner: null,
      message: 'Начинает Игрок 1'
    };
    return game.duel;
  }

  function finishDuel(game, duel, winner) {
    duel.gameOver = true;
    duel.winner = winner;
    duel.message = `${playerName(winner)} победил! +100 очков.`;
    awardWin(game, winner);
  }

  function shootAtTarget(game, random) {
    const duel = game.duel;
    const shooter = duel.currentPlayer;
    const target = shooter === 1 ? 2 : 1;
    const shooterKey = playerKey(shooter);
    const targetKey = playerKey(target);
    if (duel.ammo[shooterKey] <= 0) {
      duel.message = 'Патроны закончились — перезарядите.';
      return duel.message;
    }
    duel.ammo[shooterKey] -= 1;
    const hit = random() < 0.7;
    const damage = hit ? 1 : 0;
    duel.hp[targetKey] = Math.max(0, duel.hp[targetKey] - damage);
    duel.message = `${playerName(shooter)} выстрелил: ${hit ? 'попадание' : 'промах'}. ${playerName(target)} получает ${damage} урона.`;
    if (duel.hp[targetKey] === 0) {
      finishDuel(game, duel, shooter);
    } else {
      duel.currentPlayer = target;
      duel.message += ` Ход: ${playerName(target)}.`;
    }
    return duel.message;
  }

  function shoot(game, random = Math.random) {
    const duel = game.duel;
    if (!duel || duel.gameOver) {
      return '';
    }
    if (duel.mode === 'shooting') {
      return shootAtTarget(game, random);
    }
    const shooter = duel.currentPlayer;
    const target = shooter === 1 ? 2 : 1;
    const shooterKey = playerKey(shooter);
    const targetKey = playerKey(target);
    if (duel.chambers[shooterKey].length === 0) {
      duel.chambers[shooterKey] = makeChambers(random);
      duel.message = 'Барабан пуст — автоматическая перезарядка. ';
    } else {
      duel.message = '';
    }
    const item = duel.chambers[shooterKey].shift();
    const damage = item === 'хлопушка' ? 1 : item === 'лягушка' ? 2 : 0;
    duel.hp[targetKey] = Math.max(0, duel.hp[targetKey] - damage);
    duel.message += `${playerName(shooter)} выстрелил: ${item}. ${playerName(target)} получает ${damage} урона.`;
    if (duel.hp[targetKey] === 0) {
      finishDuel(game, duel, shooter);
    } else {
      duel.currentPlayer = target;
      duel.message += ` Ход: ${playerName(target)}.`;
    }
    return duel.message;
  }

  function reloadShooting(game) {
    const duel = game.duel;
    const player = duel.currentPlayer;
    const key = playerKey(player);
    duel.ammo[key] = 3;
    duel.message = `${playerName(player)} перезарядил патроны.`;
    duel.currentPlayer = player === 1 ? 2 : 1;
    duel.message += ` Ход: ${playerName(duel.currentPlayer)}.`;
    return duel.message;
  }

  function reload(game, random = Math.random) {
    const duel = game.duel;
    if (!duel || duel.gameOver) {
      return '';
    }
    if (duel.mode === 'shooting') {
      return reloadShooting(game);
    }
    const player = duel.currentPlayer;
    const key = playerKey(player);
    if (duel.reloads[key] <= 0) {
      duel.message = 'Перезарядок нет — выстрелите!';
      return duel.message;
    }
    duel.reloads[key] -= 1;
    duel.chambers[key] = makeChambers(random);
    duel.message = `${playerName(player)} перезарядил барабан. Осталось перезарядок: ${duel.reloads[key]}.`;
    duel.currentPlayer = player === 1 ? 2 : 1;
    duel.message += ` Ход: ${playerName(duel.currentPlayer)}.`;
    return duel.message;
  }

  return {
    WORLD_WIDTH,
    WORLD_HEIGHT,
    createGame,
    movePlayer,
    updateNearby,
    performInteraction,
    startDuel,
    startShootingDuel,
    shoot,
    reload,
    awardWin,
    playerName
  };
});
