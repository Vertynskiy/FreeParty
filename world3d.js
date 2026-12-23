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
    renderer.setPixelRatio(Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#8ee7ff');
    const viewHeight = 800;
    const aspect = width / height;
    const camera = new THREE.OrthographicCamera(-viewHeight * aspect / 2, viewHeight * aspect / 2, viewHeight / 2, -viewHeight / 2, 0.1, 2500);
    camera.position.set(width / 2 + 650, 650, height / 2 + 650);
    camera.lookAt(width / 2, 0, height / 2);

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
      context.fillStyle = 'rgba(255,255,255,0.92)';
      context.fillRect(0, 0, labelCanvas.width, labelCanvas.height);
      context.fillStyle = color;
      context.font = 'bold 42px system-ui';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(text, labelCanvas.width / 2, labelCanvas.height / 2, labelCanvas.width - 24);
      sprite.userData.label.text = text;
      texture.needsUpdate = true;
    }

    function makeLabel(text, color = '#4527a0') {
      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 512;
      labelCanvas.height = 128;
      const context = labelCanvas.getContext('2d');
      const texture = new THREE.CanvasTexture(labelCanvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
      sprite.userData.label = { canvas: labelCanvas, context, texture };
      sprite.scale.set(170, 42, 1);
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

    function createCharacter(data, index, isPlayer = false) {
      const group = new THREE.Group();
      scene.add(group);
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
      nameLabel.scale.set(110, 28, 1);
      group.add(nameLabel);
      const emotionLabel = makeLabel(data.emotion || 'нейтральный', '#37474f');
      emotionLabel.position.set(0, 103, 0);
      emotionLabel.scale.set(140, 35, 1);
      emotionLabel.visible = !isPlayer;
      group.add(emotionLabel);
      group.position.set(data.x, 0, data.y);
      return { group, head, leftLeg, rightLeg, leftArm, rightArm, emotionLabel, data, index, isPlayer, lastEmotion: data.emotion };
    }

    const npcEntries = game.npcs.map((npc, index) => createCharacter(npc, index));
    const playerEntry = createCharacter(game.player, 5, true);
    const tablePlayerEntry = createCharacter({ x: 350, y: 335, skin: '#ffd1b3', hair: '#3b2f2f', shirt: '#4d96ff', pants: '#34495e', emotion: 'нейтральный' }, 8, true);
    const tableBotEntry = createCharacter({ x: 610, y: 335, skin: '#e7b58c', hair: '#26344d', shirt: '#ff6b9d', pants: '#7154b8', name: 'Бот', emotion: 'нейтральный' }, 9);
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
      label.scale.set(190, 38, 1);
      group.add(label);
      return { location, group, ring, label };
    });

    const tableGroup = new THREE.Group();
    tableGroup.position.set(480, 0, 300);
    scene.add(tableGroup);
    const tableTop = mesh(new THREE.CylinderGeometry(220, 220, 18, 48), '#8d5a2b', 0, 45, 0, tableGroup);
    tableTop.scale.z = 0.55;
    const felt = mesh(new THREE.CylinderGeometry(200, 200, 4, 48), '#20c997', 0, 56, 0, tableGroup);
    felt.scale.z = 0.55;
    [-150, 150].forEach((x) => {
      [-50, 50].forEach((z) => mesh(new THREE.CylinderGeometry(12, 12, 45, 12), '#6d4c41', x, 22, z, tableGroup));
    });
    ['#ff4757', '#ffffff', '#008cff', '#ffd000'].forEach((color, index) => {
      const card = mesh(new THREE.BoxGeometry(30, 2, 42), color, -90 + index * 58, 60, index % 2 ? 12 : -12, tableGroup);
      card.rotation.y = (index - 1.5) * 0.18;
    });
    const tableLabel = makeLabel('Игровой стол');
    tableLabel.position.set(0, 128, 0);
    tableGroup.add(tableLabel);
    tableGroup.visible = false;
    tableEntries.forEach((entry) => { entry.group.visible = false; });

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
      if (effect && effect.lastInteraction && time < effect.until) {
        const last = effect.lastInteraction;
        const target = !entry.isPlayer && last.index === entry.index;
        const actor = entry.isPlayer && last.actor === 'player' && (last.action === 'kick' || last.action === 'bat');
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
      } else if (animation === 'kick' || animation === 'bat') {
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

    function update(time, delta, effect) {
      const cardActive = Boolean(game.cardGame);
      const worldActive = !game.cardGame && !game.duel;
      npcEntries.forEach((entry) => {
        entry.group.visible = !cardActive;
        updateCharacter(entry, time, effect);
      });
      playerEntry.group.visible = !cardActive;
      updateCharacter(playerEntry, time, effect);
      tableEntries.forEach((entry) => {
        entry.group.visible = cardActive;
        updateCharacter(entry, time, effect);
      });
      tableGroup.visible = cardActive;
      if (cardActive) {
        const tableTitle = game.cardGame.type === 'durak' ? 'Бар «Дурак»' : 'Игровой зал';
        if (tableLabel.userData.label.text !== tableTitle) {
          updateLabel(tableLabel, tableTitle);
        }
      }
      locationEntries.forEach((entry, index) => {
        entry.group.visible = worldActive;
        const nearby = game.nearbyLocationIndex === index;
        const scale = nearby ? 1.15 + Math.sin(time / 180) * 0.08 : 1;
        entry.ring.scale.set(scale, scale, scale);
        entry.ring.material.color.set(nearby ? '#fff176' : '#ffffff');
      });
      renderer.render(scene, camera);
    }

    return { update, scene, camera, renderer };
  }

  return { createWorld3D };
});
