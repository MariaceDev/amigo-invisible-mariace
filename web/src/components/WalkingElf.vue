<template>
  <!-- El elfo que pasea por abajo: se puede agarrar con el dedo y lanzar. -->
  <div
    class="walking-elf"
    :class="{ grabbed: mode === 'drag' }"
    :style="{ transform: `translate3d(${x}px, ${y}px, 0) rotate(${spin}deg)` }"
    @pointerdown="grab"
    @pointermove="drag"
    @pointerup="release"
    @pointercancel="release"
  >
    <div v-if="mode !== 'walk'" class="elf-bubble walking-elf-bubble">
      {{ mode === "drag" ? "¡Suéltame!" : "¡Wiiii!" }}
    </div>
    <div :style="{ transform: `scaleX(${dir})` }">
      <div :class="{ 'walking-elf-hop': mode === 'walk', 'walking-elf-struggle': mode === 'drag' }">
        <ElfFigure
          :walk="mode === 'walk'"
          :wave="mode === 'fly'"
          :struggle="mode === 'drag'"
          :angry="mode === 'drag'"
          :scale="0.7"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { stepFlight, throwVelocity } from "../logic";
import ElfFigure from "./ElfFigure";

const ELF_W = 60;
const ELF_H = 112;
/** Lo que tarda en cruzar la pantalla andando, y el rato que pasa fuera. */
const CROSS_SECONDS = 10;
const AWAY_SECONDS = 12;

const mode = ref<"walk" | "drag" | "fly">("walk");
const x = ref(-ELF_W - 10);
const y = ref(0);
const dir = ref<1 | -1>(1);
const spin = ref(0);
let vx = 0;
let vy = 0;
let awayUntil = performance.now() + 2000;
let grabOffset = { x: 0, y: 0 };
let trail: { x: number; y: number; t: number }[] = [];

/**
 * El suelo: el borde de abajo de la pantalla, o lo de arriba de la caja de
 * escribir del chat si está a la vista, para que no se esconda detrás.
 */
function floor(): number {
  let bottom = window.innerHeight - 2;
  const surface = document.querySelector("[data-elf-floor]");
  if (surface) {
    const top = surface.getBoundingClientRect().top;
    if (top > ELF_H && top < bottom) bottom = top;
  }
  return bottom - ELF_H;
}
const box = () => ({ width: window.innerWidth, floor: floor(), elfWidth: ELF_W });

function walk(dt: number, now: number) {
  y.value = floor();
  if (now < awayUntil) return;
  const speed = (window.innerWidth + ELF_W * 2) / CROSS_SECONDS;
  x.value += dir.value * speed * dt;
  // Se va por un lado, espera fuera y vuelve a entrar por el otro.
  if (x.value > window.innerWidth + 10 || x.value < -ELF_W - 10) {
    awayUntil = now + AWAY_SECONDS * 1000;
    x.value = dir.value === 1 ? -ELF_W - 10 : window.innerWidth + 10;
  }
}

function fly(dt: number) {
  const next = stepFlight({ x: x.value, y: y.value, vx, vy }, dt, box());
  x.value = next.x;
  y.value = next.y;
  vx = next.vx;
  vy = next.vy;
  spin.value += (vx / 6) * dt;
  if (next.landed) {
    mode.value = "walk";
    spin.value = 0;
    // Sigue andando hacia donde lo lanzaron.
    if (Math.abs(vx) > 20) dir.value = vx > 0 ? 1 : -1;
  }
}

let frame = 0;
let last = 0;
function tick(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (mode.value === "walk") walk(dt, now);
  else if (mode.value === "fly") fly(dt);
  frame = requestAnimationFrame(tick);
}

function grab(e: PointerEvent) {
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  mode.value = "drag";
  spin.value = 0;
  grabOffset = { x: e.clientX - x.value, y: e.clientY - y.value };
  trail = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
}

function drag(e: PointerEvent) {
  if (mode.value !== "drag") return;
  x.value = Math.max(0, Math.min(window.innerWidth - ELF_W, e.clientX - grabOffset.x));
  y.value = Math.max(0, Math.min(floor(), e.clientY - grabOffset.y));
  trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
  if (trail.length > 20) trail.shift();
}

function release(e: PointerEvent) {
  if (mode.value !== "drag") return;
  trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
  ({ vx, vy } = throwVelocity(trail));
  mode.value = "fly";
}

function onResize() {
  x.value = Math.min(x.value, window.innerWidth + 10);
  if (mode.value === "walk") y.value = floor();
}

onMounted(() => {
  y.value = floor();
  window.addEventListener("resize", onResize);
  frame = requestAnimationFrame(tick);
});

onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  window.removeEventListener("resize", onResize);
});
</script>
