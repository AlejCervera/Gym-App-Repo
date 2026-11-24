import { expect, test } from "vitest";
import type { Rutina } from "../rutinas/rutina";
import type { Serie } from "../series/serie";
import { conSustituciones, estancados } from "./logica";

let id = 1;
const s = (fecha: string, peso_kg: number, repeticiones: number, ejercicio_id = 10): Serie => ({
  id: id++,
  fecha,
  ejercicio_id,
  ejercicio: "Press",
  peso_kg,
  repeticiones,
});

test("estancado: tres sesiones sin superar la mejor serie de la primera", () => {
  const series = [s("2026-11-01", 80, 8), s("2026-11-05", 80, 8), s("2026-11-09", 80, 7)];
  expect(estancados(series, [10])).toEqual([10]);
});

test("no estancado si mejora en peso o en repeticiones", () => {
  expect(estancados([s("2026-11-01", 80, 8), s("2026-11-05", 80, 8), s("2026-11-09", 80, 9)], [10])).toEqual([]);
  expect(estancados([s("2026-11-01", 80, 8), s("2026-11-05", 82.5, 6), s("2026-11-09", 80, 8)], [10])).toEqual([]);
});

test("con menos de tres sesiones no se sabe: no avisa", () => {
  expect(estancados([s("2026-11-01", 80, 8), s("2026-11-05", 80, 8)], [10])).toEqual([]);
});

test("solo cuentan las tres últimas sesiones y cada ejercicio va aparte", () => {
  const series = [
    s("2026-10-01", 100, 8), // antigua: no cuenta
    s("2026-11-01", 80, 8),
    s("2026-11-05", 80, 8),
    s("2026-11-09", 80, 8),
    s("2026-11-09", 50, 10, 11), // otro ejercicio, con una sola sesión
  ];
  expect(estancados(series, [10, 11])).toEqual([10]);
});

test("conSustituciones: el ejercicio cambiado hoy ocupa su sitio con sus series", () => {
  const rutina: Rutina = {
    id: 7,
    nombre: "Pecho",
    predefinida: false,
    ejercicios: [
      { id: 1, nombre: "Press de banca", series: 4, reps_min: 6, reps_max: 8 },
      { id: 2, nombre: "Aperturas", series: 3, reps_min: 10, reps_max: 12 },
    ],
    sustituciones: [{ original_id: 1, nuevo_id: 5, nombre: "Press con mancuernas" }],
  };
  const { rutina: hoy, originales } = conSustituciones(rutina);
  expect(hoy.ejercicios.map((e) => [e.id, e.nombre, e.series])).toEqual([
    [5, "Press con mancuernas", 4],
    [2, "Aperturas", 3],
  ]);
  expect(originales.get(5)).toEqual({ id: 1, nombre: "Press de banca" });
  expect(conSustituciones({ ...rutina, sustituciones: undefined }).rutina.ejercicios[0].id).toBe(1);
});
