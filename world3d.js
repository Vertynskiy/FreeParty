(function (root, factory) {
  const api = factory(root.THREE);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.FreePartyWorld3D = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE) {
  function createWorld3D(canvas, game, logic, config = {}) {
    if (!THREE) {
      return null;
    }
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    } catch {
      return null;
    }
    const width = logic.WORLD_WIDTH;
    const height = logic.WORLD_HEIGHT;
    const aspect = width / height;
    renderer.setPixelRatio(Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    function createScene(background) {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(background);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa66, 2.2));
      const sun = new THREE.DirectionalLight(0xffffff, 3);
      sun.position.set(250, 600, 150);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.left = -700;
      sun.shadow.camera.right = 700;
      sun.shadow.camera.top = 700;
      sun.shadow.camera.bottom = -700;
      sun.shadow.camera.near = 0.5;
      sun.shadow.camera.far = 1500;
      sun.shadow.camera.updateProjectionMatrix();
      scene.add(sun);
      return scene;
    }

    const scene = createScene('#8ee7ff');
    const sessionScene = createScene('#8ee7ff');
    const viewHeight = 800;
    const camera = new THREE.OrthographicCamera(-viewHeight * aspect / 2, viewHeight * aspect / 2, viewHeight / 2, -viewHeight / 2, 0.1, 2500);
    camera.position.set(width / 2 + 650, 650, height / 2 + 650);
    camera.lookAt(width / 2, 0, height / 2);
    const sessionCamera = new THREE.PerspectiveCamera(55, aspect, 0.1, 2500);
    let firstPerson = false;

    function material(color) {
      return new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0 });
    }

    function mesh(geometry, color, x, y, z, parent = scene) {
      const item = new THREE.Mesh(geometry, material(color));
      item.position.set(x, y, z);
      item.castShadow = true;
      item.receiveShadow = true;
      parent.add(item);
      return item;
    }

    function updateLabel(sprite, text, color = '#37474f') {
      const { canvas: labelCanvas, context, texture } = sprite.userData.label;
      context.clearRect(0, 0, labelCanvas.width, labelCanvas.height);
      context.fillStyle = 'rgba(255,255,255,0.94)';
      context.fillRect(0, 0, labelCanvas.width, labelCanvas.height);
      context.fillStyle = color;
      context.font = 'bold 72px system-ui';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(text, labelCanvas.width / 2, labelCanvas.height / 2, labelCanvas.width - 48);
      sprite.userData.label.text = text;
      texture.needsUpdate = true;
    }

    function makeLabel(text, color = '#4527a0') {
      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 1024;
      labelCanvas.height = 256;
      const context = labelCanvas.getContext('2d');
      const texture = new THREE.CanvasTexture(labelCanvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      if (renderer.capabilities && renderer.capabilities.getMaxAnisotropy) {
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      }
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
      sprite.userData.label = { canvas: labelCanvas, context, texture };
      sprite.scale.set(220, 55, 1);
      sprite.renderOrder = 20;
      updateLabel(sprite, text, color);
      return sprite;
    }

    const ground = mesh(new THREE.BoxGeometry(width, 20, height), '#7ed957', width / 2, -10, height / 2);
    ground.castShadow = false;
    const verticalRoad = mesh(new THREE.BoxGeometry(96, 2, height), '#ffd166', width / 2, 1, height / 2);
    verticalRoad.castShadow = false;
    const horizontalRoad = mesh(new THREE.BoxGeometry(width, 2, 70), '#ffd166', width / 2, 1, height / 2);
    horizontalRoad.castShadow = false;
    const pond = mesh(new THREE.CylinderGeometry(70, 70, 4, 32), '#4cc9f0', 800, 3, 275);
    pond.scale.z = 0.55;
    pond.castShadow = false;

    (config.buildings || []).forEach((building) => {
      const depth = 80;
      const maxSize = Math.max(building.width, depth);
      mesh(new THREE.BoxGeometry(building.width, building.height, depth), building.color, building.x + building.width / 2, building.height / 2, building.y + depth / 2);
      const roof = mesh(new THREE.ConeGeometry(maxSize * 0.72, 48, 4), building.roof, building.x + building.width / 2, building.height + 24, building.y + depth / 2);
      roof.rotation.y = Math.PI / 4;
      roof.scale.x = building.width / maxSize;
      roof.scale.z = depth / maxSize;
      mesh(new THREE.BoxGeometry(28, 38, 3), '#6d4c41', building.x + building.width / 2, 19, building.y + depth + 2);
      mesh(new THREE.BoxGeometry(26, 26, 3), '#fff7d6', building.x + 32, building.height * 0.58, building.y + depth + 2);
      mesh(new THREE.BoxGeometry(26, 26, 3), '#fff7d6', building.x + building.width - 32, building.height * 0.58, building.y + depth + 2);
      const label = makeLabel(building.name);
      label.position.set(building.x + building.width / 2, building.height + 78, building.y + depth / 2);
      scene.add(label);
    });

    (config.trees || []).forEach((tree) => {
      mesh(new THREE.CylinderGeometry(6, 8, 35, 8), '#8d5a2b', tree.x, 17.5, tree.y);
      const canopy = mesh(new THREE.IcosahedronGeometry(30, 1), '#2ecc71', tree.x, 55, tree.y);
      canopy.scale.y = 0.85;
      mesh(new THREE.IcosahedronGeometry(15, 1), '#7bed9f', tree.x - 8, 68, tree.y - 5);
    });

    (config.flowers || []).forEach(([x, y, color]) => {
      mesh(new THREE.CylinderGeometry(2, 2, 12, 6), '#238b45', x, 6, y);
      mesh(new THREE.SphereGeometry(7, 8, 6), color, x, 14, y);
    });

    function makeLimb(width, length, color, x, y, parent) {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      parent.add(pivot);
      mesh(new THREE.BoxGeometry(width, length, width), color, 0, -length / 2, 0, pivot);
      return pivot;
    }

    function createCharacter(data, index, isPlayer = false, parent = scene) {
      const group = new THREE.Group();
      parent.add(group);
      const shirt = data.shirt || data.color || '#4d96ff';
      const skin = data.skin || '#ffd1b3';
      const hair = data.hair || '#3b2f2f';
      const pants = data.pants || '#34495e';
      mesh(new THREE.BoxGeometry(32, 38, 20), shirt, 0, 48, 0, group);
      const head = mesh(new THREE.SphereGeometry(17, 16, 12), skin, 0, 79, 0, group);
      const hairMesh = mesh(new THREE.SphereGeometry(18, 16, 8), hair, 0, 88, -2, group);
      hairMesh.scale.y = 0.55;
      mesh(new THREE.SphereGeometry(2.5, 8, 6), '#263238', -6, 80, 16, group);
      mesh(new THREE.SphereGeometry(2.5, 8, 6), '#263238', 6, 80, 16, group);
      const leftLeg = makeLimb(8, 28, pants, -8, 28, group);
      const rightLeg = makeLimb(8, 28, pants, 8, 28, group);
      const leftArm = makeLimb(7, 30, skin, -20, 64, group);
      const rightArm = makeLimb(7, 30, skin, 20, 64, group);
      const nameLabel = makeLabel(isPlayer ? 'Вы' : data.name || 'Игрок');
      nameLabel.position.set(0, 126, 0);
      nameLabel.scale.set(140, 36, 1);
      group.add(nameLabel);
      const emotionLabel = makeLabel(data.emotion || 'нейтральный', '#37474f');
      emotionLabel.position.set(0, 103, 0);
      emotionLabel.scale.set(170, 42, 1);
      emotionLabel.visible = !isPlayer;
      group.add(emotionLabel);
      group.position.set(data.x, 0, data.y);
      return { group, head, leftLeg, rightLeg, leftArm, rightArm, emotionLabel, data, index, isPlayer, lastEmotion: data.emotion };
    }

    const npcEntries = game.npcs.map((npc, index) => createCharacter(npc, index));
    const playerEntry = createCharacter(game.player, 5, true);
    const tablePlayerEntry = createCharacter({ x: 480, y: 430, skin: '#ffd1b3', hair: '#3b2f2f', shirt: '#4d96ff', pants: '#34495e', emotion: 'нейтральный' }, 8, true, sessionScene);
    const tableBotEntry = createCharacter({ x: 480, y: 170, skin: '#e7b58c', hair: '#26344d', shirt: '#ff6b9d', pants: '#7154b8', name: 'Бот', emotion: 'нейтральный' }, 9, false, sessionScene);
    const tableEntries = [tablePlayerEntry, tableBotEntry];

    const locationEntries = game.locations.map((location) => {
      const group = new THREE.Group();
      group.position.set(location.x, 0, location.y);
      scene.add(group);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(28, 4, 8, 24), new THREE.MeshBasicMaterial({ color: '#fff176' }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 4;
      group.add(ring);
      const label = makeLabel(`${location.icon} ${location.name}`);
      label.position.set(0, 58, 0);
      label.scale.set(240, 48, 1);
      group.add(label);
      return { location, group, ring, label };
    });

    mesh(new THREE.BoxGeometry(1000, 20, 700), '#6d4c41', 480, -10, 300, sessionScene);
    mesh(new THREE.BoxGeometry(1000, 300, 20), '#b388ff', 480, 150, 70, sessionScene);
    mesh(new THREE.BoxGeometry(20, 300, 700), '#4cc9f0', -20, 150, 300, sessionScene);
    mesh(new THREE.BoxGeometry(20, 300, 700), '#4cc9f0', 980, 150, 300, sessionScene);

    const tableGroup = new THREE.Group();
    tableGroup.position.set(480, 0, 300);
    sessionScene.add(tableGroup);
    const tableTop = mesh(new THREE.CylinderGeometry(220, 220, 18, 48), '#8d5a2b', 0, 45, 0, tableGroup);
    tableTop.scale.z = 0.55;
    const felt = mesh(new THREE.CylinderGeometry(200, 200, 4, 48), '#20c997', 0, 56, 0, tableGroup);
    felt.scale.z = 0.55;
    [-150, 150].forEach((x) => {
      [-50, 50].forEach((z) => mesh(new THREE.CylinderGeometry(12, 12, 45, 12), '#6d4c41', x, 22, z, tableGroup));
    });
    const tableLabel = makeLabel('Игровой стол');
    tableLabel.position.set(0, 128, 0);
    tableGroup.add(tableLabel);

    const cardGroup = new THREE.Group();
    sessionScene.add(cardGroup);
    let cardMeshes = [];
    let hoveredCard = null;
    let lastCardGame = null;

    function cardTexture(card, type, back = false) {
      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 256;
      labelCanvas.height = 384;
      const context = labelCanvas.getContext('2d');
      if (back) {
        context.fillStyle = '#7c4dff';
        context.fillRect(0, 0, 256, 384);
        context.strokeStyle = '#ffffff';
        context.lineWidth = 14;
        context.strokeRect(7, 7, 242, 370);
        context.fillStyle = '#ffffff';
        context.font = 'bold 100px system-ui';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText('FP', 128, 192);
      } else {
        let background = '#ffffff';
        let foreground = '#263238';
        let rank = '';
        let symbol = '';
        if (type === 'uno') {
          const kind = card.kind || (typeof card.rank === 'number' ? 'number' : card.rank);
          const colors = { red: '#ff4757', blue: '#008cff', green: '#00c853', yellow: '#ffd000', wild: '#9d4edd' };
          const ranks = { skip: '⊘', reverse: '⇄', draw2: '+2', wild: '★', wildDraw4: '+4' };
          background = colors[card.color] || '#ffffff';
          foreground = '#ffffff';
          rank = ranks[kind] || String(card.rank);
          symbol = kind && kind.startsWith('wild') ? '★' : '●';
          if (card.color === 'wild' && context.createLinearGradient) {
            const gradient = context.createLinearGradient(0, 0, 256, 384);
            if (gradient && typeof gradient.addColorStop === 'function') {
              gradient.addColorStop(0, '#ff5d8f');
              gradient.addColorStop(0.5, '#9d4edd');
              gradient.addColorStop(1, '#00b4d8');
              background = gradient;
            }
          }
        } else {
          const ranks = { 11: 'В', 12: 'Д', 13: 'К', 14: 'Т' };
          const suits = { hearts: '♥', diamonds: '♦', clubs: '♣', spades: '♠' };
          rank = ranks[card.rank] || String(card.rank);
          symbol = suits[card.suit] || '';
          foreground = card.suit === 'hearts' || card.suit === 'diamonds' ? '#e53935' : '#263238';
        }
        context.fillStyle = background;
        context.fillRect(0, 0, 256, 384);
        context.strokeStyle = '#ffffff';
        context.lineWidth = 14;
        context.strokeRect(7, 7, 242, 370);
        context.fillStyle = foreground;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = 'bold 104px system-ui';
        context.fillText(rank, 128, 145, 220);
        context.font = 'bold 92px system-ui';
        context.fillText(symbol, 128, 275, 220);
      }
      const texture = new THREE.CanvasTexture(labelCanvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      if (renderer.capabilities && renderer.capabilities.getMaxAnisotropy) {
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      }
      return texture;
    }

    function addCard(card, type, x, z, options = {}) {
      const faceMaterial = new THREE.MeshStandardMaterial({ map: cardTexture(card, type, options.back), roughness: 0.65 });
      const sideMaterial = material(options.disabled || options.back ? '#888888' : '#ffffff');
      if (options.disabled) {
        faceMaterial.color.set('#888888');
      }
      const item = new THREE.Mesh(new THREE.BoxGeometry(42, 2, 58), [sideMaterial, sideMaterial, faceMaterial, sideMaterial, sideMaterial, sideMaterial]);
      item.position.set(x, options.y || 64, z);
      item.rotation.y = options.rotation || 0;
      item.castShadow = true;
      item.receiveShadow = true;
      item.userData = { handIndex: options.handIndex, baseY: item.position.y };
      cardGroup.add(item);
      if (options.handIndex !== undefined) {
        cardMeshes.push(item);
      }
      return item;
    }

    function addCardLabel(text, x, y, z, scale = 80) {
      const label = makeLabel(text);
      label.position.set(x, y, z);
      label.scale.set(scale, scale * 0.25, 1);
      cardGroup.add(label);
    }

    function isCardDisabled(cardGame, index) {
      const api = config.cards;
      if (!api) {
        return false;
      }
      const card = cardGame.hands.player[index];
      if (cardGame.gameOver) {
        return true;
      }
      if (cardGame.type === 'uno') {
        return cardGame.current !== 'player' || !api.isUnoPlayable(card, cardGame.discard, cardGame.activeColor, cardGame.hands.player);
      }
      const canDefend = cardGame.defender === 'player' && Boolean(cardGame.attackCard);
      const canAttack = cardGame.attacker === 'player' && !cardGame.attackCard && (cardGame.phase === 'attack' || cardGame.phase === 'attackerChoice');
      if (canDefend) {
        return !api.isDurakDefense(card, cardGame.attackCard, cardGame.trump);
      }
      if (canAttack) {
        return !api.isDurakAttackAllowed(card, cardGame);
      }
      return true;
    }

    function syncCards(cardGame) {
      lastCardGame = cardGame;
      cardGroup.clear();
      cardMeshes = [];
      hoveredCard = null;
      if (!cardGame) {
        return;
      }
      const type = cardGame.type;
      if (cardGame.deck.length) {
        addCard(null, type, 390, 300, { back: true });
      }
      addCardLabel(String(cardGame.deck.length), 390, 102, 300, 60);
      const botCards = Math.min(cardGame.hands.bot.length, 7);
      for (let index = 0; index < botCards; index += 1) {
        addCard(null, type, 480 + (index - (botCards - 1) / 2) * 28, 210, { back: true, rotation: (index - (botCards - 1) / 2) * 0.08 });
      }
      addCardLabel(`Бот: ${cardGame.hands.bot.length}`, 480, 102, 190, 110);
      const discard = type === 'durak' ? cardGame.discard[cardGame.discard.length - 1] : cardGame.discard;
      if (discard) {
        addCard(discard, type, 570, 300, {});
      }
      const hand = cardGame.hands.player;
      hand.forEach((card, index) => {
        const offset = index - (hand.length - 1) / 2;
        addCard(card, type, 480 + offset * 52, 390 + Math.abs(offset) * 8, {
          handIndex: index,
          disabled: isCardDisabled(cardGame, index),
          rotation: -offset * 0.08
        });
      });
      if (type === 'durak') {
        cardGame.attacks.forEach((attack, index) => {
          addCard(attack.card, type, 400 + index * 70, 255, {});
          if (attack.defense) {
            addCard(attack.defense, type, 400 + index * 70, 345, {});
          }
        });
        addCardLabel(`Козырь: ${cardGame.trump}`, 570, 105, 365, 130);
      } else {
        addCardLabel(`Цвет: ${cardGame.activeColor}`, 570, 105, 365, 130);
      }
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function pickCard(event) {
      if (!game.cardGame || !cardMeshes.length || !canvas.getBoundingClientRect) {
        return null;
      }
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, sessionCamera);
      const hits = raycaster.intersectObjects(cardMeshes, false);
      return hits.length ? hits[0].object : null;
    }

    if (canvas.addEventListener) {
      canvas.addEventListener('pointermove', (event) => {
        hoveredCard = pickCard(event);
        if (canvas.style) {
          canvas.style.cursor = hoveredCard ? 'pointer' : 'default';
        }
      });
      canvas.addEventListener('pointerleave', () => { hoveredCard = null; });
      canvas.addEventListener('pointerdown', (event) => {
        if (event.button !== undefined && event.button !== 0) {
          return;
        }
        const card = pickCard(event);
        if (card && card.userData.handIndex !== undefined && config.onCardSelect) {
          config.onCardSelect(card.userData.handIndex);
        }
      });
    }

    const shootingGroup = new THREE.Group();
    sessionScene.add(shootingGroup);
    const targetGroup = new THREE.Group();
    targetGroup.position.set(480, 110, 190);
    shootingGroup.add(targetGroup);
    [70, 50, 30].forEach((radius, index) => {
      const ring = mesh(new THREE.CylinderGeometry(radius, radius, 3, 32), index % 2 ? '#ffffff' : '#ff4757', 0, 0, -index * 2, targetGroup);
      ring.rotation.x = Math.PI / 2;
    });
    mesh(new THREE.BoxGeometry(18, 14, 70), '#263238', 480, 65, 390, shootingGroup);
    shootingGroup.visible = false;

    const rouletteGroup = new THREE.Group();
    sessionScene.add(rouletteGroup);
    const rouletteWheel = mesh(new THREE.CylinderGeometry(90, 90, 20, 32), '#7c4dff', 480, 70, 300, rouletteGroup);
    mesh(new THREE.CylinderGeometry(65, 65, 4, 32), '#ffca28', 480, 82, 300, rouletteGroup);
    const rouletteBall = mesh(new THREE.SphereGeometry(10, 12, 8), '#ffffff', 580, 95, 300, rouletteGroup);
    rouletteGroup.visible = false;

    function resetCharacter(entry) {
      entry.group.rotation.set(0, 0, 0);
      entry.head.rotation.set(0, 0, 0);
      entry.leftLeg.rotation.set(0, 0, 0);
      entry.rightLeg.rotation.set(0, 0, 0);
      entry.leftArm.rotation.set(0, 0, 0);
      entry.rightArm.rotation.set(0, 0, 0);
    }

    function updateCharacter(entry, time, effect) {
      const data = entry.data;
      resetCharacter(entry);
      entry.group.position.set(data.x, 0, data.y);
      if (entry.isPlayer) {
        const directions = { down: 0, left: -Math.PI / 2, right: Math.PI / 2, up: Math.PI };
        entry.group.rotation.y = directions[data.direction] || 0;
      }
      const moving = entry.isPlayer && game.player.moving && !game.duel && !game.cardGame;
      if (moving) {
        const swing = Math.sin(time / 90) * 0.65;
        entry.leftLeg.rotation.x = swing;
        entry.rightLeg.rotation.x = -swing;
        entry.leftArm.rotation.x = -swing * 0.7;
        entry.rightArm.rotation.x = swing * 0.7;
        entry.group.position.y = Math.abs(Math.sin(time / 90)) * 2;
      } else {
        entry.group.position.y = Math.sin(time / 280 + entry.index) * 0.8;
      }
      let animation = null;
      let progress = 0;
      if (effect && effect.lastInteraction && time < effect.until && !game.cardGame && !game.duel) {
        const last = effect.lastInteraction;
        const target = !entry.isPlayer && last.index === entry.index;
        const actor = entry.isPlayer && last.actor === 'player' && last.action === 'kick';
        if (target || actor) {
          animation = last.emotion || last.action;
          progress = Math.max(0, Math.min(1, (time - effect.started) / Math.max(1, effect.until - effect.started)));
        }
      }
      if (animation === 'dance') {
        entry.group.rotation.z = Math.sin(time / 120) * 0.16;
        entry.leftArm.rotation.z = -2.2 + Math.sin(time / 120) * 0.25;
        entry.rightArm.rotation.z = 2.2 - Math.sin(time / 120) * 0.25;
      } else if (animation === 'wave') {
        entry.rightArm.rotation.z = 2.4 + Math.sin(time / 100) * 0.25;
      } else if (animation === 'laugh') {
        entry.group.rotation.z = Math.sin(time / 70) * 0.08;
        entry.group.position.y = Math.abs(Math.sin(time / 100)) * 4;
      } else if (animation === 'sad') {
        entry.head.rotation.x = 0.35;
        entry.group.rotation.z = 0.08;
      } else if (animation === 'surprise') {
        entry.group.position.y = Math.sin(progress * Math.PI) * 18;
      } else if (animation === 'kick') {
        const swing = Math.sin(progress * Math.PI);
        if (entry.isPlayer) {
          entry.rightLeg.rotation.x = -swing * 1.2;
          entry.group.rotation.x = -swing * 0.12;
        } else {
          entry.group.rotation.z = swing * 0.25;
          entry.group.position.y = swing * 10;
        }
      }
      if (entry.lastEmotion !== data.emotion) {
        updateLabel(entry.emotionLabel, data.emotion || 'нейтральный');
        entry.lastEmotion = data.emotion;
      }
    }

    function updateSession(time) {
      const cardActive = Boolean(game.cardGame);
      const duelActive = Boolean(game.duel);
      tableGroup.visible = true;
      tableEntries.forEach((entry) => {
        entry.group.visible = !firstPerson || entry !== tablePlayerEntry;
        updateCharacter(entry, time, null);
      });
      cardGroup.visible = cardActive;
      shootingGroup.visible = duelActive && game.duel.mode === 'shooting';
      rouletteGroup.visible = duelActive && game.duel.mode === 'roulette';
      if (shootingGroup.visible) {
        const action = game.duel.lastAction;
        const pulse = action && action.type === 'shot' ? 1 + Math.sin(time / 80) * 0.06 : 1;
        targetGroup.scale.set(pulse, pulse, pulse);
      }
      if (rouletteGroup.visible) {
        rouletteWheel.rotation.y = time / 500;
        rouletteBall.position.x = 480 + Math.cos(time / 300) * 100;
        rouletteBall.position.z = 300 + Math.sin(time / 300) * 100;
      }
      if (firstPerson) {
        sessionCamera.position.set(480, 190, 500);
        sessionCamera.lookAt(480, 60, 260);
      } else {
        sessionCamera.position.set(800, 420, 650);
        sessionCamera.lookAt(480, 40, 300);
      }
      cardMeshes.forEach((item) => {
        item.position.y = item.userData.baseY + (item === hoveredCard ? 10 : 0);
      });
    }

    function update(time, delta, effect) {
      const sessionActive = Boolean(game.cardGame || game.duel);
      npcEntries.forEach((entry) => {
        entry.group.visible = !sessionActive;
        updateCharacter(entry, time, effect);
      });
      playerEntry.group.visible = !sessionActive;
      updateCharacter(playerEntry, time, effect);
      locationEntries.forEach((entry, index) => {
        entry.group.visible = !sessionActive;
        const nearby = game.nearbyLocationIndex === index;
        const scale = nearby ? 1.15 + Math.sin(time / 180) * 0.08 : 1;
        entry.ring.scale.set(scale, scale, scale);
        entry.ring.material.color.set(nearby ? '#fff176' : '#ffffff');
      });
      if (game.cardGame !== lastCardGame) {
        syncCards(game.cardGame);
      }
      if (sessionActive) {
        updateSession(time);
        renderer.render(sessionScene, sessionCamera);
      } else {
        renderer.render(scene, camera);
      }
    }

    function toggleView() {
      firstPerson = !firstPerson;
      return firstPerson;
    }

    return { update, syncCards, toggleView, scene, camera, sessionScene, sessionCamera, cardGroup, renderer };
  }

  return { createWorld3D };
});
