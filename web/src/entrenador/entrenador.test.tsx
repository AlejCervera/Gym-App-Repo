// Fase 9i2: las piezas del entrenador con IA (la IA nunca se llama: se simulan las respuestas).
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { simularFetch } from "../test-setup";
import { HojaAlternativas } from "./HojaAlternativas";
import { HojaCrearRutina } from "./HojaCrearRutina";
import { IdeaEntrenador } from "./IdeaEntrenador";

const CUPO = (restantes: number) => ({ status: 200, body: { restantes, limite: 5 } });
const PROPUESTA = {
  nombre: "Pierna sin máquinas",
  resumen: "Básicos con barra.",
  ejercicios: [
    { ejercicio_id: 3, nombre: "Sentadilla", series: 4, reps_min: 6, reps_max: 8 },
    { ejercicio_id: 4, nombre: "Peso muerto", series: 3, reps_min: 5, reps_max: 5 },
  ],
  dias: [0, 3],
};

test("crear con el entrenador: describir, revisar (nombre y días) y guardar", async () => {
  const guardada = { id: 30, nombre: "Mi pierna", predefinida: false, ejercicios: [] };
  const fetch = simularFetch(CUPO(5), { status: 200, body: PROPUESTA }, { status: 201, body: guardada });
  const onGuardada = vi.fn();
  render(<HojaCrearRutina onGuardada={onGuardada} onCerrar={vi.fn()} />);
  expect((await screen.findByText(/Te quedan 5 consultas/)).textContent).toBe(
    "Te quedan 5 consultas al entrenador hoy.",
  );
  const proponer = screen.getByRole("button", { name: "Proponer rutina" });
  expect(proponer.hasAttribute("disabled")).toBe(true); // sin descripción
  fireEvent.change(screen.getByLabelText("¿Qué quieres entrenar?"), { target: { value: "pierna sin máquinas" } });
  fireEvent.click(proponer);

  const ejercicios = await screen.findByRole("list", { name: "Ejercicios propuestos" });
  expect(within(ejercicios).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
    "Sentadilla4 × 6-8",
    "Peso muerto3 × 5",
  ]);
  expect(screen.getByRole("button", { name: "Lunes" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Viernes" })); // añadir el viernes
  fireEvent.click(screen.getByRole("button", { name: "Lunes" })); // y quitar el lunes
  fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Mi pierna" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar rutina" }));

  await vi.waitFor(() => expect(onGuardada).toHaveBeenCalledWith(guardada));
  const [url, init] = fetch.mock.calls[2];
  expect(url).toBe("/api/rutinas/desde-propuesta");
  expect(JSON.parse(init.body)).toEqual({
    nombre: "Mi pierna",
    dias: [3, 4],
    ejercicios: [
      { ejercicio_id: 3, series: 4, reps_min: 6, reps_max: 8 },
      { ejercicio_id: 4, series: 3, reps_min: 5, reps_max: 5 },
    ],
  });
});

test("crear con el entrenador: sin cupo, no deja pedir", async () => {
  simularFetch(CUPO(0));
  render(<HojaCrearRutina onGuardada={vi.fn()} onCerrar={vi.fn()} />);
  expect(await screen.findByText(/Vuelve mañana/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("¿Qué quieres entrenar?"), { target: { value: "pierna" } });
  expect(screen.getByRole("button", { name: "Proponer rutina" }).hasAttribute("disabled")).toBe(true);
});

test("crear con el entrenador: si la IA falla, lo dice y se puede reintentar", async () => {
  simularFetch(CUPO(5), { status: 502, body: { error: "La IA ha dado una respuesta que no es válida." } }, CUPO(5));
  render(<HojaCrearRutina onGuardada={vi.fn()} onCerrar={vi.fn()} />);
  fireEvent.change(await screen.findByLabelText("¿Qué quieres entrenar?"), { target: { value: "pierna" } });
  fireEvent.click(screen.getByRole("button", { name: "Proponer rutina" }));
  expect((await screen.findByRole("alert")).textContent).toContain("no es válida");
  expect(screen.getByRole("button", { name: "Proponer rutina" })).toBeTruthy();
});

test("máquina ocupada: pide alternativas una sola vez y elegir «Solo hoy» o «En la rutina»", async () => {
  const fetch = simularFetch(
    { status: 200, body: [{ ejercicio_id: 2, nombre: "Press militar", motivo: "Empuje con barra" }] },
    CUPO(3),
  );
  const soloHoy = vi.fn(async () => {});
  const onCerrar = vi.fn();
  render(
    <HojaAlternativas
      ejercicio={{ id: 1, nombre: "Press de banca" }}
      onSoloHoy={soloHoy}
      onEnLaRutina={vi.fn(async () => {})}
      onCerrar={onCerrar}
    />,
  );
  expect(screen.getByRole("dialog", { name: "En lugar de Press de banca" })).toBeTruthy();
  const lista = await screen.findByRole("list", { name: "Alternativas" });
  expect(lista.textContent).toContain("Press militarEmpuje con barra");
  expect(screen.getByRole("button", { name: "En la rutina: Press militar" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Solo hoy: Press militar" }));
  await vi.waitFor(() => expect(onCerrar).toHaveBeenCalled());
  expect(soloHoy).toHaveBeenCalledWith({ ejercicio_id: 2, nombre: "Press militar", motivo: "Empuje con barra" });
  expect(fetch.mock.calls.filter(([url]) => url === "/api/entrenador/alternativas")).toHaveLength(1);
});

test("máquina ocupada en una predefinida: solo «Solo hoy»", async () => {
  simularFetch({ status: 200, body: [{ ejercicio_id: 2, nombre: "Press militar", motivo: "x" }] }, CUPO(3));
  render(<HojaAlternativas ejercicio={{ id: 1, nombre: "Press de banca" }} onSoloHoy={vi.fn()} onCerrar={vi.fn()} />);
  await screen.findByRole("list", { name: "Alternativas" });
  expect(screen.queryByRole("button", { name: /En la rutina/ })).toBeNull();
});

const serie = (id: number, fecha: string, peso_kg: number, repeticiones: number) => ({
  id,
  fecha,
  ejercicio_id: 10,
  ejercicio: "Press de banca",
  peso_kg,
  repeticiones,
});
const MIA = {
  id: 7,
  nombre: "Pecho",
  predefinida: false,
  ejercicios: [{ id: 10, nombre: "Press de banca", series: 3, reps_min: 8, reps_max: 12 }],
};

test("idea del entrenador: si llevas 3 sesiones igual, lo dice y lleva a «¿Cómo progreso?»", () => {
  const series = [serie(1, "2026-11-01", 80, 8), serie(2, "2026-11-05", 80, 8), serie(3, "2026-11-09", 80, 8)];
  render(<IdeaEntrenador rutina={MIA} series={series} />);
  const idea = screen.getByRole("article", { name: "Tu entrenador tiene una idea" });
  expect(idea.textContent).toContain("Llevas 3 sesiones sin mejorar en Press de banca");
  const enlace = within(idea).getByRole("link");
  expect(enlace.getAttribute("href")).toBe("#/rutinas/7");
  fireEvent.click(enlace);
  expect(sessionStorage.getItem("abrir-consejos")).toBe("7");
});

test("idea del entrenador: nada si mejoras o si la rutina es predefinida", () => {
  const mejorando = [serie(1, "2026-11-01", 80, 8), serie(2, "2026-11-05", 80, 9), serie(3, "2026-11-09", 82.5, 8)];
  const { container, rerender } = render(<IdeaEntrenador rutina={MIA} series={mejorando} />);
  expect(container.textContent).toBe("");
  const igual = [serie(1, "2026-11-01", 80, 8), serie(2, "2026-11-05", 80, 8), serie(3, "2026-11-09", 80, 8)];
  rerender(<IdeaEntrenador rutina={{ ...MIA, predefinida: true }} series={igual} />);
  expect(container.textContent).toBe("");
});
