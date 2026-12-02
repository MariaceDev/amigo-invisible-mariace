import { describe, expect, it } from "vitest";
import {
  cleanPin,
  countUnread,
  stepFlight,
  throwVelocity,
  fitSize,
  formatMessageTime,
  drawPairs,
  formatCountdown,
  isValidCode,
  loginId,
  makeCode,
  nameError,
  nameKey,
  normalizeCode,
  revealFromInputs,
} from "./logic";

describe("códigos", () => {
  it("normaliza y valida", () => {
    expect(normalizeCode(" nav-1234 ")).toBe("NAV-1234");
    expect(isValidCode("NAV-1234")).toBe(true);
    expect(isValidCode("NAV-12")).toBe(false);
  });

  it("los códigos nuevos son válidos", () => {
    for (let i = 0; i < 100; i++) expect(isValidCode(makeCode())).toBe(true);
  });
});

describe("nombres y PIN", () => {
  it("la clave no mira mayúsculas ni espacios", () => {
    expect(nameKey("  Tía   Pili ")).toBe(nameKey("tía pili"));
    expect(nameKey("A/B")).not.toContain("/");
  });

  it("rechaza nombres vacíos o que no valen como id", () => {
    expect(nameError("   ")).not.toBeNull();
    expect(nameError("..")).not.toBeNull();
    expect(nameError("__x__")).not.toBeNull();
    expect(nameError("Marta")).toBeNull();
  });

  it("el PIN se queda en 4 cifras", () => {
    expect(cleanPin("1a2b3c45")).toBe("1234");
  });

  it("el acceso depende de los tres datos", async () => {
    const a = await loginId("NAV-1", "marta", "1234");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await loginId("NAV-1", "marta", "1234")).toBe(a);
    expect(await loginId("NAV-1", "marta", "1235")).not.toBe(a);
  });
});

describe("sorteo", () => {
  const ids = ["a", "b", "c", "d", "e", "f"];

  it("nadie se regala a sí mismo y es un solo círculo", () => {
    for (let n = 0; n < 200; n++) {
      const pairs = drawPairs(ids);
      expect(Object.keys(pairs).sort()).toEqual(ids);
      expect(new Set(Object.values(pairs)).size).toBe(ids.length);
      let at = "a";
      for (let i = 0; i < ids.length; i++) {
        expect(pairs[at]).not.toBe(at);
        at = pairs[at]!;
      }
      expect(at).toBe("a");
    }
  });

  it("hacen falta 3", () => {
    expect(() => drawPairs(["a", "b"])).toThrow();
  });
});

describe("fechas", () => {
  it("cuenta atrás", () => {
    expect(formatCountdown(((2 * 24 + 3) * 60 + 4) * 60_000)).toBe("2d 3h 4m");
    expect(formatCountdown((3 * 60 + 4) * 60_000 + 5000)).toBe("3h 4m 5s");
    expect(formatCountdown(-10)).toBe("0h 0m 0s");
  });

  it("lee los campos del formulario", () => {
    expect(revealFromInputs("2026-12-24", "20:00")?.getHours()).toBe(20);
    expect(revealFromInputs("", "20:00")).toBeNull();
  });
});

describe("chat", () => {
  it("hora del mensaje", () => {
    const now = new Date(2026, 11, 3, 20, 0);
    expect(formatMessageTime(new Date(2026, 11, 3, 18, 5), now)).toBe("18:05");
    expect(formatMessageTime(new Date(2026, 11, 1, 9, 30), now)).toMatch(/^1 dic, 09:30$/);
  });

  it("no leídos: solo de otros y posteriores", () => {
    const msgs = [
      { member: "ana", createdAt: new Date(100) },
      { member: "yo", createdAt: new Date(200) },
      { member: "luis", createdAt: new Date(300) },
    ];
    expect(countUnread(msgs, "yo", 0)).toBe(2);
    expect(countUnread(msgs, "yo", 150)).toBe(1);
    expect(countUnread(msgs, "yo", 300)).toBe(0);
  });
});

describe("fotos", () => {
  it("reduce sin agrandar", () => {
    expect(fitSize(4000, 3000, 1000)).toEqual({ width: 1000, height: 750 });
    expect(fitSize(3000, 4000, 1000)).toEqual({ width: 750, height: 1000 });
    expect(fitSize(400, 300, 1000)).toEqual({ width: 400, height: 300 });
  });
});

describe("elfo lanzable", () => {
  const box = { width: 360, floor: 600, elfWidth: 60 };

  it("velocidad del lanzamiento con los últimos 100 ms", () => {
    const pts = [
      { x: 0, y: 0, t: 0 },
      { x: 100, y: 500, t: 400 },
      { x: 150, y: 450, t: 450 },
      { x: 200, y: 400, t: 500 },
    ];
    expect(throwVelocity(pts)).toEqual({ vx: 1000, vy: -1000 });
    expect(throwVelocity([])).toEqual({ vx: 0, vy: 0 });
    expect(throwVelocity([{ x: 0, y: 0, t: 0 }, { x: 9999, y: 0, t: 10 }]).vx).toBe(3000);
  });

  it("rebota en la pared y no se sale de la pantalla", () => {
    const f = stepFlight({ x: 290, y: 100, vx: 2000, vy: 0 }, 0.05, box);
    expect(f.x).toBe(300);
    expect(f.vx).toBeLessThan(0);
  });

  it("acaba aterrizando", () => {
    let f = { x: 100, y: 0, vx: 800, vy: -1500 };
    let landed = false;
    for (let i = 0; i < 2000 && !landed; i++) {
      const next = stepFlight(f, 1 / 60, box);
      landed = next.landed;
      f = next;
      expect(f.x).toBeGreaterThanOrEqual(0);
      expect(f.x).toBeLessThanOrEqual(300);
      expect(f.y).toBeLessThanOrEqual(600);
    }
    expect(landed).toBe(true);
    expect(f.y).toBe(600);
  });
});
