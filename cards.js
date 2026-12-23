(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./game.js'));
  } else {
    root.FreePartyCards = factory(root.FreeParty);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (FreeParty) {
  const UNO_COLORS = ['red', 'blue', 'green', 'yellow'];
  const UNO_COLOR_NAMES = { red: 'красная', blue: 'синяя', green: 'зелёная', yellow: 'жёлтая' };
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

  function makeUnoDeck() {
    const deck = [];
    UNO_COLORS.forEach((color) => {
      for (let rank = 0; rank <= 9; rank += 1) {
        deck.push({ color, rank });
      }
    });
    return deck;
  }

  function unoCardLabel(card) {
    return `${card.rank} ${UNO_COLOR_NAMES[card.color]}`;
  }

  function isUnoPlayable(card, top) {
    return card.color === top.color || card.rank === top.rank;
  }

  function hasUnoPlayable(cardGame, who) {
    return cardGame.hands[who].some((card) => isUnoPlayable(card, cardGame.discard));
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
    const hands = { player: deck.splice(0, 5), bot: deck.splice(0, 5) };
    const firstDiscard = deck.pop();
    game.duel = null;
    game.cardGame = {
      type: 'uno',
      hands,
      deck,
      discardPile: [firstDiscard],
      discard: firstDiscard,
      current: 'player',
      passes: 0,
      gameOver: false,
      winner: null,
      message: 'Ваш ход: выберите карту того же цвета или номера.'
    };
    return game.cardGame;
  }

  function reshuffleUno(cardGame, random) {
    if (cardGame.deck.length === 0 && cardGame.discardPile.length > 1) {
      const top = cardGame.discardPile[cardGame.discardPile.length - 1];
      cardGame.deck = shuffle(cardGame.discardPile.slice(0, -1), random);
      cardGame.discardPile = [top];
      cardGame.discard = top;
    }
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
      cardGame.current = who === 'player' ? 'bot' : 'player';
    }
  }

  function playUnoCardFor(game, who, index) {
    const cardGame = game.cardGame;
    const card = cardGame.hands[who][index];
    if (!card || !isUnoPlayable(card, cardGame.discard)) {
      cardGame.message = 'Этой картой нельзя ходить: нужен тот же цвет или номер.';
      return cardGame.message;
    }
    cardGame.hands[who].splice(index, 1);
    cardGame.discardPile.push(card);
    cardGame.discard = card;
    cardGame.passes = 0;
    cardGame.message = `${who === 'player' ? 'Вы положили' : 'Бот положил'} ${unoCardLabel(card)}.`;
    if (cardGame.hands[who].length === 0) {
      finishUno(game, who);
      return cardGame.message;
    }
    if (cardGame.hands[who].length === 1) {
      cardGame.message += ' Уно!';
    }
    cardGame.current = who === 'player' ? 'bot' : 'player';
    cardGame.message += ` Ход: ${cardGame.current === 'player' ? 'ваш' : 'бота'}.`;
    return cardGame.message;
  }

  function playUnoCard(game, index) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'uno' || cardGame.gameOver || cardGame.current !== 'player') {
      return '';
    }
    return playUnoCardFor(game, 'player', index);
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
    const index = cardGame.hands.bot.findIndex((card) => isUnoPlayable(card, cardGame.discard));
    if (index >= 0) {
      playUnoCardFor(game, 'bot', index);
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

  function durakCardLabel(card) {
    const ranks = { 11: 'В', 12: 'Д', 13: 'К', 14: 'Туз' };
    return `${ranks[card.rank] || card.rank}${SUIT_SYMBOLS[card.suit]}`;
  }

  function durakSuitLabel(suit) {
    return `${SUIT_NAMES[suit]} ${SUIT_SYMBOLS[suit]}`;
  }

  function isDurakDefense(card, attack, trump) {
    return card.rank === attack.rank || card.suit === trump;
  }

  function finishDurak(game, winner) {
    const cardGame = game.cardGame;
    if (cardGame.gameOver) {
      return;
    }
    cardGame.gameOver = true;
    cardGame.winner = winner;
    if (winner === 'draw') {
      cardGame.message = 'Раунды закончились — ничья.';
      return;
    }
    cardGame.message = `${winner === 'player' ? 'Вы победили' : 'Бот победил'}! +100 очков.`;
    FreeParty.awardWin(game, winner === 'player' ? 1 : 2);
  }

  function checkDurakWin(game) {
    const cardGame = game.cardGame;
    if (cardGame.gameOver) {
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

  function finishDurakByFewestCards(game) {
    const cardGame = game.cardGame;
    if (cardGame.hands.player.length < cardGame.hands.bot.length) {
      finishDurak(game, 'player');
    } else if (cardGame.hands.bot.length < cardGame.hands.player.length) {
      finishDurak(game, 'bot');
    } else {
      finishDurak(game, 'draw');
    }
  }

  function switchDurakRoles(cardGame) {
    const previousAttacker = cardGame.attacker;
    cardGame.attacker = cardGame.defender;
    cardGame.defender = previousAttacker;
    cardGame.attackCard = null;
  }

  function completeDurakRound(game) {
    const cardGame = game.cardGame;
    if (cardGame.gameOver) {
      return;
    }
    cardGame.round += 1;
    switchDurakRoles(cardGame);
    checkDurakWin(game);
    if (cardGame.gameOver) {
      return;
    }
    if (cardGame.round > cardGame.maxRounds) {
      finishDurakByFewestCards(game);
      return;
    }
    cardGame.message += ` Раунд ${cardGame.round}/${cardGame.maxRounds}. Ход: ${cardGame.attacker === 'player' ? 'ваш' : 'бота'}.`;
  }

  function startDurak(game, random = Math.random) {
    const deck = shuffle(makeDurakDeck(), random);
    const hands = { player: deck.splice(0, 6), bot: deck.splice(0, 6) };
    const trump = DURAK_SUITS[Math.floor(random() * DURAK_SUITS.length)];
    game.duel = null;
    game.cardGame = {
      type: 'durak',
      hands,
      deck,
      discard: [],
      trump,
      attacker: 'player',
      defender: 'bot',
      attackCard: null,
      round: 1,
      maxRounds: 6,
      gameOver: false,
      winner: null,
      message: 'Ваш ход: выберите карту для атаки.'
    };
    return game.cardGame;
  }

  function durakAttack(game, index) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'durak' || cardGame.gameOver || cardGame.attacker !== 'player' || cardGame.attackCard) {
      return '';
    }
    const card = cardGame.hands.player[index];
    if (!card) {
      return '';
    }
    cardGame.hands.player.splice(index, 1);
    cardGame.attackCard = card;
    cardGame.defender = 'bot';
    cardGame.message = `Вы атаковали ${durakCardLabel(card)}. Бот защищается.`;
    return cardGame.message;
  }

  function durakDefend(game, index) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'durak' || cardGame.gameOver || cardGame.defender !== 'player' || !cardGame.attackCard) {
      return '';
    }
    const card = cardGame.hands.player[index];
    if (!card) {
      return '';
    }
    if (!isDurakDefense(card, cardGame.attackCard, cardGame.trump)) {
      cardGame.message = 'Этой картой нельзя защититься: нужен тот же номер или козырь.';
      return cardGame.message;
    }
    cardGame.hands.player.splice(index, 1);
    cardGame.discard.push(cardGame.attackCard, card);
    cardGame.message = `Вы защитились ${durakCardLabel(card)}.`;
    completeDurakRound(game);
    return cardGame.message;
  }

  function durakTake(game) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'durak' || cardGame.gameOver || cardGame.defender !== 'player' || !cardGame.attackCard) {
      return '';
    }
    cardGame.hands.player.push(cardGame.attackCard);
    cardGame.message = 'Вы взяли атаку в руку.';
    completeDurakRound(game);
    return cardGame.message;
  }

  function durakBotDefend(game) {
    const cardGame = game.cardGame;
    const attack = cardGame.attackCard;
    const index = cardGame.hands.bot.findIndex((card) => isDurakDefense(card, attack, cardGame.trump));
    if (index >= 0) {
      const card = cardGame.hands.bot.splice(index, 1)[0];
      cardGame.discard.push(attack, card);
      cardGame.message = `Бот защитился ${durakCardLabel(card)}.`;
    } else {
      cardGame.hands.bot.push(attack);
      cardGame.message = 'Бот не смог защититься и взял атаку.';
    }
    completeDurakRound(game);
  }

  function durakBotAttack(game) {
    const cardGame = game.cardGame;
    if (!cardGame.hands.bot.length) {
      checkDurakWin(game);
      if (!cardGame.gameOver) {
        finishDurak(game, 'bot');
      }
      return;
    }
    const card = cardGame.hands.bot.shift();
    cardGame.attackCard = card;
    cardGame.defender = 'player';
    cardGame.message = `Бот атаковал ${durakCardLabel(card)}. Ваша очередь защищаться.`;
  }

  function runDurakBot(game) {
    const cardGame = game.cardGame;
    if (!cardGame || cardGame.type !== 'durak') {
      return '';
    }
    let guard = 0;
    while (!cardGame.gameOver && guard < 4) {
      if (cardGame.defender === 'bot' && cardGame.attackCard) {
        durakBotDefend(game);
      } else if (cardGame.attacker === 'bot' && !cardGame.attackCard) {
        durakBotAttack(game);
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
    startDurak,
    durakAttack,
    durakDefend,
    durakTake,
    runDurakBot,
    isDurakDefense,
    durakCardLabel,
    durakSuitLabel
  };
});
