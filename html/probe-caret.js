/**
 * AnimateBox.dev — Probe Caret (HTML/JS)
 * https://animatebox.dev
 *
 * Block caret types each line while dim probe glyphs shuffle ahead;
 * letters brighten as the caret moves on. Built with GSAP + SplitText.
 *
 * © AnimateBox.dev — free / licensed use per product terms.
 */

/* Classic script — expects window.gsap / SplitText from vendor/gsap/dist/*.min.js (file:// safe). */
const gsap = globalThis.gsap;
const SplitText = globalThis.SplitText;
if (!gsap) {
  throw new Error(
    "createProbeCaret: window.gsap missing — load ../vendor/gsap/dist/gsap.min.js first",
  );
}
if (!SplitText) {
  throw new Error(
    "createProbeCaret: SplitText missing — load ../vendor/gsap/dist/SplitText.min.js after gsap.min.js",
  );
}
gsap.registerPlugin(SplitText);

const DEFAULT_GLYPHS =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/<>=+*";

const DEFAULTS = {
  /** Seconds per letter */
  letter: 0.035,
  /** Seconds between probe glyph reshuffles */
  shuffle: 0.05,
  /** Probe glyphs running ahead of the caret */
  guesses: 3,
  /** Letters a typed glyph takes to reach full opacity */
  fade: 4,
  /** Seconds between the starts of two lines */
  stagger: 0.18,
  /** Seconds the caret is off, then on, while blinking out */
  blink: 0.25,
  /** Blink count at the end of each line */
  blinks: 2,
  /** Glyph pool for the probes */
  glyphs: DEFAULT_GLYPHS,
  /** Optional seed for deterministic probes (null = random) */
  seed: null,
  /** Auto-play on create (honors reduced motion → show) */
  autoplay: true,
  /** Replay when the root is clicked */
  replayOnClick: true,
  /** Theme tokens applied as CSS variables */
  color: null,
  guessColor: null,
};

/**
 * @param {number} seed
 */
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * @param {HTMLElement} root
 * @param {typeof DEFAULTS} opts
 */
function applyTheme(root, opts) {
  if (opts.color) root.style.setProperty("--ab-pc-color", opts.color);
  if (opts.guessColor) root.style.setProperty("--ab-pc-guess", opts.guessColor);
}

/**
 * @param {string} pool
 * @param {() => number} rng
 */
function pickGlyph(pool, rng) {
  return pool[Math.floor(rng() * pool.length)] ?? pool[0];
}

class Line {
  /**
   * @param {HTMLElement} el
   * @param {typeof DEFAULTS} opts
   * @param {() => number} rng
   */
  constructor(el, opts, rng) {
    this.el = el;
    this.opts = opts;
    this.rng = rng;
    this.progress = { head: 0 };
    this.head = 0;
    this.lastShuffle = 0;
    this.glyphs = [];
    this.stops = [];
    this.split = null;

    this.split = SplitText.create(el, {
      type: "words, chars",
      wordsClass: "ab-probe-caret__word",
      charsClass: "ab-probe-caret__char",
    });
    this.chars = this.split.chars;

    this.typer = document.createElement("span");
    this.typer.className = "ab-probe-caret__typer";
    this.typer.setAttribute("aria-hidden", "true");

    this.guessesEl = document.createElement("span");
    this.guessesEl.className = "ab-probe-caret__guesses";

    this.cursor = document.createElement("span");
    this.cursor.className = "ab-probe-caret__cursor";

    this.typer.append(this.guessesEl, this.cursor);
    el.append(this.typer);

    this.glyphs = Array.from({ length: opts.guesses }, () =>
      pickGlyph(opts.glyphs, rng),
    );
    el.classList.add("is-ready");
  }

  measure() {
    const lineRect = this.el.getBoundingClientRect();
    const rects = this.chars.map((char) => char.getBoundingClientRect());
    if (!rects.length) {
      this.stops = [{ x: 0, y: 0 }];
      return;
    }
    const last = rects[rects.length - 1];
    this.stops = rects.map((rect) => ({
      x: rect.left - lineRect.left,
      y: rect.top - lineRect.top,
    }));
    this.stops.push({
      x: last.right - lineRect.left,
      y: last.top - lineRect.top,
    });
  }

  render() {
    const total = this.chars.length;
    const head = Math.floor(this.progress.head);
    const now = gsap.ticker.time;
    const isShuffleDue = now - this.lastShuffle >= this.opts.shuffle;

    if (head === this.head && !isShuffleDue) return;

    for (
      let i = Math.max(0, this.head - this.opts.fade);
      i < Math.min(head, total);
      i += 1
    ) {
      this.chars[i].style.opacity = String(
        Math.min(1, (head - i) / this.opts.fade),
      );
    }

    if (isShuffleDue) {
      this.glyphs = this.glyphs.map(() =>
        pickGlyph(this.opts.glyphs, this.rng),
      );
      this.lastShuffle = now;
    }

    const left = Math.max(0, total - head);
    this.guessesEl.textContent = this.glyphs
      .slice(0, Math.min(this.opts.guesses, left))
      .join("");

    this.head = head;
    this.placeTyper();
  }

  placeTyper() {
    const next = Math.min(this.head, this.chars.length);
    const { x, y } = this.stops[next] ?? { x: 0, y: 0 };
    gsap.set(this.typer, { x, y });
  }

  finish() {
    this.chars.forEach((char) => {
      char.style.opacity = "1";
    });
    this.guessesEl.textContent = "";
    this.head = this.chars.length;
    this.placeTyper();
  }

  reset() {
    this.chars.forEach((char) => {
      char.style.opacity = "";
    });
    this.guessesEl.textContent = "";
    this.progress.head = 0;
    this.head = 0;
    gsap.set(this.typer, { autoAlpha: 0 });
    gsap.set(this.cursor, { opacity: 1 });
    this.placeTyper();
  }

  destroy() {
    this.split?.revert();
    this.typer.remove();
  }
}

/**
 * @param {HTMLElement | string} target
 * @param {Partial<typeof DEFAULTS>} options
 */
function createProbeCaret(target, options = {}) {
  const root =
    typeof target === "string" ? document.querySelector(target) : target;
  if (!root) throw new Error("createProbeCaret: root element not found");

  const opts = { ...DEFAULTS, ...options };
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  root.classList.add("ab-probe-caret");
  root.dataset.animatebox = "probe-caret";
  root.dataset.abBrand = "AnimateBox.dev";
  applyTheme(root, opts);

  const lineEls = [...root.querySelectorAll("[data-line]")];
  if (!lineEls.length) {
    throw new Error("createProbeCaret: mark each line with [data-line]");
  }

  const plain = lineEls.map((line) => line.textContent.trim()).join(" ");
  const sr = document.createElement("p");
  sr.className = "ab-probe-caret__sr";
  sr.textContent = plain;
  root.before(sr);
  root.setAttribute("aria-hidden", "true");

  let rng =
    opts.seed == null
      ? Math.random
      : createRng(Number(opts.seed) || 1);

  /** @type {Line[]} */
  let lines = lineEls.map((el) => new Line(el, opts, () => rng()));
  /** @type {gsap.core.Timeline | null} */
  let timeline = null;
  let destroyed = false;

  const onResize = () => {
    if (destroyed) return;
    refresh();
  };
  window.addEventListener("resize", onResize);

  const onClick = () => {
    if (destroyed || reducedMotion) return;
    play();
  };
  if (opts.replayOnClick) root.addEventListener("click", onClick);

  function refresh() {
    lines.forEach((line) => {
      line.measure();
      line.placeTyper();
    });
  }

  function reset() {
    timeline?.kill();
    timeline = null;
    lines.forEach((line) => line.reset());
  }

  function show() {
    timeline?.kill();
    timeline = null;
    lines.forEach((line) => {
      line.measure();
      line.finish();
      gsap.set(line.typer, { autoAlpha: 0 });
    });
  }

  function play() {
    if (destroyed) return;
    if (reducedMotion) {
      show();
      return;
    }

    reset();
    timeline = gsap.timeline();

    lines.forEach((line, index) => {
      line.measure();
      const total = line.chars.length;
      const start = index * opts.stagger;
      const end = start + total * opts.letter;

      timeline
        .set(line.typer, { autoAlpha: 1 }, start)
        .to(
          line.progress,
          {
            head: total + opts.fade,
            duration: (total + opts.fade) * opts.letter,
            ease: "none",
            onUpdate: () => line.render(),
            onComplete: () => line.finish(),
          },
          start,
        );

      for (let i = 0; i < opts.blinks; i += 1) {
        timeline
          .set(
            line.cursor,
            { opacity: 0 },
            end + opts.blink * (2 * i + 1),
          )
          .set(
            line.cursor,
            { opacity: 1 },
            end + opts.blink * (2 * i + 2),
          );
      }
      timeline.set(
        line.typer,
        { autoAlpha: 0 },
        end + opts.blink * (2 * opts.blinks + 1),
      );
    });
  }

  function setOptions(next = {}) {
    Object.assign(opts, next);
    applyTheme(root, opts);
    if (next.seed != null) {
      rng = createRng(Number(next.seed) || 1);
    }
    if (next.glyphs || next.guesses != null || next.seed != null) {
      lines.forEach((line) => {
        line.opts = opts;
        line.rng = () => rng();
        line.glyphs = Array.from({ length: opts.guesses }, () =>
          pickGlyph(opts.glyphs, () => rng()),
        );
      });
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    timeline?.kill();
    timeline = null;
    window.removeEventListener("resize", onResize);
    root.removeEventListener("click", onClick);
    lines.forEach((line) => line.destroy());
    lines = [];
    sr.remove();
    root.removeAttribute("aria-hidden");
    root.classList.remove("ab-probe-caret");
    delete root.dataset.animatebox;
    delete root.dataset.abBrand;
  }

  if (reducedMotion) {
    show();
  } else if (opts.autoplay) {
    // Wait for fonts so SplitText measures real glyph widths
    const start = () => play();
    if (document.fonts?.ready) document.fonts.ready.then(start);
    else start();
  } else {
    reset();
  }

  return {
    play,
    reset,
    show,
    refresh,
    setOptions,
    destroy,
  };
}

globalThis.createProbeCaret = createProbeCaret;
