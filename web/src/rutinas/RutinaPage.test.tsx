import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { simularFetch } from "../test-setup";
import { RutinaPage } from "./RutinaPage";

afterEach(() => {
  window.location.hash = "";
});

const ej = (id: number, nombre: string, series = 3, reps_min: number | null = 8, reps_max: number | null = 12) => ({
  id,
  nombre,
  series,
  reps_min,
  reps_max,
});
const PREDEFINIDA = {
  id: 1,
  nombre: "Pecho",
  predefinida: true,
  ejercicios: [ej(10, "Press de banca"), ej(11, "Aperturas")],
};
const MIA = { ...PREDEFINIDA, id: 7, nombre: "Mi pecho", predefinida: false };

/** Pinta la rutina; si es tuya y tiene ejercicios, pulsa «Editar» para ver los controles (9i). */
async function pintar(rutina: object, ...respuestas: { status: number; body: unknown }[]) {
  const fetch = simularFetch({ status: 200, body: rutina }, ...respuestas);
  render(<RutinaPage rutinaId={(rutina as { id: number }).id} onSesionCaducada={vi.fn()} />);
  await screen.findByRole("heading", { level: 2 });
  const r = rutina as { predefinida: boolean; ejercicios: unknown[] };
  if (!r.predefinida && r.ejercicios.length > 0) fireEvent.click(screen.getByRole("button", { name: "Editar" }));
  return fetch;
}

const nombres = () =>
  within(screen.getByRole("list", { name: "Ejercicios de la rutina" }))
    .getAllByRole("link")
    .map((a) => a.textContent);

test("predefinida: muestra sus ejercicios en orden, sin botones de edición", async () => {
  await pintar(PREDEFINIDA);
  expect(nombres()).toEqual(["Press de banca", "Aperturas"]);
  for (const nombre of ["Opciones de la rutina", "Añadir ejercicio", /Quitar/, /Subir/]) {
    expect(screen.queryByRole("button", { name: nombre })).toBeNull();
  }
  expect(screen.getByText("Rutina predefinida: no se puede modificar.")).toBeTruthy();
  // Se puede entrenar igualmente: botón fijo abajo
  expect(screen.getByRole("link", { name: "Empezar entrenamiento" }).getAttribute("href")).toBe(
    "#/rutinas/1/entrenar/0",
  );
});

test("sin ejercicios no hay botón de empezar", async () => {
  await pintar({ ...MIA, ejercicios: [] });
  expect(screen.getByText("Esta rutina aún no tiene ejercicios.")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Empezar entrenamiento" })).toBeNull();
});

test("predefinida: copiar lleva a la copia", async () => {
  const fetch = await pintar(PREDEFINIDA, { status: 201, body: { ...MIA, id: 15 } });
  fireEvent.click(screen.getByRole("button", { name: "Copiar a mis rutinas" }));
  await vi.waitFor(() => expect(window.location.hash).toBe("#/rutinas/15"));
  expect(fetch).toHaveBeenLastCalledWith("/api/rutinas/1/copiar", { method: "POST" });
});

test("propia: bajar un ejercicio envía el nuevo orden", async () => {
  const reordenada = { ...MIA, ejercicios: [ej(11, "Aperturas"), ej(10, "Press de banca")] };
  const fetch = await pintar(MIA, { status: 200, body: reordenada });
  expect((screen.getByRole("button", { name: "Subir Press de banca" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Bajar Press de banca" }));

  await vi.waitFor(() => expect(nombres()).toEqual(["Aperturas", "Press de banca"]));
  const [url, init] = fetch.mock.calls[1];
  expect(url).toBe("/api/rutinas/7/orden");
  expect(init.method).toBe("PUT");
  expect(JSON.parse(init.body)).toEqual({ ejercicios: [11, 10] });
});

test("propia: quitar un ejercicio pide confirmación", async () => {
  const fetch = await pintar(MIA, { status: 200, body: { ...MIA, ejercicios: [ej(10, "Press de banca")] } });
  fireEvent.click(screen.getByRole("button", { name: "Quitar Aperturas" }));
  const hoja = screen.getByRole("dialog", { name: "Quitar ejercicio" });
  expect(hoja.textContent).toContain("¿Quitar «Aperturas» de la rutina?");
  expect(fetch).toHaveBeenCalledTimes(1);
  fireEvent.click(within(hoja).getByRole("button", { name: "Sí, quitar" }));
  await vi.waitFor(() => expect(nombres()).toEqual(["Press de banca"]));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(fetch).toHaveBeenLastCalledWith("/api/rutinas/7/ejercicios/11", { method: "DELETE" });
});

test("propia: añadir un ejercicio con el buscador", async () => {
  const sentadilla = { id: 3, nombre: "Sentadilla", propio: false, imagen: null };
  const fetch = await pintar(
    MIA,
    { status: 200, body: [sentadilla] },
    { status: 200, body: { ...MIA, ejercicios: [...MIA.ejercicios, ej(3, "Sentadilla")] } },
  );
  fireEvent.click(screen.getByRole("button", { name: "Añadir ejercicio" }));
  const anadir = screen.getByRole("button", { name: "Añadir a la rutina" }) as HTMLButtonElement;
  expect(anadir.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Ejercicio a añadir"), { target: { value: "senta" } });
  fireEvent.click(await screen.findByRole("button", { name: "Sentadilla" }));
  fireEvent.click(anadir);

  await vi.waitFor(() => expect(nombres()).toEqual(["Press de banca", "Aperturas", "Sentadilla"]));
  expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual({ ejercicio_id: 3 });
});

test("propia: añadir uno repetido muestra el aviso", async () => {
  await pintar(
    MIA,
    { status: 200, body: [{ id: 10, nombre: "Press de banca", propio: false, imagen: null }] },
    { status: 409, body: { error: "Ese ejercicio ya está en la rutina" } },
  );
  fireEvent.click(screen.getByRole("button", { name: "Añadir ejercicio" }));
  fireEvent.change(screen.getByLabelText("Ejercicio a añadir"), { target: { value: "press" } });
  const sugerencias = await screen.findByRole("list", { name: "Sugerencias" });
  fireEvent.click(within(sugerencias).getByRole("button", { name: "Press de banca" }));
  fireEvent.click(screen.getByRole("button", { name: "Añadir a la rutina" }));
  expect((await screen.findByRole("alert")).textContent).toBe("Ese ejercicio ya está en la rutina");
});

test("propia: renombrar desde el menú ⋯", async () => {
  await pintar(MIA, { status: 200, body: { ...MIA, nombre: "Pecho y tríceps" } });
  fireEvent.click(screen.getByRole("button", { name: "Opciones de la rutina" }));
  fireEvent.click(screen.getByRole("button", { name: "Renombrar" }));
  expect((screen.getByLabelText("Nuevo nombre") as HTMLInputElement).value).toBe("Mi pecho");
  fireEvent.change(screen.getByLabelText("Nuevo nombre"), { target: { value: "Pecho y tríceps" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar nombre" }));
  expect(await screen.findByRole("heading", { name: "Pecho y tríceps" })).toBeTruthy();
});

test("propia: borrar pide confirmación y vuelve a la lista", async () => {
  const fetch = await pintar(MIA, { status: 204, body: null });
  fireEvent.click(screen.getByRole("button", { name: "Opciones de la rutina" }));
  fireEvent.click(screen.getByRole("button", { name: "Borrar rutina" }));
  expect(screen.getByText(/Tus series no se borran/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Sí, borrar" }));
  await vi.waitFor(() => expect(window.location.hash).toBe("#/rutinas"));
  expect(fetch).toHaveBeenLastCalledWith("/api/rutinas/7", { method: "DELETE" });
});

test("muestra el plan de cada ejercicio", async () => {
  await pintar({ ...MIA, ejercicios: [ej(10, "Press de banca"), ej(11, "Aperturas", 4, null, null)] });
  const filas = within(screen.getByRole("list", { name: "Ejercicios de la rutina" })).getAllByRole("listitem");
  expect(filas[0].textContent).toContain("Press de banca3 × 8-12");
  expect(filas[0].textContent).toContain("8-12 reps");
  expect(filas[1].textContent).toContain("Aperturas4 series");
  expect(filas[1].textContent).toContain("Sin objetivo");
});

test("propia: [+] guarda una serie más al momento", async () => {
  const fetch = await pintar(MIA, {
    status: 200,
    body: { ...MIA, ejercicios: [ej(10, "Press de banca", 4), ej(11, "Aperturas")] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Más series de Press de banca" }));
  await vi.waitFor(() => expect(screen.getByText("4 × 8-12")).toBeTruthy());
  const [url, init] = fetch.mock.calls[1];
  expect(url).toBe("/api/rutinas/7/ejercicios/10");
  expect(init.method).toBe("PUT");
  expect(JSON.parse(init.body)).toEqual({ series: 4 });
});

test("propia: [−] desactivado con 1 serie", async () => {
  await pintar({ ...MIA, ejercicios: [ej(10, "Press de banca", 1)] });
  const menos = screen.getByRole("button", { name: "Menos series de Press de banca" }) as HTMLButtonElement;
  expect(menos.disabled).toBe(true);
});

test("propia: cambiar el objetivo de repeticiones", async () => {
  const fetch = await pintar(MIA, {
    status: 200,
    body: { ...MIA, ejercicios: [ej(10, "Press de banca", 3, 6, 8), ej(11, "Aperturas")] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Repeticiones objetivo de Press de banca" }));
  const campo = screen.getByLabelText("Repeticiones objetivo") as HTMLInputElement;
  expect(campo.value).toBe("8-12");
  fireEvent.change(campo, { target: { value: "6 a 8" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar objetivo" }));
  await vi.waitFor(() => expect(screen.getByText("3 × 6-8")).toBeTruthy());
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ reps_min: 6, reps_max: 8 });
});

test("propia: objetivo mal escrito avisa sin llamar a la API", async () => {
  const fetch = await pintar(MIA);
  fireEvent.click(screen.getByRole("button", { name: "Repeticiones objetivo de Press de banca" }));
  fireEvent.change(screen.getByLabelText("Repeticiones objetivo"), { target: { value: "muchas" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar objetivo" }));
  expect((await screen.findByRole("alert")).textContent).toContain("«8-12» o «10»");
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("predefinida: sin controles de series", async () => {
  await pintar(PREDEFINIDA);
  expect(screen.queryByRole("button", { name: /Más series/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /Repeticiones objetivo/ })).toBeNull();
});

test("rutina que no existe: aviso", async () => {
  simularFetch({ status: 404, body: { error: "La rutina no existe" } });
  render(<RutinaPage rutinaId={99} onSesionCaducada={vi.fn()} />);
  expect((await screen.findByRole("alert")).textContent).toBe("La rutina no existe");
});

test("recomendaciones con IA: solo en rutinas propias, y aplicar actualiza la lista", async () => {
  const recos = {
    resumen: "Añade fondos.",
    anadir: [{ ejercicio_id: 3, nombre: "Fondos", series: 3, reps_min: 8, reps_max: 10, motivo: "Tríceps." }],
    sustituir: [],
    objetivos: [],
  };
  await pintar(
    MIA,
    { status: 200, body: recos },
    { status: 200, body: { ...MIA, ejercicios: [...MIA.ejercicios, ej(3, "Fondos", 3, 8, 10)] } },
  );
  // Las recomendaciones, en la hoja «¿Cómo progreso?» (Fase 9i)
  fireEvent.click(screen.getByRole("button", { name: "¿Cómo progreso?" }));
  fireEvent.click(screen.getByRole("button", { name: "Pedir recomendaciones" }));
  fireEvent.click(await screen.findByRole("button", { name: "Aplicar: añadir Fondos" }));
  await vi.waitFor(() => expect(nombres()).toEqual(["Press de banca", "Aperturas", "Fondos"]));
});

test("predefinida: sin recomendaciones con IA", async () => {
  await pintar(PREDEFINIDA);
  expect(screen.queryByRole("region", { name: "Recomendaciones de la IA" })).toBeNull();
});

// --- Superseries (Fase 9g) --------------------------------------------------------------------

const TRES = { ...MIA, ejercicios: [ej(10, "Press de banca"), ej(11, "Aperturas"), ej(12, "Fondos")] };

test("propia: unir un ejercicio con el siguiente en superserie y separarlo", async () => {
  const unida = { ...TRES, ejercicios: [{ ...ej(10, "Press de banca"), con_siguiente: true }, ej(11, "Aperturas"), ej(12, "Fondos")] };
  const fetch = await pintar(TRES, { status: 200, body: unida }, { status: 200, body: TRES });
  // El último no se puede unir con nada
  expect(screen.getAllByRole("button", { name: /Superserie con el siguiente/ })).toHaveLength(2);

  fireEvent.click(screen.getByRole("button", { name: "Superserie con el siguiente (Press de banca)" }));
  expect(await screen.findByText("Superserie")).toBeTruthy();
  const [url, init] = fetch.mock.calls[1];
  expect([url, init.method, JSON.parse(init.body)]).toEqual([
    "/api/rutinas/7/ejercicios/10/superserie",
    "PUT",
    { con_siguiente: true },
  ]);
  // Unidos 1.º y 2.º, el 3.º ya no se puede unir (sería una cadena)
  expect(screen.queryAllByRole("button", { name: /Superserie con el siguiente/ })).toHaveLength(0);

  fireEvent.click(screen.getByRole("button", { name: "Separar la superserie (Press de banca)" }));
  await vi.waitFor(() => expect(screen.queryByText("Superserie")).toBeNull());
  expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual({ con_siguiente: false });
});

test("predefinida: sin botones de superserie", async () => {
  await pintar(PREDEFINIDA);
  expect(screen.queryByRole("button", { name: /Superserie/ })).toBeNull();
});

// --- Modo lectura (Fase 9i) -----------------------------------------------------------------

test("propia: por defecto en modo lectura; «Editar» muestra los controles y «Listo» los oculta", async () => {
  simularFetch({ status: 200, body: MIA });
  render(<RutinaPage rutinaId={7} onSesionCaducada={vi.fn()} />);
  await screen.findByRole("heading", { level: 2, name: "Mi pecho" });
  expect(screen.queryByRole("button", { name: /Quitar/ })).toBeNull();
  expect(screen.queryByRole("button", { name: "Añadir ejercicio" })).toBeNull();
  expect(screen.getByRole("link", { name: /Empezar entrenamiento/ })).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Editar" }));
  expect(screen.getByRole("button", { name: "Quitar Press de banca" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Añadir ejercicio" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Listo" }));
  expect(screen.queryByRole("button", { name: /Quitar/ })).toBeNull();
});

test("propia y vacía: empieza ya editando, para añadir el primer ejercicio", async () => {
  simularFetch({ status: 200, body: { ...MIA, ejercicios: [] } });
  render(<RutinaPage rutinaId={7} onSesionCaducada={vi.fn()} />);
  expect(await screen.findByRole("button", { name: "Añadir ejercicio" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
});
