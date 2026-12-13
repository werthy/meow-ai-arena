'use strict';

// Check the existing offline bundle without importing any demolition rules.
const assert = require('node:assert/strict');
const test = require('node:test');
require('../demolition/street3d/kit.min.js');
const kit = globalThis.StreetKit;

// A centered bar on a test stand. These values are fixtures, not game rules.
async function sampleBar(powered) {
  const R = kit.freshPhysics();
  await R.init();
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  try {
    world.timestep = 1 / 60;
    const center = { x: 0, y: 0, z: 0 };
    const axis = { x: 0, y: 0, z: 1 };
    const stand = world.createRigidBody(R.RigidBodyDesc.fixed());
    const bar = world.createRigidBody(R.RigidBodyDesc.dynamic());
    world.createCollider(R.ColliderDesc.cuboid(1, 0.1, 0.1), bar);
    const joint = world.createImpulseJoint(R.JointData.revolute(center, center, axis), stand, bar, true);
    if (powered) joint.configureMotorVelocity(1, 10);

    // Read the simulated pose into a Three.js object without a browser or GPU.
    const object = new kit.Object3D();
    const frames = [];
    for (let i = 0; i < 60; i++) {
      world.step();
      object.position.copy(bar.translation());
      object.quaternion.copy(bar.rotation());
      object.updateMatrix();
      const tip = new kit.Vector3(1, 0, 0).applyMatrix4(object.matrix);
      assert.ok(object.position.length() < 0.01, 'joint drifted off its anchor');
      assert.ok(Math.abs(tip.length() - 1) < 0.01, 'invalid transformed endpoint');
      frames.push(tip.toArray());
    }
    return frames;
  } finally {
    world.free();
  }
}

test('offline motor moves the bar, unpowered control stays still, fresh replay matches', async () => {
  const driven = await sampleBar(true);
  assert.ok(Math.abs(driven.at(-1)[1]) > 0.5);
  const still = await sampleBar(false);
  assert.ok(still.every(([x, y, z]) => Math.hypot(x - 1, y, z) < 0.01));
  assert.deepEqual(await sampleBar(true), driven);
});
