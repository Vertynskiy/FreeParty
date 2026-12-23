const test = require('node:test');
const assert = require('node:assert/strict');
const THREE = require('../vendor/three.min.js');

const originalRenderer = THREE.WebGLRenderer;
const originalDocument = global.document;
const originalGlobalThree = global.THREE;

THREE.WebGLRenderer = class {
  constructor() {
    this.shadowMap = {};
    this.renderCount = 0;
  }
  setPixelRatio() {}
  setSize() {}
  render(scene, camera) {
    this.renderCount += 1;
    this.scene = scene;
    this.camera = camera;
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
  }
};

const labelContext = new Proxy({}, {
  get: (target, key) => target[key] || (target[key] = () => {}),
  set: (target, key, value) => {
    target[key] = value;
    return true;
  }
});

global.THREE = THREE;
global.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => labelContext })
};

const World3D = require('../world3d.js');
const FreeParty = require('../game.js');
const Cards = require('../cards.js');

test('3D сцена создаёт ортографическую камеру и игровой стол', (context) => {
  context.after(() => {
    THREE.WebGLRenderer = originalRenderer;
    if (originalDocument === undefined) {
      delete global.document;
    } else {
      global.document = originalDocument;
    }
    if (originalGlobalThree === undefined) {
      delete global.THREE;
    } else {
      global.THREE = originalGlobalThree;
    }
  });
  const game = FreeParty.createGame();
  const world = World3D.createWorld3D({}, game, FreeParty, {
    buildings: [{ x: 65, y: 115, width: 150, height: 92, color: '#ff8fa3', roof: '#e85d75', name: 'Дом' }],
    trees: [{ x: 45, y: 255 }],
    flowers: [[150, 275, '#ff5d8f']]
  });
  assert.ok(world);
  assert.equal(world.camera.isOrthographicCamera, true);
  world.update(0, 0, { started: 0, until: 0, lastInteraction: null });
  Cards.startDurak(game, () => 0.5);
  world.update(16, 0.016, { started: 0, until: 0, lastInteraction: null });
  assert.equal(world.renderer.renderCount, 2);
  assert.ok(world.scene.children.length > 20);
  const corner = new THREE.Vector3(0, 0, 0).project(world.camera);
  assert.ok(Math.abs(corner.x) < 1);
  assert.ok(Math.abs(corner.y) < 1);
});
