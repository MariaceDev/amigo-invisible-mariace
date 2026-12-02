/**
 * Lógica pura de la app: sin Vue ni Firebase, para poder probarla
 * (ver logic.test.ts).
 */

export const MIN_MEMBERS = 3;
export const MAX_NAME_LENGTH = 40;
export const MAX_WISHES_LENGTH = 1000;
export const MAX_MESSAGE_LENGTH = 500;
/** Fotos de regalos por persona en su lista de deseos. */
export const MAX_WISH_PHOTOS = 6;
/** Tope de una foto ya reducida (data URL). Firestore admite 1 MB por documento. */
export const MAX_IMAGE_CHARS = 800_000;

/** «nav-1234 » → «NAV-1234». */
export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidCode(code: string): boolean {
  return /^NAV-\d{4}$/.test(code);
}

/** Código nuevo de grupo: NAV- y cuatro cifras. */
export function makeCode(random: () => number = Math.random): string {
  return `NAV-${Math.floor(1000 + random() * 9000)}`;
}

/** Deja el nombre como se ve: sin espacios de más. */
export function cleanName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

/**
 * Clave del nombre dentro del grupo: es el id del documento del participante,
 * así dos personas no pueden apuntarse con el mismo nombre (sin mirar
 * mayúsculas). Una barra no puede ir en un id de Firestore.
 */
export function nameKey(name: string): string {
  return cleanName(name).toLocaleLowerCase("es").replace(/\//g, "-");
}

/** Devuelve el error del nombre, o null si vale. */
export function nameError(name: string): string | null {
  const clean = cleanName(name);
  if (!clean) return "Escribe tu nombre.";
  if (clean.length > MAX_NAME_LENGTH) return "Ese nombre es demasiado largo.";
  if (/^\.+$/.test(clean) || /^__.*__$/.test(clean)) return "Ese nombre no vale. Prueba con otro.";
  return null;
}

/** Solo cifras y como mucho cuatro, según se escribe. */
export function cleanPin(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 4);
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

/**
 * Sortea: baraja (Fisher-Yates) y forma un círculo, cada uno regala al
 * siguiente y el último al primero. Así nadie se regala a sí mismo.
 * Devuelve { quienRegala: aQuien }.
 */
export function drawPairs(ids: string[], random: () => number = Math.random): Record<string, string> {
  if (ids.length < MIN_MEMBERS) {
    throw new Error(`Se necesitan al menos ${MIN_MEMBERS} personas.`);
  }
  const shuffled = [...ids];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  return Object.fromEntries(shuffled.map((id, i) => [id, shuffled[(i + 1) % shuffled.length]!]));
}

/** «3d 4h 5m», o «4h 5m 6s» el último día. */
export function formatCountdown(ms: number): string {
  const left = Math.max(0, ms);
  const d = Math.floor(left / 864e5);
  const h = Math.floor(left / 36e5) % 24;
  const m = Math.floor(left / 6e4) % 60;
  const s = Math.floor(left / 1e3) % 60;
  return d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${s}s`;
}

/** «jueves, 24 de diciembre, 20:00». */
export function formatReveal(date: Date): string {
  return date.toLocaleString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Fecha y hora de los campos del formulario, en la hora del móvil. */
export function revealFromInputs(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const at = new Date(`${date}T${/^\d{2}:\d{2}$/.test(time) ? time : "00:00"}`);
  return Number.isNaN(at.getTime()) ? null : at;
}

/**
 * Id del documento de acceso: el hash de código, nombre y PIN. El PIN nunca
 * se guarda; para entrar hay que saber los tres.
 */
export async function loginId(code: string, key: string, pin: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${code}|${key}|${pin}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Hora de un mensaje del chat: «18:05» si es de hoy, «3 dic, 18:05» si no. */
export function formatMessageTime(date: Date, now: Date = new Date()): string {
  const time = date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === now.toDateString()) return time;
  const day = date.toLocaleDateString("es-ES", { day: "numeric", month: "short" }).replace(".", "");
  return `${day}, ${time}`;
}

/** Mensajes de otros posteriores a la última vez que se abrió el chat. */
export function countUnread(
  messages: { member: string; createdAt: Date }[],
  me: string,
  lastSeen: number,
): number {
  return messages.filter((m) => m.member !== me && m.createdAt.getTime() > lastSeen).length;
}

/**
 * Lado más largo y calidad con que se reduce una foto, de más a menos, hasta
 * que quepa en MAX_IMAGE_CHARS.
 */
export const IMAGE_STEPS: { size: number; quality: number }[] = [
  { size: 1280, quality: 0.8 },
  { size: 1080, quality: 0.72 },
  { size: 900, quality: 0.65 },
  { size: 720, quality: 0.6 },
  { size: 560, quality: 0.55 },
];

/** Medidas para que el lado más largo sea como mucho `max`, sin agrandar. */
export function fitSize(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

// ---------- El elfo que se puede lanzar ----------

export type Flight = { x: number; y: number; vx: number; vy: number };
export type Box = { width: number; floor: number; elfWidth: number };

export const GRAVITY = 2200; // px/s²
const WALL_BOUNCE = 0.6;
const FLOOR_BOUNCE = 0.45;
const FLOOR_FRICTION = 0.8;
/** Por debajo de esta velocidad vertical, al tocar el suelo se queda en él. */
const LAND_SPEED = 160;
export const MAX_THROW = 3000; // px/s

/** Velocidad del lanzamiento a partir de los últimos puntos del dedo. */
export function throwVelocity(points: { x: number; y: number; t: number }[]): { vx: number; vy: number } {
  const last = points.at(-1);
  if (!last) return { vx: 0, vy: 0 };
  // El punto más antiguo de los últimos 100 ms.
  const first = points.find((p) => last.t - p.t <= 100) ?? last;
  const dt = (last.t - first.t) / 1000;
  if (dt <= 0) return { vx: 0, vy: 0 };
  const clamp = (v: number) => Math.max(-MAX_THROW, Math.min(MAX_THROW, v));
  return { vx: clamp((last.x - first.x) / dt), vy: clamp((last.y - first.y) / dt) };
}

/**
 * Un paso de vuelo: gravedad y rebotes en las paredes, el techo y el suelo.
 * `landed` cuando ya está en el suelo y casi sin velocidad vertical.
 */
export function stepFlight(f: Flight, dt: number, box: Box): Flight & { landed: boolean } {
  let { x, y, vx, vy } = f;
  vy += GRAVITY * dt;
  x += vx * dt;
  y += vy * dt;

  const maxX = box.width - box.elfWidth;
  if (x < 0) {
    x = 0;
    vx = Math.abs(vx) * WALL_BOUNCE;
  } else if (x > maxX) {
    x = maxX;
    vx = -Math.abs(vx) * WALL_BOUNCE;
  }
  if (y < 0) {
    y = 0;
    vy = Math.abs(vy) * WALL_BOUNCE;
  }

  let landed = false;
  if (y >= box.floor) {
    y = box.floor;
    if (Math.abs(vy) < LAND_SPEED) {
      vy = 0;
      landed = true;
    } else {
      vy = -Math.abs(vy) * FLOOR_BOUNCE;
      vx *= FLOOR_FRICTION;
    }
  }
  return { x, y, vx, vy, landed };
}
