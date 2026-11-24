// Fase 9i3: el descanso protagonista.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { hoyISO } from "../series/serie";
import { simularFetch } from "../test-setup";
import { guardarCronometro, iniciar, leerCronometro } from "./cronometro";
import { DescansoGrande, VOLVER_TRAS_MS } from "./DescansoGrande";
import { EntrenarPage } from "./EntrenarPage";

const HOY = hoyISO();
const ej = (id: number, nombre: string, series: number) => ({ id, nombre, series, reps_min: 8, reps_max: 12 });
const RUTINA = { id: 7, nombre: "Pecho", predefinida: false, ejercicios: [ej(10, "Press de banca", 2), ej(11, "Aperturas", 1)] };
const serie = (id: number, fecha: string, ejercicio_id: number, peso_kg: number, repeticiones: number) => ({
  id,
  fecha,
  ejercicio_id,
  ejercicio: "Press de banca",
  peso_kg,
  repeticiones,
});
/** La última vez: 80 × 8 y 77,5 × 6 (para ver «lo que viene» con valores). */
const ANTES = [serie(1, "2020-01-15", 10, 80, 8), serie(2, "2020-01-15", 10, 77.5, 6)];

afterEach(() => {
  vi.useRealTimers();
  window.location.hash = "";
});

async function hacerSerie(...extra: { status: number; body: unknown }[]) {
  simularFetch(
    { status: 200, body: RUTINA },
    { status: 200, body: ANTES },
    { status: 200, body: { ejercicio: { id: 10, nombre: "Press de banca", propio: false, imagen: null }, series: ANTES } },
    { status: 201, body: serie(20, HOY, 10, 80, 8) },
    ...extra,
  );
  render(<EntrenarPage rutinaId={7} paso={0} onSesionCaducada={vi.fn()} />);
  await screen.findByRole("article", { name: "Press de banca" });
  fireEvent.click(screen.getByRole("button", { name: "Hecha · empezar descanso" }));
  return screen.findByRole("region", { name: "Descanso" });
}

test("tras «Hecha», el reloj grande con el tiempo y lo que viene (con los valores de la última vez)", async () => {
  const descanso = await hacerSerie();
  expect(within(descanso).getByRole("timer", { name: "Tiempo de descanso" }).textContent).toMatch(/^1:(30|29)$/);
  expect(within(descanso).getByLabelText("Lo que viene").textContent).toBe(
    "Siguiente: serie 2Press de banca · 77,5 kg × 6",
  );
  expect(within(descanso).getByRole("button", { name: "Preparar la serie 2" })).toBeTruthy();
  // El anillo pequeño de la cabecera no se duplica mientras tanto
  expect(screen.getAllByRole("timer")).toHaveLength(1);
});

test("−15 s y +15 s cambian el tiempo que queda", async () => {
  const descanso = await hacerSerie();
  const reloj = () => within(descanso).getByRole("timer").textContent;
  fireEvent.click(within(descanso).getByRole("button", { name: "Restar 15 segundos" }));
  expect(reloj()).toMatch(/^1:(15|14)$/);
  fireEvent.click(within(descanso).getByRole("button", { name: "Sumar 15 segundos" }));
  fireEvent.click(within(descanso).getByRole("button", { name: "Sumar 15 segundos" }));
  expect(reloj()).toMatch(/^1:(45|44)$/);
});

test("«Saltar» termina el descanso y vuelve a la serie", async () => {
  const descanso = await hacerSerie();
  fireEvent.click(within(descanso).getByRole("button", { name: "Saltar el descanso" }));
  expect(screen.queryByRole("region", { name: "Descanso" })).toBeNull();
  expect(screen.queryByRole("timer")).toBeNull();
});

test("«Preparar la serie» vuelve a los números sin parar el descanso; el anillo pequeño lo reabre", async () => {
  const descanso = await hacerSerie();
  fireEvent.click(within(descanso).getByRole("button", { name: "Preparar la serie 2" }));
  expect(screen.queryByRole("region", { name: "Descanso" })).toBeNull();
  expect(screen.getByRole("timer", { name: "Tiempo de descanso" })).toBeTruthy(); // el pequeño, en marcha
  fireEvent.click(screen.getByRole("button", { name: "Abrir el descanso" }));
  expect(screen.getByRole("region", { name: "Descanso" })).toBeTruthy();
});

test("«Más ajustes del descanso» abre la hoja de siempre (pausa y descanso del ejercicio)", async () => {
  const descanso = await hacerSerie();
  fireEvent.click(within(descanso).getByRole("button", { name: "Más ajustes del descanso" }));
  expect(screen.getByRole("dialog", { name: "Descanso" })).toBeTruthy();
});

test("al llegar a 0 dice «¡A por la serie N!» y a los 3 s avisa para volver", () => {
  vi.useFakeTimers();
  const cronometro = iniciar(60_000, Date.now() - 60_000); // ya terminado
  const onTerminado = vi.fn();
  render(
    <DescansoGrande
      cronometro={cronometro}
      onCambiar={vi.fn()}
      viene={{ tipo: "serie", numero: 3, ejercicio: "Press de banca", valores: { peso: "80", repeticiones: "8" } }}
      onPreparar={vi.fn()}
      onAjustes={vi.fn()}
      onTerminado={onTerminado}
    />,
  );
  expect(screen.getByText("¡A por la serie 3!")).toBeTruthy();
  act(() => vi.advanceTimersByTime(VOLVER_TRAS_MS - 100));
  expect(onTerminado).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(200));
  expect(onTerminado).toHaveBeenCalledTimes(1);
});

test("en la última serie: «Era la última serie» y el botón lleva a terminar", () => {
  const onPreparar = vi.fn();
  render(
    <DescansoGrande
      cronometro={iniciar(90_000, Date.now())}
      onCambiar={vi.fn()}
      viene={{ tipo: "fin" }}
      onPreparar={onPreparar}
      onAjustes={vi.fn()}
      onTerminado={vi.fn()}
    />,
  );
  expect(screen.getByLabelText("Lo que viene").textContent).toContain("Era la última serie.");
  fireEvent.click(screen.getByRole("button", { name: "Terminar entreno" }));
  expect(onPreparar).toHaveBeenCalled();
});

test("elegir un ejercicio en la lista pliega el reloj grande; el descanso sigue en el anillo pequeño", async () => {
  await hacerSerie();
  fireEvent.click(screen.getByRole("button", { name: "Ejercicios" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("link", { name: "Press de banca" }));
  expect(screen.queryByRole("region", { name: "Descanso" })).toBeNull();
  expect(screen.getByRole("timer", { name: "Tiempo de descanso" })).toBeTruthy();
});

test("al terminar el entreno se quita el descanso: el siguiente entreno no empieza con el reloj grande", async () => {
  guardarCronometro(iniciar(90_000, Date.now()));
  simularFetch({ status: 200, body: RUTINA }, { status: 200, body: [] });
  render(<EntrenarPage rutinaId={7} paso="fin" onSesionCaducada={vi.fn()} />);
  await screen.findByRole("article", { name: "Resumen del entrenamiento" });
  expect(leerCronometro()).toBeNull();
});
