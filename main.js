(() => {
  const logic = window.FreeParty;
  const cards = window.FreePartyCards;
  const canvas = document.getElementById('game');
  const context = canvas.getContext('2d');
  const game = logic.createGame();
  const keys = new Set();
  let interactionOpen = false;
  let previousTime = null;

  const ui = {
    score: document.getElementById('score'),
    message: document.getElementById('message'),
    prompt: document.getElementById('prompt'),
    interact: document.getElementById('interact'),
    interactionPanel: document.getElementById('interaction-panel'),
    interactionTitle: document.getElementById('interaction-title'),
    closeInteraction: document.getElementById('close-interaction'),
    startUno: document.getElementById('start-uno'),
    startDurak: document.getElementById('start-durak'),
    startShooting: document.getElementById('start-shooting'),
    startDuel: document.getElementById('start-duel'),
    duelPanel: document.getElementById('duel-panel'),
    duelTitle: document.getElementById('duel-title'),
    duelDescription: document.getElementById('duel-description'),
    duelStatus: document.getElementById('duel-status'),
    duelMessage: document.getElementById('duel-message'),
    shoot: document.getElementById('shoot'),
    reload: document.getElementById('reload'),
    rematch: document.getElementById('rematch'),
    exitDuel: document.getElementById('exit-duel'),
    cardPanel: document.getElementById('card-panel'),
    cardTitle: document.getElementById('card-title'),
    cardDescription: document.getElementById('card-description'),
    cardStatus: document.getElementById('card-status'),
    cardMessage: document.getElementById('card-message'),
    cardHand: document.getElementById('card-hand'),
    cardDraw: document.getElementById('card-draw'),
    cardTake: document.getElementById('card-take'),
    cardRestart: document.getElementById('card-restart'),
    exitCard: document.getElementById('exit-card')
  };

  const buildings = [
    { x: 70, y: 60, width: 150, height: 85, color: '#8c5948' },
    { x: 730, y: 55, width: 160, height: 90, color: '#71628c' },
    { x: 70, y: 390, width: 150, height: 90, color: '#996b43' },
    { x: 730, y: 390, width: 160, height: 90, color: '#527a6c' }
  ];
  const trees = [
    { x: 55, y: 260 },
    { x: 220, y: 75 },
    { x: 220, y: 290 },
    { x: 600, y: 75 },
    { x: 900, y: 250 },
    { x: 570, y: 465 },
    { x: 900, y: 465 }
  ];

  function isGameActive() {
    return Boolean(game.duel || game.cardGame);
  }

  function updateScore() {
    ui.score.textContent = `Очки  Игрок 1: ${game.scores.player1} | Игрок 2: ${game.scores.player2}\nПобеды  Игрок 1: ${game.wins.player1} | Игрок 2: ${game.wins.player2}`;
  }

  function updateMessage() {
    if (game.cardGame) {
      ui.message.textContent = game.cardGame.message;
    } else if (game.duel) {
      ui.message.textContent = game.duel.message;
    } else {
      ui.message.textContent = game.message;
    }
  }

  function updatePrompt() {
    const npc = game.npcs[game.nearbyIndex];
    ui.interact.disabled = isGameActive() || interactionOpen || !npc;
    ui.interact.textContent = npc ? `Взаимодействие: ${npc.name}` : 'Подойдите к NPC';
    if (isGameActive() || interactionOpen) {
      ui.prompt.textContent = '';
    } else if (npc) {
      ui.prompt.textContent = `Рядом: ${npc.name} — E или кнопка ниже`;
    } else {
      ui.prompt.textContent = 'Подойдите к NPC и нажмите E или кнопку взаимодействия';
    }
  }

  function openInteraction() {
    if (isGameActive() || game.nearbyIndex < 0) {
      return;
    }
    interactionOpen = true;
    ui.interactionTitle.textContent = `Взаимодействие: ${game.npcs[game.nearbyIndex].name}`;
    ui.interactionPanel.hidden = false;
    updatePrompt();
  }

  function closeInteraction() {
    interactionOpen = false;
    ui.interactionPanel.hidden = true;
    updatePrompt();
  }

  function chooseInteraction(action) {
    if (!interactionOpen || isGameActive()) {
      return;
    }
    logic.performInteraction(game, game.nearbyIndex, action);
    closeInteraction();
    updateMessage();
  }

  function updateDuel() {
    const duel = game.duel;
    ui.duelPanel.hidden = !duel;
    if (!duel) {
      return;
    }
    const shooting = duel.mode === 'shooting';
    ui.duelTitle.textContent = shooting ? 'Дуэль на стрельбу — пародия' : 'Русская рулетка — пародия';
    ui.duelDescription.textContent = shooting
      ? '3 HP, 3 патрона. Попадание — 70%. Перезарядка доступна по необходимости.'
      : '6 патронов: 2 хлопушки, 1 лягушка, 3 воды. Выстрел по сопернику наносит урон, вода не наносит урона.';
    const turn = duel.gameOver ? `Победитель: ${logic.playerName(duel.winner)}` : `Ход: ${logic.playerName(duel.currentPlayer)}`;
    const resources = shooting
      ? `Патроны  Игрок 1: ${duel.ammo.player1} | Игрок 2: ${duel.ammo.player2}`
      : `Перезарядки  Игрок 1: ${duel.reloads.player1} | Игрок 2: ${duel.reloads.player2}`;
    ui.duelStatus.textContent = `${turn}\nHP  Игрок 1: ${duel.hp.player1} | Игрок 2: ${duel.hp.player2}\n${resources}`;
    ui.duelMessage.textContent = duel.message;
    ui.shoot.disabled = duel.gameOver;
    ui.reload.disabled = duel.gameOver;
    ui.rematch.hidden = !duel.gameOver;
    updateScore();
  }

  function makeCardButton(label, disabled, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'card-button';
    button.textContent = label;
    button.disabled = disabled;
    button.addEventListener('click', onClick);
    return button;
  }

  function updateUno() {
    const cardGame = game.cardGame;
    ui.cardTitle.textContent = 'Уно — упрощённая версия';
    ui.cardDescription.textContent = 'Кладите карту того же цвета или номера. Если подходящей карты нет — возьмите одну. Побеждает первый без карт; если колода и сброс закончились — меньше карт.';
    const turn = cardGame.gameOver ? 'Игра окончена' : `Ход: ${cardGame.current === 'player' ? 'ваш' : 'бота'}`;
    ui.cardStatus.textContent = `Ваших карт: ${cardGame.hands.player.length} | У бота: ${cardGame.hands.bot.length}\nНа столе: ${cards.unoCardLabel(cardGame.discard)}\n${turn}`;
    ui.cardMessage.textContent = cardGame.message;
    ui.cardHand.replaceChildren();
    cardGame.hands.player.forEach((card, index) => {
      const playable = cards.isUnoPlayable(card, cardGame.discard);
      const disabled = cardGame.gameOver || cardGame.current !== 'player' || !playable;
      ui.cardHand.append(makeCardButton(cards.unoCardLabel(card), disabled, () => playUno(index)));
    });
    ui.cardDraw.hidden = false;
    ui.cardDraw.disabled = cardGame.gameOver || cardGame.current !== 'player' || cards.hasUnoPlayable(cardGame, 'player');
    ui.cardTake.hidden = true;
    ui.cardRestart.hidden = !cardGame.gameOver;
  }

  function updateDurak() {
    const cardGame = game.cardGame;
    const canAttack = cardGame.attacker === 'player' && !cardGame.attackCard && !cardGame.gameOver;
    const canDefend = cardGame.defender === 'player' && Boolean(cardGame.attackCard) && !cardGame.gameOver;
    const turn = cardGame.gameOver
      ? cardGame.winner === 'draw' ? 'Ничья' : `Победитель: ${cardGame.winner === 'player' ? 'вы' : 'бот'}`
      : canDefend ? 'Ваша защита' : canAttack ? 'Ваша атака' : 'Ход бота';
    const attack = cardGame.attackCard ? `Атакующая карта: ${cards.durakCardLabel(cardGame.attackCard)}` : 'Атакующей карты нет';
    ui.cardTitle.textContent = 'Дурак — быстрый раунд';
    ui.cardDescription.textContent = '6 раундов: атака и защита тем же номером или козырем. Можно взять атаку. Если карты закончились раньше — победа; после 6 раундов побеждает меньше карт.';
    ui.cardStatus.textContent = `Раунд: ${Math.min(cardGame.round, cardGame.maxRounds)}/${cardGame.maxRounds}\nКозырь: ${cards.durakSuitLabel(cardGame.trump)}\nВаших карт: ${cardGame.hands.player.length} | У бота: ${cardGame.hands.bot.length}\n${attack}\n${turn}`;
    ui.cardMessage.textContent = cardGame.message;
    ui.cardHand.replaceChildren();
    cardGame.hands.player.forEach((card, index) => {
      const validDefense = canDefend && cards.isDurakDefense(card, cardGame.attackCard, cardGame.trump);
      const disabled = cardGame.gameOver || (!canAttack && !validDefense);
      ui.cardHand.append(makeCardButton(cards.durakCardLabel(card), disabled, () => chooseDurakCard(index)));
    });
    ui.cardDraw.hidden = true;
    ui.cardTake.hidden = !canDefend;
    ui.cardRestart.hidden = !cardGame.gameOver;
  }

  function updateCardGame() {
    const cardGame = game.cardGame;
    ui.cardPanel.hidden = !cardGame;
    if (!cardGame) {
      return;
    }
    if (cardGame.type === 'uno') {
      updateUno();
    } else {
      updateDurak();
    }
    updateScore();
  }

  function startUno() {
    closeInteraction();
    cards.startUno(game);
    updateAll();
  }

  function startDurak() {
    closeInteraction();
    cards.startDurak(game);
    updateAll();
  }

  function startShooting() {
    closeInteraction();
    logic.startShootingDuel(game);
    updateAll();
  }

  function startDuel() {
    closeInteraction();
    logic.startDuel(game);
    updateAll();
  }

  function exitActiveGame() {
    game.duel = null;
    game.cardGame = null;
    game.message = 'Возвращение в мир. Выберите игру или гуляйте дальше.';
    updateAll();
  }

  function updateAll() {
    updateScore();
    updateMessage();
    updatePrompt();
    updateDuel();
    updateCardGame();
  }

  function playUno(index) {
    if (!game.cardGame || game.cardGame.type !== 'uno') {
      return;
    }
    cards.playUnoCard(game, index);
    if (!game.cardGame.gameOver && game.cardGame.current === 'bot') {
      cards.runUnoBotTurn(game);
    }
    updateAll();
  }

  function drawUno() {
    if (!game.cardGame || game.cardGame.type !== 'uno') {
      return;
    }
    cards.drawUnoCard(game);
    if (!game.cardGame.gameOver && game.cardGame.current === 'bot') {
      cards.runUnoBotTurn(game);
    }
    updateAll();
  }

  function chooseDurakCard(index) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'durak' || cardGame.gameOver) {
      return;
    }
    if (cardGame.defender === 'player' && cardGame.attackCard) {
      cards.durakDefend(game, index);
    } else {
      cards.durakAttack(game, index);
    }
    if (!cardGame.gameOver) {
      cards.runDurakBot(game);
    }
    updateAll();
  }

  function takeDurak() {
    if (!game.cardGame || game.cardGame.type !== 'durak') {
      return;
    }
    cards.durakTake(game);
    if (!game.cardGame.gameOver) {
      cards.runDurakBot(game);
    }
    updateAll();
  }

  function restartCardGame() {
    if (!game.cardGame) {
      return;
    }
    if (game.cardGame.type === 'uno') {
      startUno();
    } else {
      startDurak();
    }
  }

  function shoot() {
    if (!game.duel) {
      return;
    }
    logic.shoot(game);
    updateAll();
  }

  function reload() {
    if (!game.duel) {
      return;
    }
    logic.reload(game);
    updateAll();
  }

  function rematch() {
    if (!game.duel) {
      return;
    }
    if (game.duel.mode === 'shooting') {
      startShooting();
    } else {
      startDuel();
    }
  }

  function drawWorld() {
    context.fillStyle = '#14251d';
    context.fillRect(0, 0, logic.WORLD_WIDTH, logic.WORLD_HEIGHT);
    context.fillStyle = '#315c46';
    context.fillRect(20, 20, logic.WORLD_WIDTH - 40, logic.WORLD_HEIGHT - 40);
    context.fillStyle = '#7a6a4d';
    context.fillRect(logic.WORLD_WIDTH / 2 - 50, 20, 100, logic.WORLD_HEIGHT - 40);
    context.fillRect(20, logic.WORLD_HEIGHT / 2 - 40, logic.WORLD_WIDTH - 40, 80);
    context.fillStyle = '#3b82b6';
    context.beginPath();
    context.arc(800, 270, 65, 0, Math.PI * 2);
    context.fill();
    buildings.forEach((building) => {
      context.fillStyle = building.color;
      context.fillRect(building.x, building.y, building.width, building.height);
      context.strokeStyle = '#d6a86c';
      context.lineWidth = 3;
      context.strokeRect(building.x, building.y, building.width, building.height);
      context.fillStyle = '#ffffff';
      context.font = '16px sans-serif';
      context.textAlign = 'center';
      context.fillText('Дом', building.x + building.width / 2, building.y + 28);
    });
    trees.forEach((tree) => {
      context.fillStyle = '#593d28';
      context.fillRect(tree.x - 5, tree.y, 10, 24);
      context.fillStyle = '#267a40';
      context.beginPath();
      context.arc(tree.x, tree.y, 28, 0, Math.PI * 2);
      context.fill();
    });
    game.npcs.forEach((npc, index) => {
      if (index === game.nearbyIndex) {
        context.strokeStyle = '#ffe58a';
        context.lineWidth = 4;
        context.beginPath();
        context.arc(npc.x, npc.y, 34, 0, Math.PI * 2);
        context.stroke();
      }
      context.fillStyle = npc.color;
      context.beginPath();
      context.arc(npc.x, npc.y, 22, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.textAlign = 'center';
      context.font = '16px sans-serif';
      context.fillText(npc.name, npc.x, npc.y - 36);
      context.font = '12px sans-serif';
      context.fillText(npc.emotion, npc.x, npc.y + 42);
    });
    context.fillStyle = '#4d9fff';
    context.beginPath();
    context.arc(game.player.x, game.player.y, 24, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#ffffff';
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = '#ffffff';
    context.font = '16px sans-serif';
    context.textAlign = 'center';
    context.fillText('Вы', game.player.x, game.player.y - 36);
  }

  function frame(time) {
    const delta = previousTime === null ? 0 : Math.min((time - previousTime) / 1000, 0.05);
    previousTime = time;
    if (!isGameActive() && !interactionOpen) {
      let dx = 0;
      let dy = 0;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      const length = Math.hypot(dx, dy);
      if (length > 0) {
        logic.movePlayer(game, (dx / length) * 220 * delta, (dy / length) * 220 * delta);
      }
    }
    logic.updateNearby(game);
    drawWorld();
    updatePrompt();
    requestAnimationFrame(frame);
  }

  document.querySelectorAll('[data-action]').forEach((button) => {
    button.addEventListener('click', () => chooseInteraction(button.dataset.action));
  });
  document.querySelectorAll('[data-move]').forEach((button) => {
    const direction = button.dataset.move;
    const key = { up: 'w', down: 's', left: 'a', right: 'd' }[direction];
    const delta = { up: [0, -24], down: [0, 24], left: [-24, 0], right: [24, 0] }[direction];
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (isGameActive() || interactionOpen) {
        return;
      }
      keys.add(key);
      logic.movePlayer(game, delta[0], delta[1]);
      updatePrompt();
    });
    const release = () => keys.delete(key);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointerleave', release);
    button.addEventListener('pointercancel', release);
  });
  ui.interact.addEventListener('click', openInteraction);
  ui.closeInteraction.addEventListener('click', closeInteraction);
  ui.startUno.addEventListener('click', startUno);
  ui.startDurak.addEventListener('click', startDurak);
  ui.startShooting.addEventListener('click', startShooting);
  ui.startDuel.addEventListener('click', startDuel);
  ui.shoot.addEventListener('click', shoot);
  ui.reload.addEventListener('click', reload);
  ui.rematch.addEventListener('click', rematch);
  ui.exitDuel.addEventListener('click', exitActiveGame);
  ui.cardDraw.addEventListener('click', drawUno);
  ui.cardTake.addEventListener('click', takeDurak);
  ui.cardRestart.addEventListener('click', restartCardGame);
  ui.exitCard.addEventListener('click', exitActiveGame);

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'e', 'f', '1', '2', '3', 'escape'].includes(key)) {
      event.preventDefault();
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      keys.add(key);
    }
    if (event.repeat) {
      return;
    }
    if (key === 'escape') {
      if (isGameActive()) {
        exitActiveGame();
      } else if (interactionOpen) {
        closeInteraction();
      }
      return;
    }
    if (game.cardGame) {
      return;
    }
    if (game.duel) {
      if (key === '1') {
        if (game.duel.gameOver) {
          rematch();
        } else {
          shoot();
        }
      } else if (key === '2') {
        reload();
      }
      return;
    }
    if (interactionOpen) {
      if (key === '1') chooseInteraction('kiss');
      if (key === '2') chooseInteraction('kick');
      if (key === '3') chooseInteraction('emote');
      return;
    }
    if (key === 'e') {
      openInteraction();
    } else if (key === 'f') {
      startDuel();
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  updateAll();
  requestAnimationFrame(frame);
})();
