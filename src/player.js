// Whoever is walking in the meadow: seen through their eyes. They walk, run and jump over the ground as it lies,
// are stopped by trunks and stones, and cannot leave the meadow.
import * as THREE from 'three';

const EYE = 1.66, WALK = 4.2, RUN = 6.6;
const FREE_MOVE = { walk: 5.1, run: 7.8, fly: 7.2, flyRun: 10.5, rise: 5.5, ceiling: 24 };
/** How far the eye's rise and fall has gone per metre walked (radians): one dip, and so one step heard, every 1.85 m. */
export const BOB = 3.4;

export class Walker {
  constructor(world) {
    this.world = world;
    this.feet = new THREE.Vector3(world.start.x, world.ground(world.start.x, world.start.z), world.start.z);
    this.vel = new THREE.Vector3();
    this.yaw = world.start.yaw; // looks along (sin yaw, 0, cos yaw)
    this.pitch = 0.04; // + looks down
    this.speed = 0; this.stride = 0; this.air = 0; this.landed = 0; this.grounded = true; this.mode = 'move';
    this.turned = new THREE.Vector2(); // how far the eye turned this frame
    // A duel's way of moving, if there is one (duel.js, RULES.move): a jump whose height is held, and another in the air.
    // `hang`: carried by something else, he neither rises nor falls of himself. `steps`: jumps made in the air.
    this.kit = null; this.hang = false; this.asked = 0; this.spare = 0; this.steps = 0;
    // Held in the air by a spell (zenith.js): their feet are at this height, and they neither jump nor fall. null: not held.
    this.aloft = null;
    // Carried through whatever is in the way (nadir.js): nothing stops them, and they are not stood on what is built.
    this.ghost = false;
    // Free flight belongs to the sandbox and its trial. Fights set their own movement rules.
    this.canFly = false; this.flying = false;
  }

  /** Carried so far over the ground by something other than his own feet (a gust): in short steps, kept out of trunks, stones and what is built at each, and inside the meadow. */
  shove(dx, dz) {
    const w = this.world, f = this.feet, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    for (let i = 0; i < n; i++) {
      f.x += dx / n; f.z += dz / n;
      for (const c of w.colliders) {
        if (c.tree?.down) continue;
        const ex = f.x - c.x, ez = f.z - c.z, d = Math.hypot(ex, ez), min = c.r + 0.32;
        if (d < min && d > 1e-4 && !(this.flying && f.y > w.ground(c.x, c.z) + 4.5)) { f.x = c.x + (ex / d) * min; f.z = c.z + (ez / d) * min; }
      }
      w.blockers?.(f);
      const hx = f.x - w.home[0], hz = f.z - w.home[1], d = Math.hypot(hx, hz);
      if (d > w.edge) { f.x = w.home[0] + (hx / d) * w.edge; f.z = w.home[1] + (hz / d) * w.edge; }
    }
  }

  update(dt, inp) {
    const w = this.world, f = this.feet;
    this.yaw -= inp.look.x;
    this.pitch = THREE.MathUtils.clamp(this.pitch + inp.look.y, -1.35, 1.35);
    this.turned.set(inp.look.x, inp.look.y);
    // where they mean to go
    const kit = this.kit, free = this.canFly && !kit;
    if (!free || this.aloft != null) this.flying = false;
    else if (!this.hang && (inp.fly || (inp.jump && !this.grounded && !this.flying))) {
      this.flying = inp.fly ? !this.flying : true;
      this.vel.y = this.flying ? Math.max(this.vel.y, 2.8) : Math.min(this.vel.y, 0);
      if (this.flying) { this.grounded = false; this.air = 0; }
    }
    if (this.flying && inp.drop) { this.flying = false; this.vel.y = Math.min(this.vel.y, -2); }
    const top = free ? (this.flying ? (inp.sprint ? FREE_MOVE.flyRun : FREE_MOVE.fly) : inp.sprint ? FREE_MOVE.run : FREE_MOVE.walk) : inp.sprint ? RUN : WALK;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const wx = (inp.move.y * sy - inp.move.x * cy) * top, wz = (inp.move.y * cy + inp.move.x * sy) * top;
    const k = 1 - Math.exp(-dt * (free ? this.flying ? 10 : this.grounded ? 15 : 7.5 : this.grounded ? 11 : 2.5));
    this.vel.x += (wx - this.vel.x) * k; this.vel.z += (wz - this.vel.z) * k;
    f.x += this.vel.x * dt; f.z += this.vel.z * dt;
    // trunks and stones
    for (const c of this.ghost ? [] : w.colliders) {
      if (c.tree?.down) continue;
      const dx = f.x - c.x, dz = f.z - c.z, d = Math.hypot(dx, dz), min = c.r + 0.32;
      if (d < min && d > 1e-4 && !(this.flying && f.y > w.ground(c.x, c.z) + 4.5)) { f.x = c.x + (dx / d) * min; f.z = c.z + (dz / d) * min; }
    }
    // and whatever is built and still standing
    if (!this.ghost) w.blockers?.(f);
    // the meadow's edge
    { const dx = f.x - w.home[0], dz = f.z - w.home[1], d = Math.hypot(dx, dz); if (d > w.edge) { f.x = w.home[0] + (dx / d) * w.edge; f.z = w.home[1] + (dz / d) * w.edge; } }
    // the ground, and leaving it
    const g = (w.walk ?? w.ground)(f.x, f.z, f.y);
    if (this.aloft != null) { f.y = this.ghost ? this.aloft : Math.max(g, this.aloft); this.vel.y = 0; this.grounded = false; this.air += dt; }
    else if (this.flying) {
      const vertical = Number(Boolean(inp.jumpHeld)) - Number(Boolean(inp.descend));
      const target = vertical * FREE_MOVE.rise;
      this.vel.y += (target - this.vel.y) * (1 - Math.exp(-dt * (vertical ? 9 : 12)));
      if (!this.hang) f.y += this.vel.y * dt;
      f.y = Math.min(g + FREE_MOVE.ceiling, Math.max(g, f.y));
      if (f.y <= g && vertical < 0) { this.flying = false; this.grounded = true; this.vel.y = 0; }
      else { this.grounded = false; this.air += dt; }
    }
    else if (!kit) {
      if (this.grounded) {
        if (inp.jump) { this.vel.y = 4.6; this.grounded = false; this.air = 0; } else f.y = g;
      }
      if (!this.grounded) {
        this.vel.y -= 12.5 * dt; f.y += this.vel.y * dt; this.air += dt;
        if (f.y <= g && this.vel.y < 0) { f.y = g; this.landed = Math.min(1, -this.vel.y / 6); this.vel.y = 0; this.grounded = true; }
      }
    } else {
      // (a jump asked for a moment before landing is not lost; and there is one more to be had in the air)
      this.asked = inp.jump ? kit.early : Math.max(0, this.asked - dt);
      if (this.grounded) this.spare = kit.airJumps;
      if (this.asked > 0 && this.grounded && !this.hang) { this.vel.y = kit.jump; this.grounded = false; this.air = 0; this.asked = 0; }
      else if (inp.jump && !this.grounded && this.spare > 0 && !this.hang) { this.vel.y = kit.airJump; this.spare--; this.steps++; this.asked = 0; }
      // (the ground gone from under them, as off the edge of something stood on: they fall)
      if (this.grounded && f.y - g > 0.8) { this.grounded = false; this.air = 0; this.vel.y = 0; }
      if (this.grounded) f.y = g;
      else {
        this.air += dt;
        // (held, a jump goes its full height; let go, it is cut short. Falling is faster than rising)
        if (this.hang) this.vel.y = 0; else this.vel.y -= (this.vel.y > 0 ? (inp.jumpHeld ? kit.gravity : kit.gravity * 2.4) : kit.fall) * dt;
        f.y += this.vel.y * dt;
        if (f.y <= g && this.vel.y <= 0) { f.y = g; this.landed = Math.min(1, -this.vel.y / 9); this.vel.y = 0; this.grounded = true; }
      }
    }
    this.landed = Math.max(0, this.landed - dt * 3.2);
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded) this.stride += this.speed * dt;
  }

  /** Puts the eye where theirs is. */
  look(camera) {
    const f = this.feet, s = Math.min(1, this.speed / WALK);
    const bob = Math.sin(this.stride * BOB) * 0.028 * s, sway = Math.cos(this.stride * BOB * 0.5) * 0.016 * s;
    camera.position.set(f.x + Math.cos(this.yaw) * sway, f.y + EYE + bob - 0.09 * this.landed, f.z - Math.sin(this.yaw) * sway);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(-this.pitch, this.yaw + Math.PI, 0);
  }

  place(x, z, yaw) {
    this.feet.set(x, this.world.ground(x, z), z);
    this.vel.set(0, 0, 0); this.yaw = yaw; this.grounded = true; this.flying = false; this.speed = 0;
  }
}
