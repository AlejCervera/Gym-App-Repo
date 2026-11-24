import { expect, test } from "vitest";
import { delDia, FRASES, saludo } from "./textos";

// Noviembre de 2026: el 23 es lunes, el 25 miércoles y el 27 viernes.
const el = (dia: number, hora: number) => new Date(2026, 10, dia, hora, 30);

test("delDia: la misma frase todo el día; entre días va cambiando", () => {
  expect(delDia(FRASES.toca, "2026-11-25")).toBe(delDia(FRASES.toca, "2026-11-25"));
  const deUnMes = new Set(Array.from({ length: 30 }, (_, i) => delDia(FRASES.toca, `2026-11-${i + 1}`)));
  expect(deUnMes.size).toBeGreaterThan(1);
  for (const f of deUnMes) expect(FRASES.toca).toContain(f);
});

test("delDia: tipos distintos no van sincronizados por fuerza", () => {
  const a = Array.from({ length: 10 }, (_, i) => FRASES.toca.indexOf(delDia(FRASES.toca, `2026-11-${i + 1}`, "a") as never));
  const b = Array.from({ length: 10 }, (_, i) => FRASES.toca.indexOf(delDia(FRASES.toca, `2026-11-${i + 1}`, "b") as never));
  expect(a).not.toEqual(b);
});

test("saludo según la hora", () => {
  expect(saludo("Ana", el(25, 9))).toMatch(/^Buenos días, Ana\./);
  expect(saludo("Ana", el(25, 17))).toMatch(/^Buenas tardes, Ana\./);
  expect(saludo("Ana", el(25, 21))).toMatch(/^Buenas noches, Ana\./);
  expect(saludo("Ana", el(25, 23))).toBe("Buenas noches, Ana. ¿Entreno nocturno?");
  expect(saludo("Ana", el(25, 2))).toBe("Buenas noches, Ana. ¿Entreno nocturno?");
});

test("saludo de lunes por la mañana y de viernes por la tarde", () => {
  expect(saludo("Ana", el(23, 8))).toBe("Lunes, Ana. Empieza la semana.");
  expect(saludo("Ana", el(23, 18))).toMatch(/^Buenas tardes, Ana\./);
  expect(saludo("Ana", el(27, 18))).toBe("Viernes, Ana. Cerramos la semana fuerte.");
});

test("el saludo de un día no cambia al recargar", () => {
  expect(saludo("Ana", el(25, 10))).toBe(saludo("Ana", new Date(2026, 10, 25, 11, 59)));
});
