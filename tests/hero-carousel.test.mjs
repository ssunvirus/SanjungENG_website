import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";
import { desktopMediaQuery } from "../src/lib/responsive-breakpoints.ts";
import { loadAutoplayActivity } from "./helpers/autoplay-environment.mjs";

function setup() {
  const state = [],
    documentListeners = new Map(),
    mediaListeners = new Map();
  const document = {
    hidden: false,
    addEventListener: (event, fn) => documentListeners.set(event, fn),
    removeEventListener: (event) => documentListeners.delete(event),
  };
  const media = {
    matches: false,
    addEventListener: (event, fn) => mediaListeners.set(event, fn),
    removeEventListener: (event) => mediaListeners.delete(event),
  };
  let cursor = 0,
    effect,
    cleanup,
    pending,
    value;
  const sandbox = {
    exports: {},
    document,
    window: {
      matchMedia: (query) => {
        assert.equal(query, "(prefers-reduced-motion: reduce)");
        return media;
      },
      setTimeout: (fn, delay) => {
        assert.equal(delay, 6000);
        assert.equal(pending, undefined);
        pending = fn;
        return 1;
      },
      clearTimeout: () => {
        pending = undefined;
      },
    },
    require: (id) =>
      id !== "react"
        ? loadAutoplayActivity(sandbox)
        : {
            useState: (initial) => {
              const index = cursor++;
              if (!(index in state)) state[index] = initial;
              return [
                state[index],
                (next) => {
                  state[index] = typeof next === "function" ? next(state[index]) : next;
                },
              ];
            },
            useEffect: (fn) => {
              effect = fn;
            },
          },
  };
  const code = ts.transpileModule(
    readFileSync(new URL("../src/hooks/use-hero-carousel.ts", import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
  ).outputText;
  runInNewContext(code, sandbox);
  function render() {
    cleanup?.();
    cursor = 0;
    value = sandbox.exports.useHeroCarousel(2);
    cleanup = effect();
    return value;
  }
  render();
  return {
    get value() {
      return value;
    },
    get scheduled() {
      return !!pending;
    },
    next() {
      const fn = pending;
      pending = undefined;
      fn?.();
      render();
    },
    render,
    document,
    media,
    visibility() {
      documentListeners.get("visibilitychange")?.();
    },
    motion() {
      mediaListeners.get("change")?.();
    },
    cleanup: () => cleanup?.(),
  };
}

test("one responsive carousel advances every six seconds, wraps, and cleans up its timer", () => {
  const carousel = setup();
  assert.equal(carousel.scheduled, true);
  carousel.next();
  assert.equal(carousel.value.currentSlide, 1);
  carousel.next();
  assert.equal(carousel.value.currentSlide, 0);
  carousel.cleanup();
  assert.equal(carousel.scheduled, false);
});

test("interaction, manual pause, hidden tabs and reduced motion suspend autoplay", () => {
  const carousel = setup();
  carousel.value.setIsInteracting(true);
  carousel.render();
  assert.equal(carousel.scheduled, false);
  carousel.value.setIsInteracting(false);
  carousel.render();
  assert.equal(carousel.scheduled, true);
  carousel.document.hidden = true;
  carousel.visibility();
  assert.equal(carousel.scheduled, false);
  carousel.document.hidden = false;
  carousel.visibility();
  assert.equal(carousel.scheduled, true);
  carousel.media.matches = true;
  carousel.motion();
  assert.equal(carousel.scheduled, false);
  carousel.media.matches = false;
  carousel.motion();
  assert.equal(carousel.scheduled, true);
  carousel.value.setIsPlaying(false);
  carousel.render();
  assert.equal(carousel.scheduled, false);
  carousel.value.move(-1);
  carousel.render();
  assert.equal(carousel.value.currentSlide, 1);
});

test("desktop touch guard uses the same breakpoint as Tailwind lg", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const breakpoint = css.match(/--breakpoint-lg:\s*([^;]+);/)[1];
  assert.equal(desktopMediaQuery, `(min-width: ${breakpoint})`);
});
