import { expect, test, type Page } from "@playwright/test";
import { crearRutina, entrenar, irA, nombreUnico, registrar, serieEntrenando, terminarYGuardar } from "./cuentas";

// Fase 9i2: el entrenador con IA. Los e2e nunca llaman a Gemini: las respuestas de la IA se
// simulan en el navegador; guardar la propuesta, las sustituciones y el diario van contra la API real.

test.beforeEach(async ({ page }) => {
  await registrar(page, nombreUnico("coach"));
});

async function idEjercicio(page: Page, nombre: string): Promise<number> {
  const r = await page.request.get(`/api/ejercicios?q=${encodeURIComponent(nombre)}`);
  const lista = (await r.json()) as { id: number; nombre: string }[];
  return lista.find((e) => e.nombre === nombre)!.id;
}

test("describir una rutina, revisarla y guardarla: queda con sus ejercicios y en el plan", async ({ page }) => {
  const [sentadilla, banca] = [await idEjercicio(page, "Sentadilla"), await idEjercicio(page, "Press de banca")];
  await page.route("**/api/entrenador/rutina", (route) =>
    route.fulfill({
      json: {
        nombre: "Cuerpo entero",
        resumen: "Dos básicos.",
        ejercicios: [
          { ejercicio_id: sentadilla, nombre: "Sentadilla", series: 4, reps_min: 6, reps_max: 8 },
          { ejercicio_id: banca, nombre: "Press de banca", series: 3, reps_min: 8, reps_max: 10 },
        ],
        dias: [0, 1, 2, 3, 4, 5, 6], // todos: así hoy toca seguro
      },
    }),
  );
  await irA(page, "Entrenar");
  await page.getByRole("button", { name: "Crear rutina" }).click();
  await page.getByRole("button", { name: "O que te la prepare el entrenador" }).click();
  const hoja = page.getByRole("dialog", { name: "Que te la prepare el entrenador" });
  await expect(hoja.getByRole("status")).toContainText("Te quedan 5 consultas");
  await hoja.getByLabel("¿Qué quieres entrenar?").fill("cuerpo entero, 30 minutos");
  await hoja.getByRole("button", { name: "Proponer rutina" }).click();
  await expect(hoja.getByRole("list", { name: "Ejercicios propuestos" })).toContainText("Sentadilla4 × 6-8");
  await hoja.getByRole("button", { name: "Guardar rutina" }).click();

  await expect(page.getByRole("heading", { name: "Cuerpo entero", exact: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "Ejercicios de la rutina" })).toContainText("Sentadilla4 × 6-8");
  await irA(page, "Inicio");
  await expect(page.getByRole("article", { name: "Entrenar" })).toContainText("Cuerpo entero");
});

test("al acabar, el comentario del entrenador sale en el resumen", async ({ page }) => {
  await page.route("**/api/entrenamientos/*/comentario", (route) =>
    route.fulfill({ json: { comentario: "Primera vez con el press: buen comienzo. La próxima, 3 × 10." } }),
  );
  await entrenar(page, "Pecho", [["Press de banca", "60", "10"]]);
  const resumen = page.getByRole("article", { name: "Resumen del entrenamiento" });
  await expect(resumen.locator(".comentario-entrenador")).toContainText("Tu entrenador");
  await expect(resumen.locator(".comentario-entrenador")).toContainText("Primera vez con el press");
});

test("máquina ocupada: cambiar un ejercicio solo hoy y que su serie salga en el diario", async ({ page }) => {
  const militar = await idEjercicio(page, "Press militar");
  await page.route("**/api/entrenador/alternativas", (route) =>
    route.fulfill({ json: [{ ejercicio_id: militar, nombre: "Press militar", motivo: "Empuje con barra" }] }),
  );
  await crearRutina(page, "Empuje", ["Press de banca"]);
  await page.getByRole("link", { name: /Empezar entrenamiento/ }).click();
  await page.getByRole("article", { name: "Press de banca" }).getByRole("button", { name: "Máquina ocupada" }).click();
  await page.getByRole("button", { name: "Solo hoy: Press militar" }).click();

  const paso = page.getByRole("article", { name: "Press militar" });
  await expect(paso.getByText("Hoy en lugar de")).toBeVisible();
  await serieEntrenando(page, "Press militar", "40", "10");
  await terminarYGuardar(page);
  await page.getByRole("link", { name: "Ver en el diario" }).click();
  await expect(page.getByRole("article", { name: "Press militar" })).toBeVisible();

  // La rutina sigue igual: el cambio era solo para hoy
  await irA(page, "Entrenar");
  await page.getByRole("list", { name: "Mis rutinas" }).getByRole("link", { name: "Empuje", exact: true }).click();
  await expect(page.getByRole("list", { name: "Ejercicios de la rutina" })).toContainText("Press de banca");
});
