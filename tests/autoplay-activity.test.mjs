import assert from "node:assert/strict";
import test from "node:test";
import {
  createAutoplayEnvironment,
  loadAutoplayActivity,
} from "./helpers/autoplay-environment.mjs";

function setup({ visible = true, reduced = false, fallback = false } = {}) {
  const state = { visible, reduced, hidden: false, top: 100, bottom: 500 };
  const environment = createAutoplayEnvironment(state);
  if (fallback) delete environment.globals.IntersectionObserver;
  const element = {
    getClientRects: () => (state.visible ? [{}] : []),
    getBoundingClientRect: () => state,
  };
  let now = 0;
  let serial = 0;
  const timers = new Map();
  environment.globals.window.setInterval = (fn, delay) => {
    const id = ++serial;
    timers.set(id, { fn, delay, due: now + delay });
    return id;
  };
  environment.globals.window.clearInterval = (id) => timers.delete(id);
  return {
    state,
    element,
    environment,
    activity: loadAutoplayActivity(environment.globals),
    scheduled: () => timers.size,
    advance(ms) {
      environment.sync();
      const end = now + ms;
      while (timers.size) {
        const timer = [...timers.values()].sort((a, b) => a.due - b.due)[0];
        if (timer.due > end) break;
        now = timer.due;
        timer.due += timer.delay;
        timer.fn();
      }
      now = end;
    },
  };
}

test("activity follows offscreen layout, page visibility and live motion preference", () => {
  const app = setup();
  const changes = [];
  const stop = app.activity.observeAutoplayActivity(app.element, (active) => changes.push(active));
  assert.deepEqual(changes, [true]);
  app.state.top = 900;
  app.environment.sync();
  app.state.hidden = true;
  app.environment.sync();
  app.state.top = 100;
  app.environment.sync();
  assert.deepEqual(changes, [true, false]);
  app.state.hidden = false;
  app.environment.sync();
  app.state.reduced = true;
  app.environment.sync();
  app.state.reduced = false;
  app.environment.sync();
  assert.deepEqual(changes, [true, false, true, false, true]);
  stop();
  assert.equal(app.environment.listenerCount(), 0);
  assert.equal(app.environment.observerCount(), 0);
});

test("CSS-hidden desktop content never schedules mobile work", () => {
  const app = setup({ visible: false });
  let ticks = 0;
  const stop = app.activity.startVisibleInterval(app.element, () => ticks++, 1800);
  app.advance(60000);
  assert.equal(app.scheduled(), 0);
  assert.equal(ticks, 0);
  app.state.visible = true;
  app.advance(1799);
  assert.equal(ticks, 0);
  app.advance(1);
  assert.equal(ticks, 1);
  stop();
  assert.equal(app.scheduled(), 0);
});

test("intervals are cancelled while hidden and restart with a full visible period", () => {
  const app = setup();
  let ticks = 0;
  const stop = app.activity.startVisibleInterval(app.element, () => ticks++, 5000);
  app.advance(4000);
  app.state.hidden = true;
  app.advance(60000);
  assert.equal(app.scheduled(), 0);
  assert.equal(ticks, 0);
  app.state.hidden = false;
  app.advance(4999);
  assert.equal(ticks, 0);
  app.advance(1);
  assert.equal(ticks, 1);
  app.state.reduced = true;
  app.advance(60000);
  assert.equal(app.scheduled(), 0);
  stop();
  assert.equal(app.environment.listenerCount(), 0);
});

test("fallback responds to scroll and removes every listener on cleanup", () => {
  const app = setup({ fallback: true });
  const changes = [];
  const stop = app.activity.observeAutoplayActivity(app.element, (active) => changes.push(active));
  app.state.left = 1400;
  app.environment.scroll();
  assert.deepEqual(changes, [true, false]);
  app.state.left = 0;
  app.environment.scroll();
  assert.deepEqual(changes, [true, false, true]);
  stop();
  assert.equal(app.environment.listenerCount(), 0);
});

test("a missing element installs no interval or observer", () => {
  const app = setup();
  const stop = app.activity.startVisibleInterval(null, () => assert.fail("unexpected tick"), 5000);
  app.advance(60000);
  assert.equal(app.scheduled(), 0);
  assert.equal(app.environment.observerCount(), 0);
  assert.equal(app.environment.listenerCount(), 0);
  stop();
});
