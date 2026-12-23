(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./game.js'));
  } else {
    root.FreePartyCards = factory(root.FreeParty);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (FreeParty) {
  const UNO_COLORS = ['red', 'blue', 'green', 'yellow'];
  const UNO_COLOR_NAMES = { red: 'красная', blue: 'синяя', green: 'зелёная', yellow: 'жёлтая', wild: 'джокер' };
  const DURAK_SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
  const SUIT_SYMBOLS = { hearts: '♥', diamonds: '♦', clubs: '♣', spades: '♠' };
  const SUIT_NAMES = { hearts: 'черви', diamonds: 'бубны', clubs: 'трефы', spades: 'пики' };

  function shuffle(items, random) {
    for (let i = items.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  function other(who) {
    return who === 'player' ? 'bot' : 'player';
  }

  function unoCardKind(card) {
    if (card.kind) {
      return card.kind;
    }
    return typeof card.rank === 'number' ? 'number' : card.rank;
  }

  function makeUnoDeck() {
    const deck = [];
    const add = (color, rank, kind = 'number', count = 1) => {
      for (let i = 0; i < count; i += 1) {
        deck.push({ color, rank, kind });
      }
    };
    UNO_COLORS.forEach((color) => {
      add(color, 0);
      for (let rank = 1; rank <= 9; rank += 1) {
        add(color, rank, 'number', 2);
      }
      ['skip', 'reverse', 'draw2'].forEach((kind) => add(color, kind, kind, 2));
    });
    add('wild', 'wild', 'wild', 4);
    add('wild', 'wildDraw4', 'wildDraw4', 4);
    return deck;
  }

  function unoCardRank(card) {
    const kind = unoCardKind(card);
    const labels = { skip: '⊘', reverse: '⇄', draw2: '+2', wild: '★', wildDraw4: '+4' };
    return labels[kind] || String(card.rank);
  }

  function unoCardSymbol(card) {
    return unoCardKind(card).startsWith('wild') ? '★' : '●';
  }

  function unoCardLabel(card) {
    const kind = unoCardKind(card);
    if (kind === 'wild') {
      return 'Джокер';
    }
    if (kind === 'wildDraw4') {
      return 'Джокер +4';
    }
    const names = { skip: 'Пропуск', reverse: 'Реверс', draw2: '+2' };
    return `${names[kind] || card.rank} ${UNO_COLOR_NAMES[card.color] || ''}`.trim();
  }

  function unoActiveColor(cardGame) {
    if (!cardGame.discard) {
      return cardGame.activeColor || UNO_COLORS[0];
    }
    return unoCardKind(cardGame.discard).startsWith('wild') ? cardGame.activeColor : cardGame.discard.color;
  }

  function isUnoPlayable(card, top, activeColor, hand) {
    if (!card || !top) {
      return false;
    }
    const kind = unoCardKind(card);
    const topKind = unoCardKind(top);
    if (kind === 'wild') {
      return true;
    }
    const color = topKind.startsWith('wild') ? activeColor : top.color;
    if (kind === 'wildDraw4') {
      return !hand || !hand.some((held) => held.color === color && !unoCardKind(held).startsWith('wild'));
    }
    return card.color === color || card.rank === top.rank;
  }

  function hasUnoPlayable(cardGame, who) {
    const hand = cardGame.hands[who];
    const color = unoActiveColor(cardGame);
    return hand.some((card) => isUnoPlayable(card, cardGame.discard, color, hand));
  }

  function finishUno(game, winner) {
    const cardGame = game.cardGame;
    if (cardGame.gameOver) {
      return;
    }
    cardGame.gameOver = true;
    cardGame.winner = winner;
    if (winner === 'draw') {
      cardGame.message = 'Колода закончилась — ничья.';
      return;
    }
    cardGame.message = `${winner === 'player' ? 'Вы победили' : 'Бот победил'}! +100 очков.`;
    FreeParty.awardWin(game, winner === 'player' ? 1 : 2);
  }

  function finishUnoByFewestCards(game) {
    const cardGame = game.cardGame;
    if (cardGame.hands.player.length < cardGame.hands.bot.length) {
      finishUno(game, 'player');
    } else if (cardGame.hands.bot.length < cardGame.hands.player.length) {
      finishUno(game, 'bot');
    } else {
      finishUno(game, 'draw');
    }
  }

  function startUno(game, random = Math.random) {
    const deck = shuffle(makeUnoDeck(), random);
    const hands = { player: deck.splice(0, 7), bot: deck.splice(0, 7) };
    const firstIndex = deck.findIndex((card) => unoCardKind(card) === 'number');
    const firstDiscard = deck.splice(firstIndex < 0 ? deck.length - 1 : firstIndex, 1)[0];
    game.duel = null;
    game.activeLocation = 'uno';
    game.cardGame = {
      type: 'uno',
      hands,
      deck,
      discardPile: [firstDiscard],
      discard: firstDiscard,
      activeColor: firstDiscard.color,
      current: 'player',
      passes: 0,
      gameOver: false,
      winner: null,
      message: 'Ваш ход: выберите подходящую карту.'
    };
    return game.cardGame;
  }

  function reshuffleUno(cardGame, random) {
    if (cardGame.deck.length === 0 && cardGame.discardPile.length > 1) {
      const top = cardGame.discardPile[cardGame.discardPile.length - 1];
      cardGame.deck = shuffle(cardGame.discardPile.slice(0, -1), random);
      cardGame.discardPile = [top];
      cardGame.discard = top;
      if (!unoCardKind(top).startsWith('wild')) {
        cardGame.activeColor = top.color;
      }
    }
  }

  function drawCardsFor(game, who, count, random) {
    const cardGame = game.cardGame;
    let drawn = 0;
    for (let i = 0; i < count; i += 1) {
      reshuffleUno(cardGame, random);
      if (cardGame.deck.length === 0) {
        break;
      }
      cardGame.hands[who].push(cardGame.deck.pop());
      drawn += 1;
    }
    return drawn;
  }

  function drawUnoCardFor(game, who, random) {
    const cardGame = game.cardGame;
    reshuffleUno(cardGame, random);
    if (cardGame.deck.length > 0) {
      cardGame.hands[who].push(cardGame.deck.pop());
      cardGame.passes = 0;
      cardGame.message = `${who === 'player' ? 'Вы взяли' : 'Бот взял'} одну карту.`;
    } else {
      cardGame.passes += 1;
      cardGame.message = 'Колода пуста — ход пропущен.';
      if (cardGame.passes >= 2) {
        finishUnoByFewestCards(game);
      }
    }
    if (!cardGame.gameOver) {
      cardGame.current = other(who);
    }
  }

  function mostCommonColor(hand) {
    const counts = {};
    hand.forEach((card) => {
      if (!unoCardKind(card).startsWith('wild')) {
        counts[card.color] = (counts[card.color] || 0) + 1;
      }
    });
    return UNO_COLORS.reduce((best, color) => (counts[color] || 0) > (counts[best] || 0) ? color : best, UNO_COLORS[0]);
  }

  function playUnoCardFor(game, who, index, random, chosenColor) {
    const cardGame = game.cardGame;
    const hand = cardGame.hands[who];
    const card = hand[index];
    const color = unoActiveColor(cardGame);
    if (!card || !isUnoPlayable(card, cardGame.discard, color, hand)) {
      cardGame.message = 'Этой картой нельзя ходить.';
      return cardGame.message;
    }
    const kind = unoCardKind(card);
    hand.splice(index, 1);
    cardGame.discardPile.push(card);
    cardGame.discard = card;
    const wildColor = UNO_COLORS.includes(chosenColor) ? chosenColor : mostCommonColor(hand) || UNO_COLORS[0];
    cardGame.activeColor = kind.startsWith('wild') ? wildColor : card.color;
    cardGame.passes = 0;
    cardGame.message = `${who === 'player' ? 'Вы положили' : 'Бот положил'} ${unoCardLabel(card)}.`;
    if (hand.length === 0) {
      finishUno(game, who);
      return cardGame.message;
    }
    if (hand.length === 1) {
      cardGame.message += ' Уно!';
    }
    const next = other(who);
    if (kind === 'draw2' || kind === 'wildDraw4') {
      const count = kind === 'draw2' ? 2 : 4;
      const drawn = drawCardsFor(game, next, count, random);
      cardGame.message += ` ${next === 'player' ? 'Вы взяли' : 'Бот взял'} ${drawn} карт(ы), ход пропущен.`;
      cardGame.current = who;
    } else if (kind === 'skip' || kind === 'reverse') {
      cardGame.current = who;
      cardGame.message += ' Соперник пропускает ход.';
    } else {
      cardGame.current = next;
    }
    cardGame.message += ` Ход: ${cardGame.current === 'player' ? 'ваш' : 'бота'}.`;
    return cardGame.message;
  }

  function playUnoCard(game, index, chosenColor, random = Math.random) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'uno' || cardGame.gameOver || cardGame.current !== 'player') {
      return '';
    }
    return playUnoCardFor(game, 'player', index, random, chosenColor);
  }

  function drawUnoCard(game, random = Math.random) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'uno' || cardGame.gameOver || cardGame.current !== 'player') {
      return '';
    }
    if (hasUnoPlayable(cardGame, 'player')) {
      cardGame.message = 'Сначала положите подходящую карту.';
      return cardGame.message;
    }
    drawUnoCardFor(game, 'player', random);
    return cardGame.message;
  }

  function runUnoBotTurn(game, random = Math.random) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'uno' || cardGame.gameOver || cardGame.current !== 'bot') {
      return cardGame ? cardGame.message : '';
    }
    if (!cardGame.hands.bot.length) {
      finishUno(game, 'bot');
      return cardGame.message;
    }
    const color = unoActiveColor(cardGame);
    const index = cardGame.hands.bot.findIndex((card) => isUnoPlayable(card, cardGame.discard, color, cardGame.hands.bot));
    if (index >= 0) {
      const card = cardGame.hands.bot[index];
      const chosenColor = unoCardKind(card).startsWith('wild') ? mostCommonColor(cardGame.hands.bot) : undefined;
      playUnoCardFor(game, 'bot', index, random, chosenColor);
    } else {
      drawUnoCardFor(game, 'bot', random);
    }
    return cardGame.message;
  }

  function makeDurakDeck() {
    const deck = [];
    DURAK_SUITS.forEach((suit) => {
      for (let rank = 6; rank <= 14; rank += 1) {
        deck.push({ suit, rank });
      }
    });
    return deck;
  }

  function durakCardRank(card) {
    const ranks = { 11: 'В', 12: 'Д', 13: 'К', 14: 'Т' };
    return ranks[card.rank] || String(card.rank);
  }

  function durakCardSymbol(card) {
    return SUIT_SYMBOLS[card.suit] || '';
  }

  function durakCardLabel(card) {
    return `${durakCardRank(card)}${durakCardSymbol(card)}`;
  }

  function durakSuitLabel(suit) {
    return `${SUIT_NAMES[suit]} ${SUIT_SYMBOLS[suit]}`;
  }

  function isDurakDefense(card, attack, trump) {
    if (!card || !attack) {
      return false;
    }
    if (attack.suit === trump) {
      return card.suit === trump && card.rank > attack.rank;
    }
    if (card.suit === trump) {
      return true;
    }
    return card.suit === attack.suit && card.rank > attack.rank;
  }

  function ensureDurakState(cardGame) {
    if (!Array.isArray(cardGame.attacks)) {
      cardGame.attacks = [];
    }
    if (!Array.isArray(cardGame.discard)) {
      cardGame.discard = [];
    }
    if (cardGame.attackCard && cardGame.attacks.length === 0) {
      cardGame.attacks.push({ card: cardGame.attackCard, defense: null });
    }
    if (!cardGame.phase) {
      cardGame.phase = cardGame.attackCard ? 'defend' : cardGame.attacks.length ? 'attackerChoice' : 'attack';
    }
    if (!Number.isInteger(cardGame.defenderStartHand)) {
      cardGame.defenderStartHand = cardGame.hands[cardGame.defender].length + (cardGame.attackCard ? 1 : 0);
    }
  }

  function currentDurakAttack(cardGame) {
    ensureDurakState(cardGame);
    return cardGame.attacks[cardGame.attacks.length - 1] || null;
  }

  function finishDurak(game, winner) {
    const cardGame = game.cardGame;
    if (cardGame.gameOver) {
      return;
    }
    cardGame.gameOver = true;
    cardGame.winner = winner;
    if (winner === 'draw') {
      cardGame.message = 'Игра закончилась — ничья.';
      return;
    }
    cardGame.message = `${winner === 'player' ? 'Вы победили' : 'Бот победил'}! +100 очков.`;
    FreeParty.awardWin(game, winner === 'player' ? 1 : 2);
  }

  function checkDurakWin(game) {
    const cardGame = game.cardGame;
    if (cardGame.gameOver || cardGame.deck.length > 0) {
      return;
    }
    if (cardGame.hands.player.length === 0 && cardGame.hands.bot.length === 0) {
      finishDurak(game, 'draw');
    } else if (cardGame.hands.player.length === 0) {
      finishDurak(game, 'player');
    } else if (cardGame.hands.bot.length === 0) {
      finishDurak(game, 'bot');
    }
  }

  function drawDurakToSix(cardGame) {
    [cardGame.attacker, cardGame.defender].forEach((who) => {
      const hand = cardGame.hands[who];
      while (hand.length < 6 && cardGame.deck.length > 0) {
        hand.push(cardGame.deck.pop());
      }
    });
  }

  function isDurakAttackAllowed(card, cardGame) {
    if (!card || cardGame.attackCard || cardGame.phase === 'defend') {
      return false;
    }
    if (cardGame.attacks.length === 0) {
      return true;
    }
    const limit = Math.min(6, cardGame.defenderStartHand);
    if (cardGame.attacks.length >= limit) {
      return false;
    }
    const ranks = new Set();
    cardGame.attacks.forEach((attack) => {
      ranks.add(attack.card.rank);
      if (attack.defense) {
        ranks.add(attack.defense.rank);
      }
    });
    return ranks.has(card.rank);
  }

  function completeDurakBout(game, succeeded) {
    const cardGame = game.cardGame;
    if (cardGame.gameOver) {
      return;
    }
    ensureDurakState(cardGame);
    const attacker = cardGame.attacker;
    const defender = cardGame.defender;
    const boutCards = [];
    cardGame.attacks.forEach((attack) => {
      boutCards.push(attack.card);
      if (attack.defense) {
        boutCards.push(attack.defense);
      }
    });
    if (succeeded) {
      cardGame.discard.push(...boutCards);
    } else {
      cardGame.hands[defender].push(...boutCards);
    }
    cardGame.attacks = [];
    cardGame.attackCard = null;
    cardGame.phase = 'attack';
    drawDurakToSix(cardGame);
    checkDurakWin(game);
    if (cardGame.gameOver) {
      return;
    }
    if (succeeded) {
      cardGame.attacker = defender;
      cardGame.defender = attacker;
    }
    cardGame.round += 1;
    cardGame.defenderStartHand = cardGame.hands[cardGame.defender].length;
    cardGame.message += ` Раунд ${cardGame.round}. Ход: ${cardGame.attacker === 'player' ? 'ваш' : 'бота'}.`;
  }

  function startDurak(game, random = Math.random) {
    const deck = shuffle(makeDurakDeck(), random);
    const hands = { player: deck.splice(0, 6), bot: deck.splice(0, 6) };
    const trumpCard = deck.pop();
    const trump = trumpCard.suit;
    deck.unshift(trumpCard);
    game.duel = null;
    game.activeLocation = 'durak';
    game.cardGame = {
      type: 'durak',
      hands,
      deck,
      discard: [],
      trump,
      trumpCard,
      attacker: 'player',
      defender: 'bot',
      attacks: [],
      attackCard: null,
      phase: 'attack',
      round: 1,
      defenderStartHand: 6,
      gameOver: false,
      winner: null,
      message: 'Ваш ход: выберите карту для атаки.'
    };
    return game.cardGame;
  }

  function addDurakAttack(game, who, index) {
    const cardGame = game.cardGame;
    ensureDurakState(cardGame);
    if (cardGame.attacker !== who || cardGame.attackCard || (cardGame.phase !== 'attack' && cardGame.phase !== 'attackerChoice')) {
      return '';
    }
    const hand = cardGame.hands[who];
    const card = hand[index];
    if (!card) {
      return '';
    }
    if (!isDurakAttackAllowed(card, cardGame)) {
      cardGame.message = cardGame.attacks.length ? 'Новая атака должна совпадать по номиналу с уже сыгранными картами.' : 'Эту карту нельзя использовать для атаки.';
      return cardGame.message;
    }
    hand.splice(index, 1);
    cardGame.attacks.push({ card, defense: null });
    cardGame.attackCard = card;
    cardGame.defender = other(who);
    cardGame.phase = 'defend';
    cardGame.message = `${who === 'player' ? 'Вы атаковали' : 'Бот атаковал'} ${durakCardLabel(card)}.`;
    return cardGame.message;
  }

  function durakAttack(game, index) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'durak' || cardGame.gameOver) {
      return '';
    }
    return addDurakAttack(game, 'player', index);
  }

  function defendDurak(game, who, index) {
    const cardGame = game.cardGame;
    ensureDurakState(cardGame);
    if (cardGame.defender !== who || !cardGame.attackCard || cardGame.phase !== 'defend') {
      return '';
    }
    const attack = currentDurakAttack(cardGame);
    const card = cardGame.hands[who][index];
    if (!card || !attack) {
      return '';
    }
    if (!isDurakDefense(card, attack.card, cardGame.trump)) {
      cardGame.message = 'Защита должна быть старше по той же масти или козырем.';
      return cardGame.message;
    }
    cardGame.hands[who].splice(index, 1);
    attack.defense = card;
    cardGame.attackCard = null;
    cardGame.phase = 'attackerChoice';
    cardGame.message = `${who === 'player' ? 'Вы защитились' : 'Бот защитился'} ${durakCardLabel(card)}.`;
    const attacker = cardGame.attacker;
    const defenderHand = cardGame.hands[who];
    const attackerHand = cardGame.hands[attacker];
    const attackLimit = Math.min(6, cardGame.defenderStartHand);
    if (defenderHand.length === 0 || attackerHand.length === 0 || cardGame.attacks.length >= attackLimit) {
      completeDurakBout(game, true);
    } else {
      cardGame.message += who === 'player' ? ' Можно добавить атаку или пройти.' : ' Ваша очередь добавить атаку или пройти.';
    }
    return cardGame.message;
  }

  function durakDefend(game, index) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'durak' || cardGame.gameOver) {
      return '';
    }
    return defendDurak(game, 'player', index);
  }

  function takeDurakFor(game, who) {
    const cardGame = game.cardGame;
    if (cardGame.gameOver) {
      return '';
    }
    ensureDurakState(cardGame);
    if (cardGame.defender !== who || !cardGame.attackCard || !cardGame.attacks.length) {
      return '';
    }
    cardGame.message = who === 'player' ? 'Вы взяли всю атаку в руку.' : 'Бот взял всю атаку в руку.';
    completeDurakBout(game, false);
    return cardGame.message;
  }

  function durakTake(game) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'durak' || cardGame.gameOver) {
      return '';
    }
    return takeDurakFor(game, 'player');
  }

  function passDurakFor(game, who) {
    const cardGame = game.cardGame;
    if (cardGame.gameOver) {
      return '';
    }
    ensureDurakState(cardGame);
    const allDefended = cardGame.attacks.length > 0 && cardGame.attacks.every((attack) => attack.defense);
    if (cardGame.attacker !== who || cardGame.attackCard || !allDefended || cardGame.phase !== 'attackerChoice') {
      return '';
    }
    cardGame.message = who === 'player' ? 'Вы прошли.' : 'Бот проходит.';
    completeDurakBout(game, true);
    return cardGame.message;
  }

  function durakPass(game) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'durak' || cardGame.gameOver) {
      return '';
    }
    return passDurakFor(game, 'player');
  }

  function durakBotDefend(game) {
    const cardGame = game.cardGame;
    ensureDurakState(cardGame);
    const attack = currentDurakAttack(cardGame);
    if (!attack || !cardGame.attackCard) {
      return;
    }
    const candidates = cardGame.hands.bot
      .map((card, index) => ({ card, index }))
      .filter(({ card }) => isDurakDefense(card, attack.card, cardGame.trump))
      .sort((a, b) => a.card.rank - b.card.rank);
    if (candidates.length > 0) {
      defendDurak(game, 'bot', candidates[0].index);
    } else {
      takeDurakFor(game, 'bot');
    }
  }

  function durakBotAttack(game, random = Math.random) {
    const cardGame = game.cardGame;
    ensureDurakState(cardGame);
    if (cardGame.attacker !== 'bot' || cardGame.attackCard) {
      return;
    }
    if (!cardGame.hands.bot.length) {
      drawDurakToSix(cardGame);
      checkDurakWin(game);
      return;
    }
    if (cardGame.phase === 'attackerChoice' && cardGame.attacks.length > 0) {
      const index = cardGame.hands.bot.findIndex((card) => isDurakAttackAllowed(card, cardGame));
      if (index >= 0 && random() < 0.35) {
        addDurakAttack(game, 'bot', index);
      } else {
        passDurakFor(game, 'bot');
      }
      return;
    }
    addDurakAttack(game, 'bot', 0);
  }

  function runDurakBot(game, random = Math.random) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'durak') {
      return '';
    }
    ensureDurakState(cardGame);
    if (!cardGame.attackCard && cardGame.attacks.length === 0) {
      checkDurakWin(game);
    }
    let guard = 0;
    while (!cardGame.gameOver && guard < 20) {
      if (cardGame.defender === 'bot' && cardGame.attackCard) {
        durakBotDefend(game);
      } else if (cardGame.attacker === 'bot' && !cardGame.attackCard && (cardGame.phase === 'attack' || cardGame.phase === 'attackerChoice')) {
        durakBotAttack(game, random);
      } else {
        break;
      }
      guard += 1;
    }
    return cardGame.message;
  }

  return {
    startUno,
    playUnoCard,
    drawUnoCard,
    runUnoBotTurn,
    isUnoPlayable,
    hasUnoPlayable,
    unoCardLabel,
    unoCardKind,
    unoCardRank,
    unoCardSymbol,
    makeUnoDeck,
    startDurak,
    durakAttack,
    durakDefend,
    durakTake,
    durakPass,
    runDurakBot,
    isDurakDefense,
    isDurakAttackAllowed,
    durakCardLabel,
    durakCardRank,
    durakCardSymbol,
    durakSuitLabel,
    makeDurakDeck
  };
});
