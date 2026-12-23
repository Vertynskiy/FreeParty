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
  const NPC_RADIUS = 78;
  const BAT_MAX_HP = 5;
  const DUEL_SUDDEN_DEATH_TURNS = 30;
  const EMOTION_LABELS = { dance: 'танцует', wave: 'помахивает', laugh: 'смеётся', sad: 'грустит', surprise: 'удивляется' };
  const LOCATIONS = [
    { id: 'uno', name: 'Игровой зал', x: 815, y: 225, radius: 70, icon: '🃏' },
    { id: 'durak', name: 'Бар «Дурак»', x: 140, y: 465, radius: 70, icon: '♠️' },
    { id: 'shooting', name: 'Тир', x: 815, y: 465, radius: 70, icon: '🎯' },
    { id: 'roulette', name: 'Рулетка', x: 480, y: 440, radius: 65, icon: '🎡' },
    { id: 'bat', name: 'Арена', x: 650, y: 440, radius: 60, icon: '🏏' }
  ];

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function createGame() {
    return {
      player: { x: 480, y: 290, direction: 'down', moving: false },
      npcs: [
        { name: 'Маша', x: 260, y: 155, color: '#ff6b9d', skin: '#ffd1b3', hair: '#5b3a29', shirt: '#ff6b9d', pants: '#7154b8', emotion: 'нейтральная', affection: 0, feminine: true },
        { name: 'Петя', x: 700, y: 170, color: '#4d96ff', skin: '#e7b58c', hair: '#26344d', shirt: '#4d96ff', pants: '#285a9e', emotion: 'нейтральный', affection: 0, feminine: false },
        { name: 'Лиса', x: 300, y: 390, color: '#ff9f43', skin: '#ffd1b3', hair: '#b85c28', shirt: '#ff9f43', pants: '#397d54', emotion: 'нейтральная', affection: 0, feminine: true },
        { name: 'Робот', x: 730, y: 390, color: '#20c997', skin: '#b8f5d8', hair: '#52b788', shirt: '#20c997', pants: '#287a6d', emotion: 'нейтральный', affection: 0, feminine: false }
      ],
      nearbyIndex: -1,
      nearbyLocationIndex: -1,
      locations: LOCATIONS.map((location) => ({ ...location })),
      activeLocation: null,
      message: 'Добро пожаловать в FreeParty! Гуляйте, общайтесь и играйте.',
      scores: { player1: 0, player2: 0 },
      wins: { player1: 0, player2: 0 },
      duel: null,
      cardGame: null,
      lastInteraction: null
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
    let nearestLocation = -1;
    let nearestLocationDistance = Infinity;
    game.locations.forEach((location, index) => {
      const distance = Math.hypot(game.player.x - location.x, game.player.y - location.y);
      if (distance < location.radius && distance < nearestLocationDistance) {
        nearestLocationDistance = distance;
        nearestLocation = index;
      }
    });
    game.nearbyLocationIndex = nearestLocation;
    return nearest;
  }

  function movePlayer(game, dx, dy) {
    game.player.x = clamp(game.player.x + dx, 24, WORLD_WIDTH - 24);
    game.player.y = clamp(game.player.y + dy, 32, WORLD_HEIGHT - 24);
    if (Math.abs(dx) > Math.abs(dy)) {
      game.player.direction = dx < 0 ? 'left' : 'right';
    } else if (dy !== 0) {
      game.player.direction = dy < 0 ? 'up' : 'down';
    }
    updateNearby(game);
    return game;
  }

  function performInteraction(game, index, action, emotion) {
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
      npc.x = clamp(npc.x + (dx / length) * 35, 24, WORLD_WIDTH - 24);
      npc.y = clamp(npc.y + (dy / length) * 35, 32, WORLD_HEIGHT - 24);
      game.message = `${npc.name} отскочил(-а). Дружба -10`;
    } else if (action === 'emote') {
      if (emotion && EMOTION_LABELS[emotion]) {
        npc.emotion = EMOTION_LABELS[emotion];
        game.message = `${npc.name} ${EMOTION_LABELS[emotion]}.`;
      } else {
        const emotions = ['весёлая', 'грустная', 'удивлённая'];
        const current = emotions.indexOf(npc.emotion);
        npc.emotion = emotions[(current + 1) % emotions.length];
        game.message = `${npc.name} показывает эмоцию: ${npc.emotion}`;
      }
    } else if (action === 'bat') {
      npc.affection -= 15;
      npc.emotion = 'в шоке';
      game.message = `${npc.name} получает мультяшный удар битой. Пародия!`;
    } else {
      return '';
    }
    game.lastInteraction = { action, index, emotion, actor: 'player' };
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
    game.activeLocation = 'roulette';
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
      lastAction: null,
      animationId: 0,
      turns: 0,
      message: 'Начинает Игрок 1'
    };
    return game.duel;
  }

  function startShootingDuel(game) {
    game.cardGame = null;
    game.activeLocation = 'shooting';
    game.duel = {
      mode: 'shooting',
      currentPlayer: 1,
      hp: { player1: 3, player2: 3 },
      ammo: { player1: 3, player2: 3 },
      gameOver: false,
      winner: null,
      lastAction: null,
      animationId: 0,
      turns: 0,
      message: 'Начинает Игрок 1'
    };
    return game.duel;
  }

  function startBatDuel(game) {
    game.cardGame = null;
    game.activeLocation = 'bat';
    game.duel = {
      mode: 'bat',
      currentPlayer: 1,
      hp: { player1: BAT_MAX_HP, player2: BAT_MAX_HP },
      block: { player1: false, player2: false },
      guards: { player1: 2, player2: 2 },
      gameOver: false,
      winner: null,
      lastAction: null,
      animationId: 0,
      turns: 0,
      message: 'Начинает Игрок 1. Атакуйте битой или встаньте в защиту.'
    };
    return game.duel;
  }

  function finishDuel(game, duel, winner) {
    if (duel.gameOver) {
      return;
    }
    duel.gameOver = true;
    duel.winner = winner;
    duel.message = `${playerName(winner)} победил! +100 очков.`;
    awardWin(game, winner);
  }

  function nextAction(duel, action) {
    duel.animationId += 1;
    duel.turns = (duel.turns || 0) + 1;
    duel.lastAction = { ...action, animationId: duel.animationId };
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
    const hit = duel.turns >= DUEL_SUDDEN_DEATH_TURNS || random() < 0.7;
    const damage = hit ? 1 : 0;
    duel.hp[targetKey] = Math.max(0, duel.hp[targetKey] - damage);
    nextAction(duel, { type: 'shot', shooter, target, hit });
    duel.message = `${playerName(shooter)} выстрелил: ${hit ? 'попадание' : 'промах'}. ${playerName(target)} получает ${damage} урона.`;
    if (duel.hp[targetKey] === 0) {
      finishDuel(game, duel, shooter);
    } else {
      duel.currentPlayer = target;
      duel.message += ` Ход: ${playerName(target)}.`;
    }
    return duel.message;
  }

  function batAttack(game, random = Math.random) {
    const duel = game.duel;
    if (!duel || duel.mode !== 'bat' || duel.gameOver) {
      return '';
    }
    const attacker = duel.currentPlayer;
    const target = attacker === 1 ? 2 : 1;
    const targetKey = playerKey(target);
    const blocked = duel.block[targetKey];
    const hit = duel.turns >= DUEL_SUDDEN_DEATH_TURNS || random() < 0.78;
    const damage = hit && !blocked ? 1 : 0;
    duel.block[targetKey] = false;
    duel.hp[targetKey] = Math.max(0, duel.hp[targetKey] - damage);
    nextAction(duel, { type: 'bat', attacker, target, hit, blocked });
    if (blocked) {
      duel.message = `${playerName(target)} отбил удар битой!`;
    } else if (hit) {
      duel.message = `${playerName(attacker)} ударил битой: попадание! ${playerName(target)} получает 1 урон.`;
    } else {
      duel.message = `${playerName(attacker)} замахнулся битой, но промахнулся.`;
    }
    if (duel.hp[targetKey] === 0) {
      finishDuel(game, duel, attacker);
    } else {
      duel.currentPlayer = target;
      duel.message += ` Ход: ${playerName(target)}.`;
    }
    return duel.message;
  }

  function batDefend(game) {
    const duel = game.duel;
    if (!duel || duel.mode !== 'bat' || duel.gameOver) {
      return '';
    }
    const player = duel.currentPlayer;
    const key = playerKey(player);
    if (duel.guards[key] <= 0) {
      duel.message = 'Защита истощена — атакуйте!';
      return duel.message;
    }
    duel.guards[key] -= 1;
    duel.block[key] = true;
    nextAction(duel, { type: 'bat-block', player });
    duel.message = `${playerName(player)} встал в защиту битой. Осталось защит: ${duel.guards[key]}.`;
    duel.currentPlayer = player === 1 ? 2 : 1;
    duel.message += ` Ход: ${playerName(duel.currentPlayer)}.`;
    return duel.message;
  }

  function shoot(game, random = Math.random) {
    const duel = game.duel;
    if (!duel || duel.gameOver) {
      return '';
    }
    if (duel.mode === 'bat') {
      return batAttack(game, random);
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
    const baseDamage = item === 'хлопушка' ? 1 : item === 'лягушка' ? 2 : 0;
    const damage = duel.turns >= DUEL_SUDDEN_DEATH_TURNS ? Math.max(1, baseDamage) : baseDamage;
    duel.hp[targetKey] = Math.max(0, duel.hp[targetKey] - damage);
    nextAction(duel, { type: 'roulette', shooter, target, item, damage });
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
    if (duel.ammo[key] > 0) {
      duel.message = 'Патроны ещё есть — стреляйте!';
      return duel.message;
    }
    duel.ammo[key] = 3;
    nextAction(duel, { type: 'reload', player });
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
    if (duel.mode === 'bat') {
      return batDefend(game);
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
    nextAction(duel, { type: 'reload', player });
    duel.message = `${playerName(player)} перезарядил барабан. Осталось перезарядок: ${duel.reloads[key]}.`;
    duel.currentPlayer = player === 1 ? 2 : 1;
    duel.message += ` Ход: ${playerName(duel.currentPlayer)}.`;
    return duel.message;
  }

  return {
    WORLD_WIDTH,
    WORLD_HEIGHT,
    BAT_MAX_HP,
    createGame,
    movePlayer,
    updateNearby,
    performInteraction,
    startDuel,
    startShootingDuel,
    startBatDuel,
    batAttack,
    batDefend,
    shoot,
    reload,
    awardWin,
    playerName
  };
});
