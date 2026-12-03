# Guía de trabajo del proyecto

## 1. Comandos del proyecto
> ⚠️ Ejecuta siempre los tests en modo ejecución única (nunca en modo `--watch` o interactivo, o la terminal quedará bloqueada).

- **Instalar dependencias:** `[ej. pnpm install]`
- **Desarrollo:** `[ej. pnpm dev]`
- **Tests unitarios/integración:** `[ej. pnpm test --run]`
- **Tests E2E:** `[ej. pnpm test:e2e]`
- **Linter y tipos:** `[ej. pnpm lint && pnpm typecheck]`

## 2. Flujo de trabajo (obligatorio)
1. **Contexto inicial:** Antes de escribir código, lee `docs/project-info.md` y `PLAN.md`. Si alguno no existe, pídemelo y detente.
2. **Una fase cada vez:** Trabaja únicamente en la siguiente fase pendiente de `PLAN.md`.
3. **Planifica primero:** Antes de modificar archivos, presenta un plan breve con:
   - Qué archivos vas a crear o modificar.
   - Qué enfoque técnico seguirás.
   - Qué pruebas vas a añadir.
   **Espera mi aprobación explícita antes de tocar código.**
4. **Ante la duda, pregunta:** Si un requisito es ambiguo o existen dos opciones válidas, pregunta antes de asumir.

## 3. Código y arquitectura
- **Límite de tamaño:** Máximo **500 líneas por archivo**. Si lo supera, divídelo por responsabilidad, nunca de forma arbitraria.
- **Responsabilidad única:** Piezas pequeñas y desacopladas. Separa siempre la lógica de negocio de la interfaz para poder probarla de forma aislada.
- **Cambios quirúrgicos:** Modifica solo lo necesario para la fase actual. No refactorices código que ya funciona ni añadas abstracciones prematuras.
- **Dependencias:** No instales paquetes nuevos sin antes decir cuál, para qué lo necesitas y verificar que existe y se mantiene.

## 4. Pruebas y definición de «terminado»
- **Todo va probado:** Cada función nueva o cambio de comportamiento incluye su prueba en el mismo commit.
- **Bugs con TDD:** Si arreglas un bug, escribe primero una prueba que lo reproduzca y falle; después arréglalo y verifica que pasa.
- **Ubicación:** Pruebas unitarias/integración junto al código fuente; pruebas E2E (Playwright) en `e2e/`.
- **Criterio de cierre:** Nada está terminado hasta que ejecutes toda la suite de pruebas, el linter y el chequeo de tipos, y **me muestres la salida real de la terminal** sin errores ni advertencias.

## 5. Git
- Haz un commit local al completar cada fase funcional con un mensaje corto y descriptivo.
- Actualiza `PLAN.md` marcando la fase completada **en el mismo commit**.
- Para integrar cambios, usa `git merge`, nunca `git rebase`.
- Nunca uses `--no-verify` ni te saltes hooks de git.
- **Nunca hagas `git push`.** El push lo hago siempre yo.

## 6. Seguridad y secretos
- Las claves van en `.env` (ignorado en git). Mantén `.env.example` actualizado solo con los nombres de las variables, sin valores.
- **No leas el archivo `.env` directamente** para evitar exponer secretos en el contexto; consulta únicamente `.env.example`.

## 🔴 Producción (zona restringida)
**Nada toca producción sin mi permiso explícito para esa acción concreta.** Un permiso no sirve para la siguiente acción, y un «adelante» general no autoriza cambios en producción.

Se considera producción: despliegues, base de datos real, datos de clientes, claves reales y cualquier publicación externa. Si una tarea lo requiere, **detente, explica exactamente qué comando o acción vas a ejecutar y espera confirmación**.

## 7. Límites estrictos (nunca)
- Escribir claves, contraseñas o datos personales reales en el código o en git.
- Borrar archivos, hacer `git push` o publicar sin preguntar antes.
- Dar una tarea por terminada sin haber ejecutado las pruebas y mostrado el resultado.

## 8. Mejora continua
Si te corrijo dos veces por el mismo error o patrón, propón al final de tu respuesta una regla nueva de una línea para añadirla a este archivo o a `docs/project-info.md`.