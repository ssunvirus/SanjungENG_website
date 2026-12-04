import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const source = ts.transpileModule(
  readFileSync(new URL("../../src/lib/autoplay-activity.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText;

export function loadAutoplayActivity(globals) {
  const sandbox = { ...globals, exports: {} };
  runInNewContext(source, sandbox);
  return sandbox.exports;
}

export function createAutoplayEnvironment(state) {
  Object.assign(state, { left: state.left ?? 0, right: state.right ?? 500 });
  state.hidden ??= false;
  const listeners = new Map();
  const mediaListeners = new Set();
  const observers = new Set();
  const resizers = new Set();
  const add = (name, fn) => {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(fn);
  };
  const remove = (name, fn) => listeners.get(name)?.delete(fn);
  state.addEventListener = (name, fn) => add("document:" + name, fn);
  state.removeEventListener = (name, fn) => remove("document:" + name, fn);
  const emit = (name) => listeners.get(name)?.forEach((fn) => fn());
  const media = {
    get matches() {
      return !!state.reduced;
    },
    addEventListener: (_, fn) => mediaListeners.add(fn),
    removeEventListener: (_, fn) => mediaListeners.delete(fn),
  };
  class IntersectionObserver {
    constructor(callback) {
      this.callback = callback;
      this.targets = new Set();
      observers.add(this);
    }
    observe(target) {
      this.targets.add(target);
    }
    disconnect() {
      observers.delete(this);
    }
  }
  class ResizeObserver {
    constructor(callback) {
      this.callback = callback;
      resizers.add(this);
    }
    observe() {}
    disconnect() {
      resizers.delete(this);
    }
  }
  const snapshot = () =>
    [state.visible, state.top, state.bottom, state.left, state.right].join(":");
  let last = snapshot();
  let hidden = state.hidden;
  let reduced = state.reduced;
  return {
    globals: {
      document: state,
      window: {
        innerHeight: 800,
        innerWidth: 1200,
        matchMedia: () => media,
        addEventListener: (name, fn) => add("window:" + name, fn),
        removeEventListener: (name, fn) => remove("window:" + name, fn),
      },
      IntersectionObserver,
      ResizeObserver,
    },
    sync() {
      if (last !== snapshot()) {
        last = snapshot();
        for (const observer of observers) {
          observer.callback(
            [...observer.targets].map((target) => ({
              target,
              isIntersecting:
                state.visible !== false &&
                state.bottom > 0 &&
                state.top < 800 &&
                state.right > 0 &&
                state.left < 1200,
            })),
          );
        }
      }
      if (hidden !== state.hidden) {
        hidden = state.hidden;
        emit("document:visibilitychange");
      }
      if (reduced !== state.reduced) {
        reduced = state.reduced;
        mediaListeners.forEach((fn) => fn());
      }
    },
    resize: () => resizers.forEach((observer) => observer.callback()),
    scroll: () => emit("window:scroll"),
    listenerCount: () =>
      [...listeners.values()].reduce((sum, set) => sum + set.size, 0) + mediaListeners.size,
    observerCount: () => observers.size + resizers.size,
  };
}
