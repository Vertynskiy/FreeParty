(() => {
  const logic = window.FreeParty;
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
    interactionPanel: document.getElementById('interaction-panel'),
    interactionTitle: document.getElementById('interaction-title'),
    closeInteraction: document.getElementById('close-interaction'),
    startDuel: document.getElementById('start-duel'),
    duelPanel: document.getElementById('duel-panel'),
    duelStatus: document.getElementById('duel-status'),
    duelMessage: document.getElementById('duel-message'),
    shoot: document.getElementById('shoot'),
    reload: document.getElementById('reload'),
    rematch: document.getElementById('rematch'),
    exitDuel: document.getElementById('exit-duel')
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

  function updateScore() {
    ui.score.textContent = `Очки  Игрок 1: ${game.scores.player1} | Игрок 2: ${game.scores.player2}\nПобеды  Игрок 1: ${game.wins.player1} | Игрок 2: ${game.wins.player2}`;
  }

  function updateMessage() {
    ui.message.textContent = game.message;
  }

  function updatePrompt() {
    const npc = game.npcs[game.nearbyIndex];
    if (game.duel || interactionOpen) {
      ui.prompt.textContent = '';
    } else if (npc) {
      ui.prompt.textContent = `Рядом: ${npc.name} — E`;
    } else {
      ui.prompt.textContent = 'Подойдите к NPC и нажмите E';
    }
  }

  function openInteraction() {
    if (game.duel || game.nearbyIndex < 0) {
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
    if (!interactionOpen || game.duel) {
      return;
    }
    logic.performInteraction(game, game.nearbyIndex, action);
    closeInteraction();
    updateMessage();
  }

  function updateDuel() {
    const duel = game.duel;
    ui.duelPanel.hidden = !duel;
    ui.startDuel.disabled = Boolean(duel);
    if (!duel) {
      return;
    }
    const turn = duel.gameOver ? `Победитель: ${logic.playerName(duel.winner)}` : `Ход: ${logic.playerName(duel.currentPlayer)}`;
    ui.duelStatus.textContent = `${turn}\nHP  Игрок 1: ${duel.hp.player1} | Игрок 2: ${duel.hp.player2}\nПерезарядки  Игрок 1: ${duel.reloads.player1} | Игрок 2: ${duel.reloads.player2}`;
    ui.duelMessage.textContent = duel.message;
    ui.shoot.disabled = duel.gameOver;
    ui.reload.disabled = duel.gameOver;
    ui.rematch.hidden = !duel.gameOver;
    updateScore();
  }

  function startDuel() {
    closeInteraction();
    logic.startDuel(game);
    updateDuel();
  }

  function shoot() {
    if (!game.duel) {
      return;
    }
    logic.shoot(game);
    updateDuel();
  }

  function reload() {
    if (!game.duel) {
      return;
    }
    logic.reload(game);
    updateDuel();
  }

  function exitDuel() {
    game.duel = null;
    game.message = 'Возвращение в мир. F — новая дуэль.';
    updateDuel();
    updateMessage();
    updatePrompt();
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
    if (!game.duel && !interactionOpen) {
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
  ui.closeInteraction.addEventListener('click', closeInteraction);
  ui.startDuel.addEventListener('click', startDuel);
  ui.shoot.addEventListener('click', shoot);
  ui.reload.addEventListener('click', reload);
  ui.rematch.addEventListener('click', startDuel);
  ui.exitDuel.addEventListener('click', exitDuel);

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
      if (game.duel) {
        exitDuel();
      } else if (interactionOpen) {
        closeInteraction();
      }
      return;
    }
    if (game.duel) {
      if (key === '1') {
        if (game.duel.gameOver) {
          startDuel();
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

  updateScore();
  updateMessage();
  updateDuel();
  updatePrompt();
  requestAnimationFrame(frame);
})();
