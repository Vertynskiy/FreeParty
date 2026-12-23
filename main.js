(() => {
  const logic = window.FreeParty;
  const cards = window.FreePartyCards;
  const unoColorNames = { red: 'красный', blue: 'синий', green: 'зелёный', yellow: 'жёлтый' };
  const canvas = document.getElementById('game');
  const world3dCanvas = document.getElementById('world-3d');
  const canvasWrap = document.querySelector('.canvas-wrap');
  const context = canvas.getContext('2d');
  const game = logic.createGame();
  const keys = new Set();
  const particles = [];
  let interactionOpen = false;
  let previousTime = null;
  let elapsed = 0;
  let pendingUnoIndex = null;
  let interactionEffectUntil = 0;
  let interactionEffectStarted = 0;
  let emotionWheelOpen = false;
  let world3D = null;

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
    startBat: document.getElementById('start-bat'),
    startShooting: document.getElementById('start-shooting'),
    startDuel: document.getElementById('start-duel'),
    duelPanel: document.getElementById('duel-panel'),
    duelTitle: document.getElementById('duel-title'),
    duelIcon: document.getElementById('duel-icon'),
    duelDescription: document.getElementById('duel-description'),
    duelPlayers: document.getElementById('duel-players'),
    duelStatus: document.getElementById('duel-status'),
    duelMessage: document.getElementById('duel-message'),
    duelEffect: document.getElementById('duel-effect'),
    shoot: document.getElementById('shoot'),
    reload: document.getElementById('reload'),
    rematch: document.getElementById('rematch'),
    exitDuel: document.getElementById('exit-duel'),
    cardPanel: document.getElementById('card-panel'),
    cardTitle: document.getElementById('card-title'),
    cardTurn: document.getElementById('card-turn'),
    cardDescription: document.getElementById('card-description'),
    deckPile: document.getElementById('deck-pile'),
    deckCount: document.getElementById('deck-count'),
    discardPile: document.getElementById('discard-pile'),
    botHand: document.getElementById('bot-hand'),
    botCount: document.getElementById('bot-count'),
    trumpPanel: document.getElementById('trump-panel'),
    trump: document.getElementById('trump'),
    cardAttacks: document.getElementById('card-attacks'),
    cardStatus: document.getElementById('card-status'),
    cardMessage: document.getElementById('card-message'),
    cardHand: document.getElementById('card-hand'),
    unoColors: document.getElementById('uno-colors'),
    cardDraw: document.getElementById('card-draw'),
    cardTake: document.getElementById('card-take'),
    cardPass: document.getElementById('card-pass'),
    cardRestart: document.getElementById('card-restart'),
    exitCard: document.getElementById('exit-card'),
    worldGameLayer: document.getElementById('world-game-layer'),
    emotionWheel: document.getElementById('emotion-wheel'),
    closeEmotionWheel: document.getElementById('close-emotion-wheel')
  };

  ui.worldGameLayer.append(ui.duelPanel, ui.cardPanel);

  const buildings = [
    { x: 65, y: 115, width: 150, height: 92, color: '#ff8fa3', roof: '#e85d75', name: 'Дом' },
    { x: 735, y: 105, width: 160, height: 98, color: '#b388ff', roof: '#7c4dff', name: 'Игры' },
    { x: 65, y: 365, width: 150, height: 92, color: '#ffca28', roof: '#ff8f00', name: 'Кафе' },
    { x: 735, y: 365, width: 160, height: 92, color: '#4dd0e1', roof: '#00838f', name: 'Мир' }
  ];
  const trees = [
    { x: 45, y: 255 }, { x: 235, y: 85 }, { x: 230, y: 300 },
    { x: 610, y: 85 }, { x: 910, y: 255 }, { x: 565, y: 455 }, { x: 905, y: 455 }
  ];
  const flowers = [
    [150, 275, '#ff5d8f'], [195, 330, '#ffd93d'], [390, 110, '#ff5d8f'],
    [520, 420, '#ffd93d'], [650, 285, '#c77dff'], [850, 300, '#ff5d8f'],
    [420, 475, '#4cc9f0'], [110, 475, '#ffd93d'], [680, 485, '#ff5d8f']
  ];

  if (window.THREE && window.FreePartyWorld3D) {
    try {
      world3D = window.FreePartyWorld3D.createWorld3D(world3dCanvas, game, logic, { buildings, trees, flowers });
      if (world3D) {
        world3dCanvas.hidden = false;
        canvas.hidden = true;
        canvasWrap.classList.add('world-3d-ready');
      }
    } catch {
      world3D = null;
    }
  }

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
    const location = game.locations[game.nearbyLocationIndex];
    ui.interact.disabled = isGameActive() || interactionOpen || emotionWheelOpen || (!npc && !location);
    ui.interact.textContent = location ? `Играть: ${location.name}` : npc ? `Взаимодействие: ${npc.name}` : 'Подойдите к NPC';
    if (isGameActive() || interactionOpen || emotionWheelOpen) {
      ui.prompt.textContent = '';
    } else if (location) {
      ui.prompt.textContent = `Рядом: ${location.name} — E, чтобы играть`;
    } else if (npc) {
      ui.prompt.textContent = `Рядом: ${npc.name} — E или кнопка ниже`;
    } else {
      ui.prompt.textContent = 'Подойдите к NPC или игровой локации';
    }
  }

  function openInteraction() {
    if (isGameActive() || interactionOpen || emotionWheelOpen) {
      return;
    }
    const location = game.locations[game.nearbyLocationIndex];
    if (location) {
      startLocation(location.id);
      return;
    }
    if (game.nearbyIndex < 0) {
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

  function openEmotionWheel() {
    interactionOpen = false;
    ui.interactionPanel.hidden = true;
    emotionWheelOpen = true;
    ui.emotionWheel.hidden = false;
    updatePrompt();
  }

  function closeEmotionWheel() {
    emotionWheelOpen = false;
    ui.emotionWheel.hidden = true;
    updatePrompt();
  }

  function chooseEmotion(emotion) {
    if (!emotionWheelOpen || isGameActive() || game.nearbyIndex < 0) {
      return;
    }
    logic.performInteraction(game, game.nearbyIndex, 'emote', emotion);
    const npc = game.npcs[game.nearbyIndex];
    spawnParticles(npc.x, npc.y - 25, 'emote');
    interactionEffectStarted = elapsed;
    interactionEffectUntil = elapsed + 1600;
    closeEmotionWheel();
    updateMessage();
  }

  function spawnParticles(x, y, type) {
    const config = {
      kiss: { symbols: ['♥', '💗', '✨'], colors: ['#ff5d8f', '#ff8fab'] },
      kick: { symbols: ['✦', '💫', '⭐'], colors: ['#ff9f43', '#ffd93d'] },
      emote: { symbols: ['😄', '✨', '🎉'], colors: ['#4cc9f0', '#c77dff'] },
      bat: { symbols: ['💥', '⭐', '🏏'], colors: ['#ff6b6b', '#ffd93d'] },
      card: { symbols: ['✨', '🃏', '⭐'], colors: ['#7c4dff', '#4cc9f0'] },
      hit: { symbols: ['💥', '⭐', '💫'], colors: ['#ff6b6b', '#ffd93d'] }
    }[type] || { symbols: ['✨'], colors: ['#ffd93d'] };
    for (let i = 0; i < 8; i += 1) {
      const angle = (Math.PI * 2 * i) / 8;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * (35 + i * 3),
        vy: Math.sin(angle) * (35 + i * 3) - 25,
        life: 1,
        symbol: config.symbols[i % config.symbols.length],
        color: config.colors[i % config.colors.length]
      });
    }
  }

  function chooseInteraction(action) {
    if (!interactionOpen || isGameActive()) {
      return;
    }
    if (action === 'emote') {
      openEmotionWheel();
      return;
    }
    const npc = game.npcs[game.nearbyIndex];
    logic.performInteraction(game, game.nearbyIndex, action);
    spawnParticles(npc.x, npc.y - 25, action);
    interactionEffectStarted = elapsed;
    interactionEffectUntil = elapsed + 650;
    closeInteraction();
    updateMessage();
  }

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) {
      element.textContent = text;
    }
    return element;
  }

  function makePlayingCard(card, type, options = {}) {
    const element = makeElement(options.button ? 'button' : 'div', `playing-card ${type} ${card.color || card.suit || ''}${options.small ? ' card-small' : ''}`);
    if (options.button) {
      element.type = 'button';
      element.disabled = Boolean(options.disabled);
    }
    const rank = makeElement('span', 'card-rank', type === 'uno' ? cards.unoCardRank(card) : cards.durakCardRank(card));
    const symbol = makeElement('span', 'card-symbol', type === 'uno' ? cards.unoCardSymbol(card) : cards.durakCardSymbol(card));
    element.append(rank);
    element.append(symbol);
    if (options.label) {
      element.setAttribute('aria-label', options.label);
      element.title = options.label;
    }
    if (options.onClick) {
      element.addEventListener('click', options.onClick);
    }
    return element;
  }

  function makeCardBack(small = false) {
    const back = makeElement('div', `playing-card card-back${small ? ' card-small' : ''}`, 'FP');
    back.setAttribute('aria-label', 'Рубашка карты');
    return back;
  }

  function makePlaceholder(text) {
    return makeElement('div', 'empty-pile', text);
  }

  function renderCardTable(cardGame) {
    ui.deckCount.textContent = `${cardGame.deck.length} карт`;
    ui.deckPile.replaceChildren(cardGame.deck.length ? makeCardBack() : makePlaceholder('Пусто'));
    ui.botCount.textContent = `${cardGame.hands.bot.length} карт`;
    ui.botHand.replaceChildren();
    const backs = Math.min(cardGame.hands.bot.length, 7);
    for (let i = 0; i < backs; i += 1) {
      ui.botHand.append(makeCardBack(true));
    }
    if (cardGame.hands.bot.length > backs) {
      ui.botHand.append(makeElement('span', 'more-cards', `+${cardGame.hands.bot.length - backs}`));
    }
    const topCard = cardGame.type === 'durak' ? cardGame.discard[cardGame.discard.length - 1] : cardGame.discard;
    const topLabel = topCard ? cardGame.type === 'uno' ? cards.unoCardLabel(topCard) : cards.durakCardLabel(topCard) : '';
    ui.discardPile.replaceChildren(topCard ? makePlayingCard(topCard, cardGame.type, { label: topLabel }) : makePlaceholder('Пусто'));
    ui.trumpPanel.hidden = cardGame.type !== 'durak';
    if (cardGame.type === 'durak') {
      ui.trump.textContent = cards.durakSuitLabel(cardGame.trump);
    }
  }

  function renderAttacks(cardGame) {
    ui.cardAttacks.replaceChildren();
    if (cardGame.type !== 'durak' || cardGame.attacks.length === 0) {
      ui.cardAttacks.hidden = true;
      return;
    }
    ui.cardAttacks.hidden = false;
    cardGame.attacks.forEach((attack) => {
      const row = makeElement('div', 'attack-row');
      row.append(makePlayingCard(attack.card, 'durak', { small: true }));
      row.append(makeElement('span', 'attack-arrow', '→'));
      row.append(attack.defense ? makePlayingCard(attack.defense, 'durak', { small: true }) : makeElement('span', 'waiting-defense', 'защита?'));
      ui.cardAttacks.append(row);
    });
  }

  function renderDuelPlayers(duel) {
    ui.duelPlayers.replaceChildren();
    const maxHp = duel.mode === 'bat' ? logic.BAT_MAX_HP : 3;
    [1, 2].forEach((number) => {
      const key = number === 1 ? 'player1' : 'player2';
      const player = makeElement('div', `duel-player${duel.currentPlayer === number && !duel.gameOver ? ' active' : ''}`);
      const avatar = makeElement('div', 'duel-avatar', number === 1 ? '🧑' : '🧔');
      const info = makeElement('div', 'duel-player-info');
      info.append(makeElement('strong', '', `Игрок ${number}`));
      const bar = makeElement('div', 'hp-bar');
      const fill = makeElement('div', 'hp-fill');
      fill.style.width = `${Math.max(0, (duel.hp[key] / maxHp) * 100)}%`;
      bar.append(fill);
      info.append(bar);
      info.append(makeElement('small', '', `HP ${duel.hp[key]}/${maxHp}${duel.mode === 'bat' ? ` · защита ${duel.guards[key]}${duel.block[key] ? ' · активна' : ''}` : ''}`));
      player.append(avatar);
      player.append(info);
      ui.duelPlayers.append(player);
    });
  }

  function updateDuel() {
    const duel = game.duel;
    ui.duelPanel.hidden = !duel;
    if (!duel) {
      return;
    }
    const bat = duel.mode === 'bat';
    const shooting = duel.mode === 'shooting';
    ui.duelPanel.dataset.mode = duel.mode;
    ui.duelTitle.textContent = bat ? 'Дуэль с битой' : shooting ? 'Дуэль на стрельбу' : 'Русская рулетка — пародия';
    ui.duelIcon.textContent = bat ? '🏏' : shooting ? '🎯' : '🎡';
    ui.duelDescription.textContent = bat
      ? '5 HP. Удар битой попадает с шансом 78%. У каждого по 2 защиты: она отбивает следующий удар. После 30 действий все удары попадают.'
      : shooting
        ? '3 HP, 3 патрона. Попадание — 70%. Перезарядка только при пустом магазине. После 30 действий все выстрелы попадают.'
        : '6 патронов: 2 хлопушки, 1 лягушка, 3 воды. Выстрел по сопернику наносит урон, вода не наносит урона. После 30 действий вода тоже наносит 1 урон.';
    const turn = duel.gameOver ? `Победитель: ${logic.playerName(duel.winner)}` : `Ход: ${logic.playerName(duel.currentPlayer)}`;
    const resources = bat
      ? `Защита  Игрок 1: ${duel.guards.player1} | Игрок 2: ${duel.guards.player2}`
      : shooting
        ? `Патроны  Игрок 1: ${duel.ammo.player1} | Игрок 2: ${duel.ammo.player2}`
        : `Перезарядки  Игрок 1: ${duel.reloads.player1} | Игрок 2: ${duel.reloads.player2}`;
    ui.duelStatus.textContent = `${turn}\nHP  Игрок 1: ${duel.hp.player1} | Игрок 2: ${duel.hp.player2}\n${resources}`;
    ui.duelMessage.textContent = duel.message;
    ui.shoot.textContent = bat ? 'Атаковать битой' : 'Выстрелить';
    ui.reload.textContent = bat ? 'Встать в защиту' : 'Перезарядить';
    const currentKey = duel.currentPlayer === 1 ? 'player1' : 'player2';
    ui.shoot.disabled = duel.gameOver || (shooting && duel.ammo[currentKey] <= 0);
    ui.reload.disabled = duel.gameOver
      || (bat && duel.guards[currentKey] <= 0)
      || (shooting && duel.ammo[currentKey] > 0)
      || (!bat && !shooting && duel.reloads[currentKey] <= 0);
    ui.rematch.hidden = !duel.gameOver;
    renderDuelPlayers(duel);
    if (duel.lastAction) {
      const action = duel.lastAction;
      ui.duelEffect.textContent = action.type === 'bat' ? action.blocked ? '🛡️' : action.hit ? '💥' : '🏏' : action.type === 'bat-block' ? '🛡️' : action.type === 'shot' ? action.hit ? '🎯' : '💨' : action.type === 'reload' ? '🔄' : '🎉';
      ui.duelEffect.dataset.animation = action.animationId;
    }
    updateScore();
  }

  function updateUno() {
    const cardGame = game.cardGame;
    ui.cardTitle.textContent = 'Уно — полная колода';
    ui.cardDescription.textContent = '108 карт: цифры, пропуск, реверс, +2 и джокеры. Кладите карту того же цвета или номинала. Если хода нет — возьмите одну.';
    const turn = cardGame.gameOver ? 'Игра окончена' : `Ход: ${cardGame.current === 'player' ? 'ваш' : 'бота'}`;
    ui.cardTurn.textContent = turn;
    ui.cardStatus.textContent = `Ваших карт: ${cardGame.hands.player.length} | У бота: ${cardGame.hands.bot.length}\nНа столе: ${cards.unoCardLabel(cardGame.discard)}\nЦвет: ${unoColorNames[cardGame.activeColor] || cardGame.activeColor}`;
    ui.cardMessage.textContent = cardGame.message;
    ui.cardHand.replaceChildren();
    cardGame.hands.player.forEach((card, index) => {
      const playable = cards.isUnoPlayable(card, cardGame.discard, cardGame.activeColor, cardGame.hands.player);
      const disabled = cardGame.gameOver || cardGame.current !== 'player' || !playable;
      const button = makePlayingCard(card, 'uno', {
        button: true,
        disabled,
        label: cards.unoCardLabel(card),
        onClick: () => chooseUnoCard(index)
      });
      button.style.animationDelay = `${index * 35}ms`;
      ui.cardHand.append(button);
    });
    ui.cardDraw.hidden = false;
    ui.cardDraw.disabled = cardGame.gameOver || cardGame.current !== 'player' || cards.hasUnoPlayable(cardGame, 'player');
    ui.cardTake.hidden = true;
    ui.cardPass.hidden = true;
    ui.cardRestart.hidden = !cardGame.gameOver;
    if (pendingUnoIndex === null || cardGame.gameOver || cardGame.current !== 'player') {
      ui.unoColors.hidden = true;
    }
  }

  function updateDurak() {
    const cardGame = game.cardGame;
    const canAttack = cardGame.attacker === 'player' && !cardGame.attackCard && !cardGame.gameOver && (cardGame.phase === 'attack' || cardGame.phase === 'attackerChoice');
    const canDefend = cardGame.defender === 'player' && Boolean(cardGame.attackCard) && !cardGame.gameOver;
    const canPass = cardGame.attacker === 'player' && !cardGame.attackCard && cardGame.attacks.length > 0 && cardGame.attacks.every((attack) => attack.defense) && cardGame.phase === 'attackerChoice' && !cardGame.gameOver;
    let turn = 'Ход бота';
    if (cardGame.gameOver) {
      turn = cardGame.winner === 'draw' ? 'Ничья' : `Победитель: ${cardGame.winner === 'player' ? 'вы' : 'бот'}`;
    } else if (canDefend) {
      turn = 'Ваша защита';
    } else if (canPass) {
      turn = 'Добавьте атаку или пройдите';
    } else if (canAttack) {
      turn = 'Ваша атака';
    }
    ui.cardTitle.textContent = 'Дурак — полная колода';
    ui.cardDescription.textContent = '36 карт. Атакуйте одной или несколькими картами одного номинала. Защита — старшая карта той же масти или козырь. Можно взять всю атаку или пройти. Добирайте до 6 карт; при пустой колоде побеждает первый без карт.';
    ui.cardTurn.textContent = turn;
    const attackText = cardGame.attacks.length ? cardGame.attacks.map((attack) => cards.durakCardLabel(attack.card)).join(', ') : 'нет';
    ui.cardStatus.textContent = `Раунд: ${cardGame.round} | Колода: ${cardGame.deck.length}\nКозырь: ${cards.durakSuitLabel(cardGame.trump)}\nВаших карт: ${cardGame.hands.player.length} | У бота: ${cardGame.hands.bot.length}\nАтаки: ${attackText}`;
    ui.cardMessage.textContent = cardGame.message;
    ui.cardHand.replaceChildren();
    cardGame.hands.player.forEach((card, index) => {
      let enabled = canAttack && cards.isDurakAttackAllowed(card, cardGame);
      if (canDefend) {
        enabled = cards.isDurakDefense(card, cardGame.attackCard, cardGame.trump);
      }
      const button = makePlayingCard(card, 'durak', {
        button: true,
        disabled: cardGame.gameOver || !enabled,
        label: cards.durakCardLabel(card),
        onClick: () => chooseDurakCard(index)
      });
      button.style.animationDelay = `${index * 35}ms`;
      ui.cardHand.append(button);
    });
    ui.cardDraw.hidden = true;
    ui.cardTake.hidden = !canDefend;
    ui.cardPass.hidden = !canPass;
    ui.cardRestart.hidden = !cardGame.gameOver;
  }

  function layoutCardHand() {
    const handCards = Array.from(ui.cardHand.children);
    handCards.forEach((card, index) => {
      const offset = index - (handCards.length - 1) / 2;
      card.style.setProperty('--card-rotate', `${offset * 4}deg`);
      card.style.setProperty('--card-offset', `${Math.abs(offset) * 7}px`);
      card.style.setProperty('--card-z', String(index + 1));
    });
  }

  function updateCardGame() {
    const cardGame = game.cardGame;
    ui.cardPanel.hidden = !cardGame;
    if (!cardGame) {
      return;
    }
    renderCardTable(cardGame);
    renderAttacks(cardGame);
    if (cardGame.type === 'uno') {
      updateUno();
    } else {
      updateDurak();
    }
    layoutCardHand();
    updateScore();
  }

  function goToLocation(id) {
    const location = game.locations.find((item) => item.id === id);
    if (!location) {
      return;
    }
    game.player.x = location.x;
    game.player.y = location.y;
    logic.updateNearby(game);
  }

  function startLocation(id) {
    const starters = { uno: startUno, durak: startDurak, bat: startBat, shooting: startShooting, roulette: startDuel };
    if (starters[id]) {
      starters[id]();
    }
  }

  function startUno() {
    closeInteraction();
    closeEmotionWheel();
    goToLocation('uno');
    pendingUnoIndex = null;
    cards.startUno(game);
    updateAll();
  }

  function startDurak() {
    closeInteraction();
    closeEmotionWheel();
    goToLocation('durak');
    pendingUnoIndex = null;
    cards.startDurak(game);
    updateAll();
  }

  function startBat() {
    closeInteraction();
    closeEmotionWheel();
    goToLocation('bat');
    logic.startBatDuel(game);
    updateAll();
  }

  function startShooting() {
    closeInteraction();
    closeEmotionWheel();
    goToLocation('shooting');
    logic.startShootingDuel(game);
    updateAll();
  }

  function startDuel() {
    closeInteraction();
    closeEmotionWheel();
    goToLocation('roulette');
    logic.startDuel(game);
    updateAll();
  }

  function exitActiveGame() {
    game.duel = null;
    game.cardGame = null;
    game.activeLocation = null;
    pendingUnoIndex = null;
    closeEmotionWheel();
    game.message = 'Возвращение в мир. Выберите игру или гуляйте дальше.';
    updateAll();
  }

  function updateAll() {
    const active = isGameActive();
    ui.worldGameLayer.hidden = !active;
    canvasWrap.classList.toggle('game-active', active);
    updateScore();
    updateMessage();
    updatePrompt();
    updateDuel();
    updateCardGame();
  }

  function runUnoBot() {
    let guard = 0;
    while (game.cardGame && game.cardGame.type === 'uno' && !game.cardGame.gameOver && game.cardGame.current === 'bot' && guard < 500) {
      cards.runUnoBotTurn(game);
      guard += 1;
    }
  }

  function chooseUnoCard(index) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'uno' || cardGame.gameOver || cardGame.current !== 'player') {
      return;
    }
    const card = cardGame.hands.player[index];
    if (!card) {
      return;
    }
    if (cards.unoCardKind(card).startsWith('wild')) {
      pendingUnoIndex = index;
      ui.unoColors.hidden = false;
      ui.cardMessage.textContent = 'Выберите цвет для джокера.';
      return;
    }
    playUno(index);
  }

  function playUno(index, chosenColor) {
    if (!game.cardGame || game.cardGame.type !== 'uno') {
      return;
    }
    cards.playUnoCard(game, index, chosenColor);
    pendingUnoIndex = null;
    ui.unoColors.hidden = true;
    runUnoBot();
    spawnParticles(logic.WORLD_WIDTH / 2, 100, 'card');
    updateAll();
  }

  function drawUno() {
    if (!game.cardGame || game.cardGame.type !== 'uno') {
      return;
    }
    cards.drawUnoCard(game);
    runUnoBot();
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

  function passDurak() {
    if (!game.cardGame || game.cardGame.type !== 'durak') {
      return;
    }
    cards.durakPass(game);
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

  function attack() {
    if (!game.duel) {
      return;
    }
    logic.shoot(game);
    if (game.duel.lastAction && game.duel.lastAction.type === 'bat') {
      spawnParticles(logic.WORLD_WIDTH / 2, 180, 'hit');
    }
    updateAll();
  }

  function defend() {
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
    if (game.duel.mode === 'bat') {
      startBat();
    } else if (game.duel.mode === 'shooting') {
      startShooting();
    } else {
      startDuel();
    }
  }

  function drawCloud(x, y, scale) {
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(x, y, 22 * scale, 0, Math.PI * 2);
    context.arc(x + 28 * scale, y - 10 * scale, 28 * scale, 0, Math.PI * 2);
    context.arc(x + 58 * scale, y, 22 * scale, 0, Math.PI * 2);
    context.fill();
  }

  function drawBuilding(building) {
    context.fillStyle = '#00000018';
    context.fillRect(building.x + 8, building.y + 12, building.width, building.height);
    context.fillStyle = building.color;
    context.fillRect(building.x, building.y, building.width, building.height);
    context.fillStyle = building.roof;
    context.beginPath();
    context.moveTo(building.x - 10, building.y);
    context.lineTo(building.x + building.width / 2, building.y - 48);
    context.lineTo(building.x + building.width + 10, building.y);
    context.closePath();
    context.fill();
    context.fillStyle = '#fff7d6';
    context.fillRect(building.x + 18, building.y + 24, 30, 28);
    context.fillRect(building.x + building.width - 48, building.y + 24, 30, 28);
    context.fillStyle = '#6d4c41';
    context.fillRect(building.x + building.width / 2 - 15, building.y + building.height - 38, 30, 38);
    context.fillStyle = '#263238';
    context.font = 'bold 15px system-ui';
    context.textAlign = 'center';
    context.fillText(building.name, building.x + building.width / 2, building.y + 18);
  }

  function drawTree(tree, time, index) {
    const sway = Math.sin(time / 700 + index) * 3;
    context.fillStyle = '#00000018';
    context.beginPath();
    context.ellipse(tree.x, tree.y + 35, 32, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#8d5a2b';
    context.fillRect(tree.x - 6, tree.y, 12, 35);
    context.fillStyle = '#2ecc71';
    context.beginPath();
    context.arc(tree.x + sway, tree.y - 10, 29, 0, Math.PI * 2);
    context.arc(tree.x - 20 + sway, tree.y + 5, 22, 0, Math.PI * 2);
    context.arc(tree.x + 22 + sway, tree.y + 5, 23, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#7bed9f';
    context.beginPath();
    context.arc(tree.x - 8 + sway, tree.y - 20, 10, 0, Math.PI * 2);
    context.fill();
  }

  function drawCharacter(character, index, time, isPlayer = false) {
    const moving = isPlayer && character.moving;
    const bob = Math.sin(time / 280 + index * 1.7) * 2 + (moving ? Math.abs(Math.sin(time / 90)) * 3 : 0);
    const step = moving ? Math.sin(time / 85) * 7 : 0;
    const x = character.x;
    const y = character.y + bob;
    const skin = character.skin || '#ffd1b3';
    const hair = character.hair || '#3b2f2f';
    const shirt = character.shirt || character.color || '#4d96ff';
    const pants = character.pants || '#34495e';
    const depthScale = 0.82 + (character.y / logic.WORLD_HEIGHT) * 0.3;
    context.fillStyle = '#00000025';
    context.beginPath();
    context.ellipse(x, character.y + 31 * depthScale, 25 * depthScale, 8 * depthScale, 0, 0, Math.PI * 2);
    context.fill();
    context.save();
    context.translate(x, y);
    context.scale(depthScale, depthScale);
    context.strokeStyle = pants;
    context.lineWidth = 8;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(-8, 12);
    context.lineTo(-9 + step, 31);
    context.moveTo(8, 12);
    context.lineTo(9 - step, 31);
    context.stroke();
    context.strokeStyle = skin;
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(-15, -4);
    context.lineTo(-23 - step / 2, 12);
    context.moveTo(15, -4);
    context.lineTo(23 + step / 2, 12);
    context.stroke();
    context.fillStyle = shirt;
    context.fillRect(-16, -12, 32, 30);
    context.fillStyle = '#ffffff55';
    context.fillRect(-16, 2, 32, 5);
    context.fillStyle = skin;
    context.beginPath();
    context.arc(0, -29, 18, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = hair;
    context.beginPath();
    context.arc(0, -35, 18, Math.PI, Math.PI * 2);
    context.fill();
    context.fillRect(-18, -36, 7, 14);
    if (character.name === 'Робот') {
      context.strokeStyle = '#52b788';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(0, -47);
      context.lineTo(0, -57);
      context.stroke();
      context.fillStyle = '#ff6b6b';
      context.beginPath();
      context.arc(0, -59, 4, 0, Math.PI * 2);
      context.fill();
    }
    const blink = Math.sin(time / 900 + index * 2) > 0.97;
    context.fillStyle = '#263238';
    if (blink) {
      context.fillRect(-9, -29, 5, 2);
      context.fillRect(5, -29, 5, 2);
    } else {
      context.beginPath();
      context.arc(-7, -29, 2.5, 0, Math.PI * 2);
      context.arc(7, -29, 2.5, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = '#9c4a4a';
    context.lineWidth = 2;
    context.beginPath();
    if (character.emotion === 'в шоке' || character.emotion === 'грустная') {
      context.arc(0, -17, 5, Math.PI, Math.PI * 2);
    } else {
      context.arc(0, -22, 6, 0, Math.PI);
    }
    context.stroke();
    context.restore();
    context.textAlign = 'center';
    context.font = 'bold 15px system-ui';
    context.fillStyle = '#263238';
    context.fillText(isPlayer ? 'Вы' : character.name, x, y - 61 * depthScale);
    if (!isPlayer) {
      context.font = '12px system-ui';
      context.fillStyle = '#ffffff';
      const emotionWidth = Math.max(70, String(character.emotion).length * 8 + 20);
      const emotionY = y + 39 * depthScale;
      context.fillRect(x - emotionWidth / 2, emotionY, emotionWidth, 23);
      context.fillStyle = '#37474f';
      context.fillText(character.emotion, x, emotionY + 16 * depthScale);
    }
  }

  function drawBat(x, y, angle) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.fillStyle = '#8d5a2b';
    context.fillRect(-5, -5, 10, 48);
    context.fillStyle = '#ffca28';
    context.beginPath();
    context.ellipse(0, -18, 13, 25, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawWorld(time) {
    context.fillStyle = '#8ee7ff';
    context.fillRect(0, 0, logic.WORLD_WIDTH, logic.WORLD_HEIGHT);
    context.fillStyle = '#7ed957';
    context.fillRect(0, 150, logic.WORLD_WIDTH, logic.WORLD_HEIGHT - 150);
    context.fillStyle = '#ffdf6b';
    context.beginPath();
    context.arc(850, 65, 38, 0, Math.PI * 2);
    context.fill();
    context.save();
    context.translate(850, 65);
    context.rotate(time / 5000);
    context.strokeStyle = '#ffdf6b';
    context.lineWidth = 5;
    for (let i = 0; i < 8; i += 1) {
      context.rotate(Math.PI / 4);
      context.beginPath();
      context.moveTo(48, 0);
      context.lineTo(62, 0);
      context.stroke();
    }
    context.restore();
    drawCloud(((time / 35) % 1100) - 100, 65, 1);
    drawCloud(((time / 50 + 500) % 1200) - 100, 115, 0.7);
    context.fillStyle = '#ffd166';
    context.fillRect(logic.WORLD_WIDTH / 2 - 48, 150, 96, logic.WORLD_HEIGHT - 150);
    context.fillRect(0, logic.WORLD_HEIGHT / 2 - 35, logic.WORLD_WIDTH, 70);
    context.fillStyle = '#4cc9f0';
    context.beginPath();
    context.ellipse(800, 275, 70, 38, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#a8e6ff';
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(800, 275, 45 + Math.sin(time / 400) * 5, 22, 0, 0, Math.PI * 2);
    context.stroke();
    buildings.forEach(drawBuilding);
    trees.forEach((tree, index) => drawTree(tree, time, index));
    flowers.forEach(([x, y, color], index) => {
      const bounce = Math.sin(time / 350 + index) * 2;
      context.strokeStyle = '#238b45';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x, y + 12);
      context.lineTo(x, y + bounce);
      context.stroke();
      context.fillStyle = color;
      context.beginPath();
      context.arc(x, y + bounce, 7, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff3b0';
      context.beginPath();
      context.arc(x, y + bounce, 3, 0, Math.PI * 2);
      context.fill();
    });
    game.npcs.forEach((npc, index) => {
      if (index === game.nearbyIndex && !isGameActive()) {
        context.strokeStyle = '#fff176';
        context.lineWidth = 5;
        context.beginPath();
        context.ellipse(npc.x, npc.y + 29, 34 + Math.sin(time / 250) * 4, 12, 0, 0, Math.PI * 2);
        context.stroke();
      }
      drawCharacter(npc, index, time);
    });
    drawCharacter(game.player, 5, time, true);
    if (elapsed < interactionEffectUntil && game.lastInteraction && game.lastInteraction.action === 'bat') {
      drawBat(game.player.x + 28, game.player.y - 10, Math.sin(elapsed / 70) * 0.8);
    }
    particles.forEach((particle) => {
      context.globalAlpha = Math.max(0, particle.life);
      context.fillStyle = particle.color;
      context.font = '22px system-ui';
      context.textAlign = 'center';
      context.fillText(particle.symbol, particle.x, particle.y);
    });
    context.globalAlpha = 1;
  }

  function updateParticles(delta) {
    particles.forEach((particle) => {
      particle.life -= delta * 1.2;
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.vy += 45 * delta;
    });
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      if (particles[i].life <= 0) {
        particles.splice(i, 1);
      }
    }
  }

  function frame(time) {
    const delta = previousTime === null ? 0 : Math.min((time - previousTime) / 1000, 0.05);
    previousTime = time;
    elapsed = time;
    if (!isGameActive() && !interactionOpen && !emotionWheelOpen) {
      let dx = 0;
      let dy = 0;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      const length = Math.hypot(dx, dy);
      game.player.moving = length > 0;
      if (length > 0) {
        logic.movePlayer(game, (dx / length) * 220 * delta, (dy / length) * 220 * delta);
      }
    } else {
      game.player.moving = false;
    }
    logic.updateNearby(game);
    updateParticles(delta);
    if (world3D) {
      world3D.update(time, delta, { started: interactionEffectStarted, until: interactionEffectUntil, lastInteraction: game.lastInteraction });
    } else {
      drawWorld(time);
    }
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
      if (isGameActive() || interactionOpen || emotionWheelOpen) {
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
  document.querySelectorAll('[data-color]').forEach((button) => {
    button.addEventListener('click', () => {
      if (pendingUnoIndex !== null) {
        playUno(pendingUnoIndex, button.dataset.color);
      }
    });
  });
  document.querySelectorAll('[data-emotion]').forEach((button) => {
    button.addEventListener('click', () => chooseEmotion(button.dataset.emotion));
  });
  ui.closeEmotionWheel.addEventListener('click', closeEmotionWheel);
  ui.interact.addEventListener('click', openInteraction);
  ui.closeInteraction.addEventListener('click', closeInteraction);
  ui.startUno.addEventListener('click', startUno);
  ui.startDurak.addEventListener('click', startDurak);
  ui.startBat.addEventListener('click', startBat);
  ui.startShooting.addEventListener('click', startShooting);
  ui.startDuel.addEventListener('click', startDuel);
  ui.shoot.addEventListener('click', attack);
  ui.reload.addEventListener('click', defend);
  ui.rematch.addEventListener('click', rematch);
  ui.exitDuel.addEventListener('click', exitActiveGame);
  ui.cardDraw.addEventListener('click', drawUno);
  ui.cardTake.addEventListener('click', takeDurak);
  ui.cardPass.addEventListener('click', passDurak);
  ui.cardRestart.addEventListener('click', restartCardGame);
  ui.exitCard.addEventListener('click', exitActiveGame);

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'e', 'f', 'b', '1', '2', '3', '4', '5', 'escape'].includes(key)) {
      event.preventDefault();
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      keys.add(key);
    }
    if (event.repeat) {
      return;
    }
    if (key === 'escape') {
      if (emotionWheelOpen) {
        closeEmotionWheel();
      } else if (isGameActive()) {
        exitActiveGame();
      } else if (interactionOpen) {
        closeInteraction();
      }
      return;
    }
    if (emotionWheelOpen) {
      const emotions = ['dance', 'wave', 'laugh', 'sad', 'surprise'];
      if (/^[1-5]$/.test(key)) {
        chooseEmotion(emotions[Number(key) - 1]);
      }
      return;
    }
    if (game.cardGame) {
      if (key === 'd' && game.cardGame.type === 'uno') {
        drawUno();
      } else if (key === 't' && game.cardGame.type === 'durak') {
        takeDurak();
      } else if (key === 'p' && game.cardGame.type === 'durak') {
        passDurak();
      } else if (/^[1-9]$/.test(key)) {
        const index = Number(key) - 1;
        if (game.cardGame.type === 'uno') {
          chooseUnoCard(index);
        } else {
          chooseDurakCard(index);
        }
      }
      return;
    }
    if (game.duel) {
      if (key === '1') {
        if (game.duel.gameOver) {
          rematch();
        } else {
          attack();
        }
      } else if (key === '2') {
        defend();
      }
      return;
    }
    if (interactionOpen) {
      if (key === '1') chooseInteraction('kiss');
      if (key === '2') chooseInteraction('kick');
      if (key === '3') chooseInteraction('emote');
      if (key === '4') chooseInteraction('bat');
      return;
    }
    if (key === 'e') {
      openInteraction();
    } else if (key === 'f') {
      startDuel();
    } else if (key === 'b') {
      startBat();
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  updateAll();
  requestAnimationFrame(frame);
})();
