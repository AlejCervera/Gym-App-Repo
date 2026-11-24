import { expect, test } from "vitest";
import { queViene, textoValores } from "./descanso";

const EJS = [
  { id: 1, nombre: "Press de banca" },
  { id: 2, nombre: "Aperturas" },
  { id: 3, nombre: "Fondos" },
];
const v = (peso: string, repeticiones: string) => ({ peso, repeticiones });
const valores = (i: number) => [v("80", "8"), v("14", "12"), v("", "10")][i];

test("si al ejercicio le quedan series, viene la siguiente con sus valores de la última vez", () => {
  expect(queViene(EJS, 0, () => 2, () => 1, valores)).toEqual({
    tipo: "serie",
    numero: 3,
    ejercicio: "Press de banca",
    valores: v("80", "8"),
  });
});

test("si no, el primer ejercicio posterior con series pendientes (se salta los completos)", () => {
  const quedan = (i: number) => [0, 0, 3][i];
  expect(queViene(EJS, 0, () => 3, quedan, valores)).toEqual({
    tipo: "ejercicio",
    indice: 2,
    ejercicio: "Fondos",
    valores: v("", "10"),
  });
});

test("sin nada pendiente después: el fin (aunque quede algo antes, ya se volverá con la lista)", () => {
  const quedan = (i: number) => [2, 0, 0][i];
  expect(queViene(EJS, 2, () => 3, quedan, valores)).toEqual({ tipo: "fin" });
});

test("textoValores", () => {
  expect(textoValores(v("82,5", "8"))).toBe("82,5 kg × 8");
  expect(textoValores(v("", "10"))).toBe("× 10");
  expect(textoValores(v("20", ""))).toBe("20 kg");
  expect(textoValores(v("", ""))).toBe("");
});
