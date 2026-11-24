import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { simularFetch } from "./test-setup";

const ANA = { id: 1, nombre_usuario: "ana" };
const ENTRADA = {
  id: 4,
  fecha: "2026-11-09",
  rutina_id: 3,
  rutina_nombre: "Pecho",
  num_ejercicios: 2,
  num_series: 5,
};

const SIN_PLAN = { status: 200, body: { dias: Array(7).fill(null) } };
const SIN_CAMBIOS = { status: 200, body: { dias: [] } };

afterEach(() => {
  window.location.hash = "";
});

test("sin sesión muestra el nombre de la app y el inicio de sesión", async () => {
  simularFetch({ status: 401, body: { error: "Inicia sesión para continuar" } });
  render(<App />);
  expect(screen.getByRole("heading", { name: "Gym Log" })).toBeTruthy();
  expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeTruthy();
});

test("con sesión, la primera pantalla es el inicio y la navegación lo marca", async () => {
  simularFetch(
    { status: 200, body: ANA },
    { status: 200, body: [] },
    { status: 200, body: [] },
    { status: 200, body: [] },
    SIN_PLAN,
    SIN_CAMBIOS,
  );
  render(<App />);
  expect(await screen.findByRole("link", { name: "Elegir rutina" })).toBeTruthy();
  // Saludo según la hora, con el nombre (Fase 9i): «Buenas tardes, ana.», «Lunes, ana…»
  expect(document.querySelector(".saludo")!.textContent).toMatch(/^[^,]+, ana\./);
  // La pantalla va en su contenedor (entra con fundido); las pestañas quedan fuera, fijas
  expect(document.querySelector(".pantalla .saludo")).toBeTruthy();
  expect(document.querySelector(".pantalla nav")).toBeNull();
  const nav = screen.getByRole("navigation", { name: "Secciones" });
  expect(within(nav).getAllByRole("link").map((a) => a.textContent)).toEqual([
    "Inicio",
    "Entrenar",
    "Diario",
    "Ejercicios",
    "Perfil",
  ]);
  expect(within(nav).getByRole("link", { current: "page" }).textContent).toBe("Inicio");
  // Con sesión, el nombre de la app queda solo para lectores de pantalla
  expect(screen.getByRole("heading", { level: 1, name: "Gym Log" }).className).toBe("oculto");
});

test("el diario lista los entrenamientos y abre su detalle", async () => {
  window.location.hash = "#/diario";
  const fetch = simularFetch(
    { status: 200, body: ANA },
    { status: 200, body: [ENTRADA] },
    { status: 200, body: [] },
    SIN_PLAN,
    { status: 200, body: [] },
    SIN_CAMBIOS,
    {
      status: 200,
      body: {
        ...ENTRADA,
        ejercicios: [
          {
            id: 10,
            nombre: "Press de banca",
            series: [{ id: 1, fecha: "2026-11-09", ejercicio_id: 10, ejercicio: "Press de banca", peso_kg: 80, repeticiones: 8 }],
          },
        ],
      },
    },
  );
  render(<App />);
  const lista = await screen.findByRole("list", { name: "Entrenamientos" });
  expect(lista.textContent).toContain("Lun 09/11 · Pecho");
  expect(lista.textContent).toContain("2 ejercicios · 5 series");
  expect(fetch).toHaveBeenCalledWith("/api/entrenamientos", undefined);

  window.location.hash = within(lista).getByRole("link").getAttribute("href")!;
  window.dispatchEvent(new HashChangeEvent("hashchange"));
  expect(await screen.findByRole("heading", { name: "Lun 09/11 · Pecho" })).toBeTruthy();
  expect(screen.getByRole("list", { name: "Series de Press de banca" }).textContent).toContain("80 kg × 8");
  const nav = screen.getByRole("navigation", { name: "Secciones" });
  expect(within(nav).getByRole("link", { current: "page" }).textContent).toBe("Diario");
});

test("cerrar sesión (en Perfil) vuelve a la pantalla de inicio de sesión", async () => {
  window.location.hash = "#/perfil";
  const fetch = simularFetch(
    { status: 200, body: ANA },
    { status: 200, body: { altura_cm: null, peso_corporal_kg: null } },
    { status: 204, body: null },
  );
  render(<App />);
  expect(await screen.findByText("ana")).toBeTruthy();
  const nav = screen.getByRole("navigation", { name: "Secciones" });
  expect(within(nav).getByRole("link", { current: "page" }).textContent).toBe("Perfil");
  fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));
  expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeTruthy();
  expect(fetch).toHaveBeenLastCalledWith("/api/auth/logout", { method: "POST" });
  // Quien entre después empieza en Inicio, no en el Perfil de la cuenta anterior
  expect(window.location.hash).toBe("#/");
});

test("al entrenar no hay pestañas; en el resumen final vuelven", async () => {
  const RUTINA = { id: 7, nombre: "Pecho", predefinida: false, ejercicios: [] };
  window.location.hash = "#/rutinas/7/entrenar/0";
  simularFetch({ status: 200, body: ANA }, { status: 200, body: RUTINA }, { status: 200, body: [] });
  const { unmount } = render(<App />);
  await screen.findByText(/no tiene ejercicios/);
  expect(screen.queryByRole("navigation", { name: "Secciones" })).toBeNull();
  unmount();

  window.location.hash = "#/rutinas/7/entrenar/fin";
  simularFetch({ status: 200, body: ANA }, { status: 200, body: RUTINA }, { status: 200, body: [] });
  render(<App />);
  await screen.findByText(/no tiene ejercicios/);
  expect(screen.getByRole("navigation", { name: "Secciones" })).toBeTruthy();
});

test("si la sesión caduca al cargar el diario, vuelve al inicio de sesión", async () => {
  window.location.hash = "#/diario";
  const caducada = { status: 401, body: { error: "Inicia sesión" } };
  simularFetch({ status: 200, body: ANA }, caducada, caducada, caducada, caducada, caducada);
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeTruthy();
});

test("avisa si no puede conectar con el servidor", async () => {
  simularFetch({ status: 500, body: null });
  render(<App />);
  expect((await screen.findByRole("alert")).textContent).toMatch(/servidor/);
});

test("al cambiar de pantalla, el contenido (#root, que es lo que se desliza) vuelve arriba", async () => {
  const raiz = document.createElement("div");
  raiz.id = "root";
  const scrollTo = vi.fn();
  Object.assign(raiz, { scrollTo });
  document.body.appendChild(raiz);
  simularFetch(
    { status: 200, body: ANA },
    { status: 200, body: [] },
    { status: 200, body: [] },
    { status: 200, body: [] },
    SIN_PLAN,
    SIN_CAMBIOS,
  );
  render(<App />);
  await screen.findByRole("link", { name: "Elegir rutina" });
  scrollTo.mockClear();

  simularFetch({ status: 200, body: { id: 1, nombre_usuario: "ana", nombre: null } });
  window.location.hash = "#/perfil";
  window.dispatchEvent(new HashChangeEvent("hashchange"));
  await vi.waitFor(() => expect(scrollTo).toHaveBeenCalledWith(0, 0));
  raiz.remove();
});

test("con sesión precarga las pestañas, y otra vez poco después de cada cambio", async () => {
  const { precargarPestanas } = await import("./precarga");
  const precarga = vi.mocked(precargarPestanas);
  precarga.mockClear();
  simularFetch(
    { status: 200, body: ANA },
    { status: 200, body: [] },
    { status: 200, body: [] },
    { status: 200, body: [] },
    SIN_PLAN,
    SIN_CAMBIOS,
  );
  render(<App />);
  await screen.findByRole("link", { name: "Elegir rutina" });
  expect(precarga).toHaveBeenCalledTimes(1);

  // Una escritura (p. ej. guardar el perfil) vacía la memoria y, poco después, se vuelve a precargar
  const { trasEscribir } = await import("./api/cache");
  trasEscribir();
  await vi.waitFor(() => expect(precarga).toHaveBeenCalledTimes(2), { timeout: 2000 });
});

test("sin sesión no se precarga nada", async () => {
  const { precargarPestanas } = await import("./precarga");
  vi.mocked(precargarPestanas).mockClear();
  simularFetch({ status: 401, body: { error: "Inicia sesión para continuar" } });
  render(<App />);
  await screen.findByRole("button", { name: "Entrar" });
  expect(precargarPestanas).not.toHaveBeenCalled();
});

// --- Bienvenida (Fase 9f) ------------------------------------------------------------------

const RUTINAS_Y_PLAN = [{ status: 200, body: [] }, SIN_PLAN] as const;

test("una cuenta nueva ve la bienvenida (sin pestañas) y al saltarla queda vista y va a Inicio", async () => {
  const fetch = simularFetch(
    { status: 200, body: { ...ANA, bienvenida_vista: false } },
    ...RUTINAS_Y_PLAN,
    { status: 204, body: null }, // PUT /perfil/bienvenida
    { status: 200, body: [] },
    { status: 200, body: [] },
    { status: 200, body: [] },
    SIN_PLAN,
    SIN_CAMBIOS,
  );
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Hola, ana. Elige con qué empezar" })).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: "Secciones" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Saltar" }));
  expect(await screen.findByRole("navigation", { name: "Secciones" })).toBeTruthy();
  const marcar = fetch.mock.calls.find(([url]) => url === "/api/perfil/bienvenida");
  expect(marcar?.[1].method).toBe("PUT");
  expect(window.location.hash).toBe("#/");
});

test("con la bienvenida ya vista no sale, pero se puede abrir desde #/bienvenida sin volver a marcarla", async () => {
  window.location.hash = "#/bienvenida";
  const fetch = simularFetch({ status: 200, body: { ...ANA, bienvenida_vista: true } }, ...RUTINAS_Y_PLAN);
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Hola, ana. Elige con qué empezar" })).toBeTruthy();
  // Inicio: parte ya está en memoria; se responde según la ruta, no por orden
  fetch.mockImplementation(async (url: string) =>
    Response.json(url.startsWith("/api/plan/semana") ? SIN_PLAN.body : url.startsWith("/api/plan/dias") ? SIN_CAMBIOS.body : []),
  );
  fireEvent.click(screen.getByRole("button", { name: "Saltar" }));
  expect(await screen.findByRole("navigation", { name: "Secciones" })).toBeTruthy();
  expect(fetch.mock.calls.some(([url]) => url === "/api/perfil/bienvenida")).toBe(false);
});
