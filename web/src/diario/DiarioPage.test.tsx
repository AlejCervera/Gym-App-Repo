import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { fechaLarga } from "../inicio/resumen";
import { hoyISO } from "../series/serie";
import { simularFetch } from "../test-setup";
import { diasDeLaSemana, limitesMes, sumarDias } from "./calendario";
import { DiarioPage } from "./DiarioPage";

const HOY = hoyISO();
const AYER = sumarDias(HOY, -1);
const PUSH = { id: 1, nombre: "Push", predefinida: false, ejercicios: [] };
const PIERNA = { id: 2, nombre: "Pierna", predefinida: false, ejercicios: [] };
const TODOS_PUSH = Array(7).fill({ id: 1, nombre: "Push" });

function pintar(
  opciones: { diario?: unknown[]; semana?: unknown[]; cambios?: unknown[]; series?: unknown[] },
  ...extra: { status: number; body: unknown }[]
) {
  const fetch = simularFetch(
    { status: 200, body: opciones.diario ?? [] },
    { status: 200, body: [PUSH, PIERNA] },
    { status: 200, body: { dias: opciones.semana ?? Array(7).fill(null) } },
    { status: 200, body: opciones.series ?? [] },
    { status: 200, body: { dias: opciones.cambios ?? [] } },
    ...extra,
  );
  render(<DiarioPage onSesionCaducada={vi.fn()} />);
  return fetch;
}

/** El botón de un día del calendario (su nombre empieza por la fecha larga). */
const dia = (fecha: string) => screen.getByRole("button", { name: new RegExp(`^${fechaLarga(fecha)}:`) });

test("el calendario (la semana de hoy) muestra lo planeado frente a lo hecho", async () => {
  const fetch = pintar({
    semana: TODOS_PUSH,
    diario: [{ id: 5, fecha: AYER, rutina_id: 1, rutina_nombre: "Push", num_ejercicios: 1, num_series: 3 }],
  });
  await screen.findByRole("link", { name: /Push/ });
  expect(dia(HOY).getAttribute("aria-label")).toBe(`${fechaLarga(HOY)}: pendiente · Push`);
  expect(dia(HOY).getAttribute("aria-current")).toBe("date");
  // Ayer puede caer en la semana anterior; solo se comprueba si está en esta
  if (diasDeLaSemana(HOY).includes(AYER)) {
    expect(dia(AYER).getAttribute("aria-label")).toBe(`${fechaLarga(AYER)}: hecho · Push`);
  }
  // Los cambios se piden por meses enteros: desde el día 1 del mes en que empieza la semana
  const desde = `${diasDeLaSemana(HOY)[0].slice(0, 7)}-01`;
  expect(fetch.mock.calls[4][0]).toMatch(new RegExp(`^/api/plan/dias\\?desde=${desde}&hasta=`));
});

test("«Ver el mes» despliega el mes; cambiar de mes pide los cambios de ese mes", async () => {
  const vacio = { status: 200, body: { dias: [] } };
  const fetch = pintar({}, vacio, vacio, vacio);
  fireEvent.click(await screen.findByRole("button", { name: "Ver el mes" }));
  const antes = screen.getByRole("heading", { level: 3, name: /de \d{4}$/ }).textContent;
  fireEvent.click(screen.getByRole("button", { name: "Mes siguiente" }));
  expect(screen.getByRole("heading", { level: 3, name: /de \d{4}$/ }).textContent).not.toBe(antes);
  const [anio, mes] = [Number(HOY.slice(0, 4)), Number(HOY.slice(5, 7))];
  const siguiente = mes === 12 ? `${anio + 1}-01-01` : `${anio}-${String(mes + 1).padStart(2, "0")}-01`;
  await vi.waitFor(() =>
    expect(fetch.mock.calls.some(([url]) => url === `/api/plan/dias?desde=${siguiente}&hasta=${limitesMes(Number(siguiente.slice(0, 4)), Number(siguiente.slice(5, 7)) - 1).hasta}`)).toBe(true),
  );
});

test("por defecto, la semana de hoy (7 días); las flechas cambian de semana (Fase 9i)", async () => {
  const vacio = { status: 200, body: { dias: [] } };
  pintar({ semana: TODOS_PUSH }, vacio, vacio);
  const dias = await screen.findByRole("list", { name: /^Días de / });
  expect(within(dias).getAllByRole("button")).toHaveLength(7);
  expect(dia(HOY)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Semana siguiente" }));
  expect(screen.queryByRole("button", { name: new RegExp(`^${fechaLarga(HOY)}:`) })).toBeNull();
  expect(dia(sumarDias(diasDeLaSemana(HOY)[0], 7))).toBeTruthy(); // el lunes que viene
  expect(screen.getByRole("button", { name: "Ver el mes" }).getAttribute("aria-expanded")).toBe("false");
});

test("tocar hoy abre su hoja; «Cambiar solo este día» guarda el cambio", async () => {
  const fetch = pintar(
    { semana: TODOS_PUSH },
    { status: 200, body: { fecha: HOY, rutina: { id: 2, nombre: "Pierna" } } },
  );
  await screen.findByRole("button", { name: "Semana anterior" });
  await vi.waitFor(() => expect(dia(HOY).getAttribute("aria-label")).toContain("Push"));
  fireEvent.click(dia(HOY));
  const hoja = screen.getByRole("dialog", { name: fechaLarga(HOY) });
  expect(hoja.textContent).toContain("Toca: Push");
  expect(within(hoja).getByRole("link", { name: "Empezar Push" }).getAttribute("href")).toBe("#/rutinas/1/entrenar/0");

  fireEvent.change(within(hoja).getByLabelText("Cambiar solo este día"), { target: { value: "2" } });
  await vi.waitFor(() => expect(hoja.textContent).toContain("Toca: Pierna (cambiado solo este día)"));
  const [url, init] = fetch.mock.calls[5];
  expect(url).toBe(`/api/plan/dias/${HOY}`);
  expect(JSON.parse(init.body)).toEqual({ rutina_id: 2 });
  expect(dia(HOY).getAttribute("aria-label")).toContain("Pierna");
});

test("un día cambiado se puede devolver al plan", async () => {
  const fetch = pintar(
    { semana: TODOS_PUSH, cambios: [{ fecha: HOY, rutina: null }] },
    { status: 204, body: null },
  );
  await vi.waitFor(() => expect(dia(HOY).getAttribute("aria-label")).toContain("descanso"));
  fireEvent.click(dia(HOY));
  const hoja = screen.getByRole("dialog");
  fireEvent.click(await within(hoja).findByRole("button", { name: "Volver al plan" }));
  await vi.waitFor(() => expect(hoja.textContent).toContain("Toca: Push"));
  expect(fetch).toHaveBeenLastCalledWith(`/api/plan/dias/${HOY}`, { method: "DELETE" });
});

test("un día pasado no se puede cambiar", async () => {
  pintar({ semana: TODOS_PUSH }, { status: 200, body: { dias: [] } });
  await screen.findByRole("button", { name: "Semana anterior" });
  fireEvent.click(screen.getByRole("button", { name: "Semana anterior" }));
  const pasado = screen.getAllByRole("button", { name: /no hecho/ })[0];
  fireEvent.click(pasado);
  const hoja = screen.getByRole("dialog");
  expect(hoja.textContent).toContain("Tocaba: Push");
  expect(within(hoja).queryByLabelText("Cambiar solo este día")).toBeNull();
});

test("editar el plan semanal", async () => {
  const fetch = pintar(
    {},
    { status: 200, body: { dias: [{ id: 1, nombre: "Push" }, null, { id: 2, nombre: "Pierna" }, null, null, null, null] } },
  );
  fireEvent.click(await screen.findByRole("button", { name: "Editar plan semanal" }));
  const hoja = screen.getByRole("dialog", { name: "Plan semanal" });
  expect((within(hoja).getByLabelText("Lunes") as HTMLSelectElement).value).toBe("descanso");
  fireEvent.change(within(hoja).getByLabelText("Lunes"), { target: { value: "1" } });
  fireEvent.change(within(hoja).getByLabelText("Miércoles"), { target: { value: "2" } });
  fireEvent.click(within(hoja).getByRole("button", { name: "Guardar plan" }));

  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  const [url, init] = fetch.mock.calls[5];
  expect(url).toBe("/api/plan/semana");
  expect(init.method).toBe("PUT");
  expect(JSON.parse(init.body)).toEqual({ dias: [1, null, 2, null, null, null, null] });
});

test("sin entrenos lo dice: al terminar un entreno se guarda solo", async () => {
  pintar({});
  expect(await screen.findByText(/El primer entreno siempre es el que más cuesta/)).toBeTruthy();
});

test("Progreso: entrenos y volumen de esta semana, y récords recientes", async () => {
  const s = (id: number, fecha: string, peso_kg: number) => ({
    id,
    fecha,
    ejercicio_id: 10,
    ejercicio: "Press de banca",
    peso_kg,
    repeticiones: 10,
  });
  pintar({
    diario: [{ id: 5, fecha: HOY, rutina_id: 1, rutina_nombre: "Push", num_ejercicios: 1, num_series: 2 }],
    series: [s(1, sumarDias(HOY, -14), 60), s(2, HOY, 62.5), s(3, HOY, 60)],
  });
  const progreso = await screen.findByRole("region", { name: "Progreso" });
  const entrenos = within(progreso).getByRole("article", { name: "Entrenos por semana" });
  expect(entrenos.querySelector(".lectura")!.textContent).toBe("1 entreno esta semana");
  const volumen = within(progreso).getByRole("article", { name: "Volumen semanal" });
  expect(volumen.querySelector(".lectura")!.textContent).toBe("1225 kg esta semana");
  const records = within(progreso).getByRole("list", { name: "Récords recientes" });
  expect(records.textContent).toContain("Press de banca");
  expect(records.textContent).toContain("62,5 kg × 10+2,5 kg");
  // Tres puntos para moverse entre las tarjetas; el primero marcado
  const puntos = within(progreso).getAllByRole("button", { name: /^Ver / });
  expect(puntos).toHaveLength(3);
  expect(puntos[0].getAttribute("aria-current")).toBe("true");
  fireEvent.click(puntos[2]);
  expect(puntos[2].getAttribute("aria-current")).toBe("true");
});

test("Progreso sin récords lo explica", async () => {
  pintar({});
  expect(await screen.findByText(/Aún no hay récords/)).toBeTruthy();
});
