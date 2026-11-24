import { expect, type Page } from "@playwright/test";
import { CODIGO } from "./entorno";

export const PASSWORD = "contraseña-e2e";

/** Nombre único por ejecución para que las pruebas no choquen entre sí. */
export function nombreUnico(prefijo: string) {
  return `${prefijo}${Date.now()}${Math.floor(Math.random() * 1000)}`.slice(0, 30);
}

/** Crea una cuenta nueva y se queda en la bienvenida (Fase 9f). */
export async function registrarSinSaltar(page: Page, usuario: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Crear una cuenta" }).click();
  await page.getByLabel("Usuario").fill(usuario);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByLabel("Código de invitación").fill(CODIGO);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByText("Paso 1 de 3")).toBeVisible();
}

/** Crea una cuenta nueva, salta la bienvenida y queda en la pantalla de Inicio. */
export async function registrar(page: Page, usuario: string) {
  await registrarSinSaltar(page, usuario);
  await page.getByRole("button", { name: "Saltar" }).click();
  await expect(page.getByRole("navigation", { name: "Secciones" })).toBeVisible();
}

export async function entrar(page: Page, usuario: string, password = PASSWORD) {
  await page.getByLabel("Usuario").fill(usuario);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

/** «Cerrar sesión» está en la pestaña Perfil. */
export async function salir(page: Page) {
  await irA(page, "Perfil");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
}

/** Pestañas de la barra inferior. «Entrenar» abre la lista de rutinas. */
export async function irA(page: Page, seccion: "Inicio" | "Entrenar" | "Diario" | "Ejercicios" | "Perfil") {
  await page
    .getByRole("navigation", { name: "Secciones" })
    .getByRole("link", { name: seccion, exact: true })
    .click();
}

/** Crea un ejercicio propio desde «Mis ejercicios». */
export async function crearEjercicioPropio(page: Page, nombre: string) {
  await irA(page, "Ejercicios");
  await page.getByRole("button", { name: "Crear ejercicio" }).click();
  const hoja = page.getByRole("dialog", { name: "Nuevo ejercicio" });
  await hoja.getByLabel("Nombre del ejercicio").fill(nombre);
  await hoja.getByRole("button", { name: "Crear", exact: true }).click();
  await expect(
    page.getByRole("list", { name: "Mis ejercicios" }).getByRole("link", { name: nombre, exact: true }),
  ).toBeVisible();
}

/** En la pantalla de una rutina propia: añade un ejercicio buscándolo. */
/** Pasa la rutina a modo edición si está en modo lectura (Fase 9i). */
export async function editarRutina(page: Page) {
  const editar = page.getByRole("button", { name: "Editar", exact: true });
  await expect(page.getByRole("button", { name: "Opciones de la rutina" })).toBeVisible();
  if (await editar.isVisible()) await editar.click();
  await expect(page.getByRole("button", { name: "Añadir ejercicio" })).toBeVisible();
}

export async function anadirARutina(page: Page, busqueda: string, nombre = busqueda) {
  await editarRutina(page);
  await page.getByRole("button", { name: "Añadir ejercicio" }).click();
  await page.getByLabel("Ejercicio a añadir").fill(busqueda);
  await page
    .getByRole("list", { name: "Sugerencias" })
    .getByRole("button", { name: nombre, exact: true })
    .click();
  await page.getByRole("button", { name: "Añadir a la rutina" }).click();
  await expect(
    page.getByRole("list", { name: "Ejercicios de la rutina" }).getByRole("link", { name: nombre, exact: true }),
  ).toBeVisible();
}

/** Crea una rutina propia con esos ejercicios; queda en su pantalla. */
export async function crearRutina(page: Page, nombre: string, ejercicios: string[]) {
  await irA(page, "Entrenar");
  await nuevaRutina(page, nombre);
  for (const e of ejercicios) await anadirARutina(page, e);
}

/** En la lista de rutinas: el botón + flotante y la hoja para crearla; queda en su pantalla. */
export async function nuevaRutina(page: Page, nombre: string) {
  await page.getByRole("button", { name: "Crear rutina" }).click();
  const hoja = page.getByRole("dialog", { name: "Nueva rutina" });
  await hoja.getByLabel("Nombre de la rutina").fill(nombre);
  await hoja.getByRole("button", { name: "Crear", exact: true }).click();
  await expect(page.getByRole("heading", { name: nombre, exact: true })).toBeVisible();
}

/** Abre una rutina predefinida. */
export async function abrirPredefinida(page: Page, nombre: string) {
  await irA(page, "Entrenar");
  // Con rutinas tuyas, las predefinidas están plegadas (Fase 9i)
  const plegable = page.getByRole("button", { name: /Predefinidas/ });
  await expect(plegable).toBeVisible();
  if ((await plegable.getAttribute("aria-expanded")) === "false") await plegable.click();
  await page
    .getByRole("list", { name: "Rutinas predefinidas" })
    .getByRole("link", { name: nombre, exact: true })
    .click();
}

/** Durante un entrenamiento: abre la lista de ejercicios (hoja de abajo) y devuelve la lista. */
export async function listaEntreno(page: Page) {
  await page.getByRole("button", { name: "Ejercicios", exact: true }).click();
  return page.getByRole("list", { name: "Ejercicios del entrenamiento" });
}

/** Tras «Hecha» sale el reloj grande (Fase 9i3): volver a los números de la serie sin parar el descanso. */
export async function volverALaSerie(page: Page) {
  const descanso = page.getByRole("region", { name: "Descanso" });
  await descanso.getByRole("button", { name: /^Preparar la serie/ }).click();
  await expect(descanso).toHaveCount(0);
}

/** Durante un entrenamiento: va al ejercicio y guarda una serie con «Hecha». */
export async function serieEntrenando(page: Page, ejercicio: string, peso: string, reps: string) {
  await (await listaEntreno(page)).getByRole("link", { name: ejercicio, exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const paso = page.getByRole("article", { name: ejercicio });
  const hechas = paso.getByRole("list", { name: "Series de hoy" }).getByRole("listitem").filter({ has: paso.page().locator("svg.check") });
  const antes = await hechas.count();
  await paso.getByLabel("Peso (kg)").fill(peso);
  await paso.getByLabel("Repeticiones").fill(reps);
  await paso.getByRole("button", { name: "Hecha · empezar descanso" }).click();
  await expect(hechas).toHaveCount(antes + 1);
}

/** Termina el entrenamiento (se guarda solo en el diario); queda en el resumen. */
export async function terminarYGuardar(page: Page) {
  await page.getByRole("navigation", { name: "Pasos" }).getByRole("link", { name: "Terminar" }).click();
  const resumen = page.getByRole("article", { name: "Resumen del entrenamiento" });
  await expect(resumen.getByRole("status")).toContainText("Guardado en el diario.");
}

/** Atajo: crea una rutina con esos ejercicios, entrena las series y lo guarda en el diario. */
export async function entrenar(page: Page, rutina: string, series: [string, string, string][]) {
  await crearRutina(page, rutina, [...new Set(series.map(([e]) => e))]);
  await page.getByRole("link", { name: "Empezar entrenamiento" }).click();
  for (const [ejercicio, peso, reps] of series) await serieEntrenando(page, ejercicio, peso, reps);
  await terminarYGuardar(page);
}
