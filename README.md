# 🏋️ Gym Log

**Registra tus series en el gimnasio, sigue tu progreso y entrena con un plan.** Una aplicación web pensada para usarse con una mano, en el móvil, entre serie y serie.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.13-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
[![Licencia](https://img.shields.io/badge/Licencia-Todos_los_derechos_reservados-red)](LICENSE)

> [!CAUTION]
> **El código se puede ver, pero no reutilizar.** No es software de código abierto: no está permitido copiarlo, ejecutarlo, modificarlo ni distribuirlo sin autorización por escrito. Consulta la [licencia](#-licencia).

> [!IMPORTANT]
> Gym Log está pensada, de momento, para **ejecutarse en tu ordenador y usarse en tu red local**. Todavía no está preparada para exponerse a Internet: el endurecimiento de seguridad y el despliegue están pendientes (ver [Estado del proyecto](#-estado-del-proyecto)).

## 📸 Así se ve

<table>
  <tr>
    <th>Inicio</th>
    <th>Entrenar</th>
    <th>Descanso</th>
  </tr>
  <tr>
    <td><img src="docs/capturas/inicio.png" width="250" alt="Pantalla de inicio con el entreno de hoy y la semana"></td>
    <td><img src="docs/capturas/entrenar.png" width="250" alt="Modo foco con el peso y las repeticiones en grande"></td>
    <td><img src="docs/capturas/descanso.png" width="250" alt="Reloj de descanso y la siguiente serie"></td>
  </tr>
</table>

<table>
  <tr>
    <th>Diario</th>
    <th>Progreso de un ejercicio</th>
  </tr>
  <tr>
    <td><img src="docs/capturas/diario.png" width="250" alt="Calendario semanal y entrenos por semana"></td>
    <td><img src="docs/capturas/historial.png" width="250" alt="Gráfica de peso máximo y 1RM estimado de press de banca"></td>
  </tr>
</table>

<sub>Capturas con datos inventados. Ejercicios e imágenes de <a href="https://wger.de">wger</a>.</sub>

## ✨ Qué puedes hacer

### Entrenar
- **Modo foco:** un ejercicio por pantalla, kilos y repeticiones en grande y botones − / + para no abrir el teclado.
- **Repite la última vez** serie a serie, con una pista de cuándo subir peso.
- **Descanso automático** al guardar cada serie, con reloj grande, sonido, vibración (si el navegador la permite) y lo que viene después.
- **Superseries**, **notas** por serie y por entreno, y **calculadora de discos**.
- **Resumen final** con duración, volumen y récords nuevos.

### Organizarte
- **Rutinas** propias o predefinidas (Pecho, Espalda, Pierna, Hombro, Brazos y Cuerpo completo), con series y repeticiones objetivo.
- **Plan semanal**: la pantalla de inicio te dice qué toca hoy.
- **Diario con calendario**, racha y cumplimiento semanal.
- **Catálogo de ejercicios** importado de [wger](https://wger.de), con imágenes, más tus ejercicios y fotos propios.

### Ver tu progreso
- Entrenos por semana, volumen semanal y récords recientes.
- Historial de cada ejercicio con gráfica de peso máximo y 1RM estimado.

### Entrenador con IA (opcional)
Con una clave de [Google Gemini](https://aistudio.google.com/apikey):
- Crea una rutina a partir de una descripción («3 días, 45 minutos, sin máquinas, más pierna»).
- Sugiere cómo progresar según tu perfil y tus últimas series.
- Propone alternativas si la máquina está ocupada.
- Comenta cada entreno al terminarlo.

Nada se aplica a tus rutinas sin que lo confirmes, los ejercicios propuestos se validan contra el catálogo y hay un cupo diario por persona. Sin clave, el resto de la aplicación funciona igual.

## 🚀 Puesta en marcha

Estas instrucciones documentan el proyecto para su autor y para quien tenga autorización (ver [licencia](#-licencia)).

### Requisitos
- [Docker](https://docs.docker.com/get-docker/) con Docker Compose.
- Git.

No necesitas instalar Python, Node ni PostgreSQL para usar la aplicación.

### 1. Clona el repositorio

```bash
git clone https://github.com/AlejCervera/Gym-App-Repo.git
cd Gym-App-Repo
```

### 2. Configura las variables de entorno

```bash
cp .env.example .env      # En Windows: copy .env.example .env
```

Abre `.env` y rellénalo. Un ejemplo para desarrollo (cambia los valores entre `<...>`):

```ini
POSTGRES_USER=gymlog
POSTGRES_PASSWORD=<una-contraseña>
POSTGRES_DB=gymlog
DATABASE_URL=postgresql://gymlog:<la-misma-contraseña>@db:5432/gymlog
SESSION_SECRET=<texto-largo-y-aleatorio>
INVITE_CODE=<el-código-para-crear-cuentas>
COOKIE_SECURE=false
GEMINI_API_KEY=
GEMINI_MODEL=
IA_CUPO_DIARIO=5
```

| Variable | Para qué sirve |
|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Credenciales con las que se crea la base de datos. |
| `DATABASE_URL` | Conexión de la API a la base de datos. Debe coincidir con las tres anteriores. |
| `SESSION_SECRET` | Firma las sesiones. Usa un valor largo y aleatorio. |
| `INVITE_CODE` | Código necesario para registrarse. **Vacío = registro cerrado.** |
| `COOKIE_SECURE` | `true` solo si sirves la app por HTTPS. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Funciones de IA (p. ej. `gemini-3.1-flash-lite`). Vacías = desactivadas. |
| `IA_CUPO_DIARIO` | Consultas a la IA por persona y día. Por defecto, 5. |

### 3. Arranca la aplicación

```bash
docker compose up -d --build
```

Las tablas y las rutinas predefinidas se crean solas al arrancar.

### 4. Importa el catálogo de ejercicios (solo la primera vez)

```bash
docker compose exec api python -m app.importar_wger
docker compose exec api python -m app.importar_imagenes_wger
```

El primer comando trae los ejercicios y el segundo descarga sus imágenes. Necesitan conexión a Internet; después la app ya no depende de wger.

### 5. Entra

Abre **http://localhost:5173**, crea tu cuenta con el código de invitación y a entrenar. 💪

## 📱 Úsala en el móvil

Arranca la versión optimizada, mucho más rápida que la de desarrollo:

```bash
docker compose --profile movil up -d --build
```

Con el móvil en la **misma wifi**, abre `http://<IP-de-tu-ordenador>:4173`. Desde el navegador puedes usar «Añadir a pantalla de inicio».

> Sin HTTPS, algunas funciones del navegador (como mantener la pantalla encendida mientras entrenas) pueden no estar disponibles. Con el móvil bloqueado, el aviso de fin de descanso puede no sonar hasta que vuelvas a la app.

## 🧱 Cómo está hecha

```mermaid
flowchart LR
    M["📱 Navegador"] --> W["Web<br/>React + Vite"]
    W -- "/api" --> A["API REST<br/>FastAPI"]
    A --> D[("PostgreSQL")]
    A -. "opcional" .-> G["Google Gemini"]
```

| Capa | Tecnología |
|---|---|
| Frontend | React 19, TypeScript y Vite. Diseño propio en modo oscuro, gráficas en SVG sin librerías. |
| Backend | Python 3.13 y FastAPI. |
| Datos | PostgreSQL 16 con migraciones SQL versionadas. |
| Infraestructura | Docker Compose. |
| Pruebas | pytest, Vitest y Playwright. |

```text
├── api/            API en FastAPI
│   ├── app/          código, organizado por dominio (series, rutinas, plan…)
│   ├── migrations/   migraciones SQL
│   └── tests/        pruebas de la API
├── web/            aplicación React (las pruebas viven junto al código)
├── e2e/            pruebas de extremo a extremo con Playwright
├── prompts/        instrucciones de la IA y sus casos de prueba
├── docs/           descripción del proyecto
└── docker-compose.yml
```

Con la aplicación arrancada, la documentación interactiva de la API está en **http://localhost:8000/docs**.

## 🛠️ Desarrollo

El código se copia dentro de las imágenes: tras cambiarlo, vuelve a ejecutar `docker compose up -d --build`.

Si el puerto 8000 o el 5173 están ocupados, define `API_PORT` o `WEB_PORT` (evita el 8001 y el 5174, que usan las pruebas de extremo a extremo).

### Preparar las pruebas

Necesitas Python 3.13 y Node 24.

```bash
python -m venv api/.venv
api\.venv\Scripts\pip install -r api/requirements-dev.txt     # Windows
# api/.venv/bin/pip install -r api/requirements-dev.txt       # macOS / Linux

npm install
npm --prefix web install
npx playwright install chromium webkit

docker compose --profile test up -d db-test
```

Las pruebas de la API usan esa base de datos aparte. Indícales cómo conectarse con las credenciales de tu `.env`:

```bash
# PowerShell
$env:TEST_DATABASE_URL = "postgresql://gymlog:<tu-contraseña>@localhost:5433/gymlog_test"

# macOS / Linux
export TEST_DATABASE_URL="postgresql://gymlog:<tu-contraseña>@localhost:5433/gymlog_test"
```

### Ejecutarlas

| Comando | Qué hace |
|---|---|
| `npm test` | Pruebas de la API y de la web. |
| `npm run lint` | Ruff y ESLint. |
| `npm run test:e2e` | Playwright en iPhone (WebKit), escritorio, móvil Android y versión optimizada. |

Los scripts `npm test` y `npm run lint` usan rutas de Windows. En macOS o Linux:

```bash
api/.venv/bin/python -m pytest api && npm --prefix web test
api/.venv/bin/ruff check api && npm --prefix web run lint
```

Las pruebas de extremo a extremo levantan su propio entorno en Docker, no tocan tus datos y **nunca llaman a Gemini**.

Para probar los *prompts* contra la IA real (gasta cuota de tu clave):

```bash
docker compose exec api python -m app.recomendaciones.probar_casos
docker compose exec api python -m app.entrenador.probar
```

## 🔒 Privacidad

- Cada cuenta ve únicamente sus datos.
- Las contraseñas se guardan con *hash* (scrypt) y la sesión va en una cookie `httpOnly`.
- Los datos se quedan en tu base de datos.
- **Si activas la IA**, se envían a Google Gemini los datos necesarios para cada consulta (como altura, peso corporal, rutina, series recientes o la descripción que escribas), sin tu nombre de usuario.

## 🗺️ Estado del proyecto

Proyecto en desarrollo. El detalle de cada fase está en [PLAN.md](PLAN.md).

- [x] Cuentas, catálogo, rutinas, historial y diario
- [x] Entrenamiento guiado, plan semanal y gráficas
- [x] Entrenador con IA
- [ ] Peso corporal y exportación de datos
- [ ] Récords, hitos y entrenar con amigos
- [ ] Preparación para producción y endurecimiento de la seguridad
- [ ] Publicación en Internet
- [ ] Notificaciones de fin de descanso con el móvil bloqueado

La interfaz está en español y los pesos, en kilos.

## 🤖 Desarrollo asistido por IA

Gym Log es un proyecto de *vibe coding*: se construye con un agente de programación, fase a fase, con un plan aprobado antes de tocar código y pruebas en cada cambio. Las normas que sigue el agente están en [AGENTS.md](AGENTS.md).

## 🙏 Créditos

- Ejercicios e imágenes: [wger](https://wger.de), con licencia por elemento (en su mayoría CC BY-SA). La aplicación guarda y muestra la atribución.
- Tipografía [Archivo](https://fonts.google.com/specimen/Archivo), bajo [SIL Open Font License](web/public/fuentes/OFL.txt).

## 📄 Licencia

**© 2026 AlejCervera. Todos los derechos reservados.**

Este repositorio es público solo para consulta. Puedes leer el código, pero no copiarlo, ejecutarlo, modificarlo, distribuirlo ni usarlo en otros proyectos sin permiso previo y por escrito. El material de terceros conserva su propia licencia. El texto completo está en [LICENSE](LICENSE).
