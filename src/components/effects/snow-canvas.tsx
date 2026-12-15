"use client";

import { useEffect, useRef } from "react";

const SESSION_OFF = "nbg-snow-off";
const CELL = 16;
const DARK = 1;
const TEXT = 2;
const SOFT = 4;
const TAU = Math.PI * 2;

function makeFlake(width: number, height: number) {
  const soft = Math.random() < 0.1;
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    vx: 0,
    vy: 0,
    phase: Math.random() * TAU,
    fall: 0.45 + Math.random() * 0.7,
    sway: 0.15 + Math.random() * 0.35,
    radius: soft ? 3 + Math.random() : 1 + Math.random() * 1.5,
    soft,
  };
}

type Flake = ReturnType<typeof makeFlake>;

// The two low bits describe the backdrop. Keep layout reads out of the
// particle loop, even while scrolling through a long menu.
function buildGrid(width: number, height: number) {
  const cols = Math.ceil(width / CELL);
  const cells = new Uint8Array(cols * Math.ceil(height / CELL));
  function mark(selector: string, flag: number) {
    for (const element of document.querySelectorAll(selector)) {
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= height) continue;
      const left = Math.floor(Math.max(0, rect.left) / CELL);
      const right = Math.ceil(Math.min(width, rect.right) / CELL);
      const top = Math.floor(Math.max(0, rect.top) / CELL);
      const bottom = Math.ceil(Math.min(height, rect.bottom) / CELL);
      for (let row = top; row < bottom; row++) {
        for (let col = left; col < right; col++) cells[row * cols + col] |= flag;
      }
    }
  }
  mark(".band-dark", DARK);
  mark("h1,h2,h3,p,li,a,dt,dd", TEXT);
  return { cells, cols };
}

export function SnowCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    try {
      if (sessionStorage.getItem(SESSION_OFF) === "1") return;
    } catch {
      // Storage may be unavailable in an embedded browser.
    }

    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const main = document.querySelector(".app-scroll-region");
    const controller = new AbortController();
    const { signal } = controller;
    const passive = { passive: true, signal };
    const flakes: Flake[] = [];
    const batches = Array.from({ length: 8 }, () => [] as Flake[]);
    let width = 0;
    let height = 0;
    let grid: ReturnType<typeof buildGrid>;
    let dirty = true;
    let nextGrid = 0;
    let settleAt = Infinity;
    let point: { x: number; y: number; radius: number } | null = null;
    let stir = 0;
    let scrollTop = window.scrollY + (main?.scrollTop ?? 0);
    let frame = 0;
    let previous = 0;
    let warmup = 30;
    const times: number[] = [];

    const invalidate = () => {
      dirty = true;
    };
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio, 1.5);
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (!w || !h) return;
      if (width === w && height === h && canvas.width === Math.round(w * dpr)) return;
      // Preserve the snowfall when a phone's browser bars retract.
      for (const f of flakes) {
        f.x *= w / width;
        f.y *= h / height;
      }
      width = w;
      height = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const area = w * h;
      const count = w < 768
        ? Math.min(110, Math.max(70, Math.round(area / 4000)))
        : Math.min(220, Math.max(140, Math.round(area / 7000)));
      flakes.length = Math.min(flakes.length, count);
      while (flakes.length < count) flakes.push(makeFlake(w, h));
      nextGrid = 0;
      invalidate();
    };

    const draw = (step: number) => {
      const damping = 0.9 ** step;
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        if (point) {
          const dx = f.x - point.x;
          const dy = f.y - point.y;
          const distance = Math.hypot(dx, dy);
          if (distance > 0 && distance < point.radius) {
            const force = (1 - distance / point.radius) ** 2 * 1.6 * step;
            f.vx += dx / distance * force;
            f.vy += dy / distance * force;
          }
        }
        f.vy = (f.vy + stir * f.fall) * damping;
        f.vx = (f.vx + stir * (Math.random() - 0.5) * 0.4) * damping;
        f.phase += 0.022 * step;
        const wobble = (Math.random() - 0.5) * 0.16;
        f.x += (f.vx + Math.sin(f.phase) * f.sway + wobble) * step;
        f.y += (f.vy + f.fall) * step;
        if (f.x < -4) f.x += width + 8;
        if (f.x > width + 4) f.x -= width + 8;
        if (f.y < -4) f.y += height + 8;
        if (f.y > height + 4) f.y -= height + 8;

        const col = Math.floor(Math.min(width - 1, Math.max(0, f.x)) / CELL);
        const row = Math.floor(Math.min(height - 1, Math.max(0, f.y)) / CELL);
        const backdrop = grid.cells[row * grid.cols + col];
        batches[backdrop | (f.soft ? SOFT : 0)].push(f);
      }
      stir = 0;

      for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        if (!batch.length) continue;
        ctx.fillStyle = i & DARK ? "#fff" : "#9fb3c2";
        ctx.globalAlpha = (i & DARK ? 0.84 : 0.58) * (i & TEXT ? 0.2 : 1) * (i & SOFT ? 0.5 : 1);
        ctx.beginPath();
        for (const f of batch) {
          ctx.moveTo(f.x + f.radius, f.y);
          ctx.arc(f.x, f.y, f.radius, 0, TAU);
        }
        ctx.fill();
        batch.length = 0;
      }
    };

    const observer = new ResizeObserver(resize);
    // PageMotion swaps its children during client navigation and streaming.
    const content = new MutationObserver(invalidate);
    const stop = () => {
      cancelAnimationFrame(frame);
      point = null;
      stir = 0;
      ctx.clearRect(0, 0, width, height);
    };
    const dispose = () => {
      stop();
      observer.disconnect();
      content.disconnect();
      controller.abort();
    };
    const tick = (now: number) => {
      const elapsed = previous ? now - previous : 1000 / 60;
      previous = now;
      if (warmup > 0) warmup--;
      else times.push(elapsed);
      if (times.length === 120) {
        const median = times.sort((a, b) => a - b)[60];
        times.length = 0;
        if (median > 28) {
          dispose();
          try {
            sessionStorage.setItem(SESSION_OFF, "1");
          } catch {
            // The effect still stops for this mount.
          }
          return;
        }
      }
      if ((dirty && now >= nextGrid) || now >= settleAt) {
        grid = buildGrid(width, height);
        nextGrid = now + 60;
        // Sample once more after the staggered headline reveals finish.
        settleAt = dirty ? now + 1600 : Infinity;
        dirty = false;
      }
      draw(Math.min(elapsed * 0.06, 3));
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      stop();
      if (document.hidden || motion.matches) return;
      resize();
      invalidate();
      previous = 0;
      warmup = 30;
      times.length = 0;
      frame = requestAnimationFrame(tick);
    };

    const clearPoint = () => {
      point = null;
    };
    const touch = (event: TouchEvent) => {
      const finger = event.touches[0];
      if (finger) point = { x: finger.clientX, y: finger.clientY, radius: 90 };
    };
    window.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "touch") {
        point = { x: event.clientX, y: event.clientY, radius: 120 };
      }
    }, passive);
    document.documentElement.addEventListener("pointerleave", clearPoint, { signal });
    window.addEventListener("blur", clearPoint, { signal });
    window.addEventListener("touchstart", touch, passive);
    window.addEventListener("touchmove", touch, passive);
    window.addEventListener("touchend", clearPoint, passive);
    window.addEventListener("touchcancel", clearPoint, passive);
    document.addEventListener("scroll", () => {
      const top = window.scrollY + (main?.scrollTop ?? 0);
      stir = Math.max(-1.5, Math.min(1.5, stir - (top - scrollTop) * 0.012));
      scrollTop = top;
      invalidate();
    }, { ...passive, capture: true });
    window.addEventListener("resize", resize, passive);
    observer.observe(canvas);
    if (main) content.observe(main, { childList: true, subtree: true });
    document.addEventListener("visibilitychange", sync, { signal });
    motion.addEventListener("change", sync, { signal });
    sync();
    return dispose;
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 h-full w-full motion-reduce:hidden"
    />
  );
}
