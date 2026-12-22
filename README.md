# LOOTLIST! 🛒

Organizador de compras web: **MySQL + Spring Boot 3 (Java 17+) + Angular 20+**.

```
lootlist/
├── backend/            API REST (Spring Boot, Security + JWT, Flyway, tests)
├── frontend/           Proyecto Angular completo (package.json, angular.json, src/...)
├── desktop/            App de escritorio para Windows (Electron + backend local + instalador)
├── docker-compose.yml  MySQL para desarrollo (opcional)
└── .github/workflows/  Pruebas automáticas e instalador de Windows
```

## Puesta en marcha (desarrollo)

### 1. MySQL
Con Docker: `docker compose up -d` (usuario `root`, clave `root`, base `lootlist`).
O con tu MySQL local: los valores por defecto del perfil `dev` son `root` / `root`.

### 2. Backend (puerto 8080)
```bash
cd backend
mvn spring-boot:run
```
Flyway crea las tablas en el primer arranque. Si ya tenías una base de versiones anteriores
(creada por Hibernate), borrala una sola vez: `DROP DATABASE lootlist;`

### 3. Frontend (puerto 4200)
`frontend/` es un proyecto Angular completo (no hace falta `ng new`). Node.js 20.19+ o 22.12+:
```bash
cd frontend
npm ci
npm start
```
Abrí http://localhost:4200. La URL del backend está en `src/app/core/api-config.ts` (token `API_URL`).
El proyecto incluye un `.npmrc` con `legacy-peer-deps=true` (evita un error interno de algunas versiones de npm).

## Versión de escritorio (Windows)

La misma aplicación como programa local de una sola persona: sin login, sin MySQL, sin navegador, sin internet.
Funciona en Windows 10 y 11. Los datos quedan en `%APPDATA%\LOOTLIST` (la base en `db\`, las fotos en `fotos\`,
el registro en `logs\backend.log`); el menú **Archivo > Abrir carpeta de datos** la abre.

**Cómo funciona:** una ventana de Electron arranca el backend (Java, perfil `local`) en segundo plano en un puerto libre
de `127.0.0.1`, espera a que responda, muestra la aplicación y, al cerrarla, apaga el backend limpiamente. El perfil
`local` usa una base H2 en un archivo (`db/migration/h2`), sirve el frontend compilado desde el propio jar y
trata toda petición como el usuario `local`. Solo la ventana conoce un token aleatorio: ninguna otra página ni programa
de la PC puede usar la API.

**Probar sin instalar (desarrollo):**
```bash
cd frontend && npm ci && npm run build                 # 1. compilar el frontend
# copiar frontend/dist/lootlist/browser a backend/src/main/resources/static
cd backend && mvn -DskipTests package                   # 2. compilar el backend (genera target/lootlist-backend.jar)
cd desktop && npm ci && npm start                       # 3. abrir la ventana (usa el Java del sistema)
```
O solo el servidor, en el navegador: `java -jar backend/target/lootlist-backend.jar --spring.profiles.active=local` y abrir
http://localhost:8080.

**Generar el instalador (`LOOTLIST-Setup-<versión>.exe`):** en una PC con Windows, JDK 21+, Maven y Node.js:
```powershell
powershell -ExecutionPolicy Bypass -File desktop\scripts\construir.ps1
```
El instalador queda en `desktop\dist`; incluye su propio Java reducido (~60 MB), así que en las PCs donde se instala no hace
falta instalar nada. Se instala por usuario (sin permisos de administrador). Sin una PC con Windows a mano, se puede generar
en GitHub: pestaña **Actions > Instalador de Windows > Run workflow**, y bajar el `.exe` de los artefactos.

**Pasar los datos a otra PC:** cerrar LOOTLIST y copiar la carpeta `%APPDATA%\LOOTLIST` a la misma ubicación en la otra PC
(con la aplicación cerrada en las dos).

## Búsqueda y filtro por urgencia
Sobre la lista de la carpeta abierta (se aplica en el navegador, sin pedir nada al servidor):
- **Buscador:** por nombre, descripción o dominio de los links; ignora mayúsculas y tildes y exige que aparezcan todas las palabras. `Esc` o ✕ lo vacía.
- **Urgencia:** chips Puede esperar / Pronto / Urgente, combinables, con la cantidad de cada una dentro de la búsqueda actual.
- **Resumen:** "Mostrando X de Y items · Total $…" (el total es el de lo que se está viendo) y "Limpiar filtros".
- Los filtros se limpian al cambiar de carpeta y se mantienen al editar o borrar productos.

## Fotos

Las fotos **no se guardan en MySQL**: cada una es un archivo en `FOTOS_DIR` y la base solo guarda su clave (`producto.foto_clave`).
- **Subir:** crear y editar un producto viajan como `multipart/form-data` con la parte `datos` (JSON) y, opcional, la parte `foto`. Es una sola operación: no hay productos a medias.
- **Procesamiento en el servidor** (`ProcesadorImagen`): no confía en el nombre ni en el tipo declarado, decodifica el contenido de verdad, rechaza lo que no es imagen o tiene demasiados píxeles, achica a 800 px, aplana la transparencia sobre blanco y **descarta los metadatos** (EXIF, ubicación GPS). Siempre guarda un JPEG.
- **Nombres:** los genera el servidor (UUID de 128 bits + `.jpg`) y toda clave se valida antes de tocar el disco, así que son imposibles las rutas tipo `../`.
- **Ver:** `GET /api/fotos/{clave}` es público a propósito (un `<img>` no puede mandar el token): la clave impredecible hace de "link secreto". Cada clave tiene un contenido que nunca cambia, así que se cachea un año. Si querés privacidad estricta, el camino es pasar a links firmados con vencimiento.
- **Consistencia:** un archivo se borra **solo después** de que la base confirma (`LimpiezaDeFotos`), y uno recién subido se borra si la transacción se revierte. Reemplazar, quitar, eliminar un producto o una carpeta borran los archivos que corresponden.
- **Backups:** hay que respaldar `FOTOS_DIR` además de la base. En Docker, montarlo como volumen.
- **Pasar a S3 / R2 / MinIO:** escribir otra clase que implemente `AlmacenFotos` (`guardar`, `cargar`, `borrar`); nada más cambia.

### Si ya tenías datos de una versión anterior
Al arrancar, Flyway ejecuta `V2__fotos_a_archivos` (Java): agrega `foto_clave`, **pasa a archivos las fotos que estaban en MySQL** (aplicándoles el mismo procesamiento) y recién entonces `V3` elimina la columna vieja. Alcanza con iniciar el backend; ya no hace falta borrar la base. Si una foto estaba corrupta, se registra un aviso y se sigue con las demás.

## Perfiles y configuración

El perfil por defecto es `dev`. Para producción: `SPRING_PROFILES_ACTIVE=prod`. La versión de escritorio usa `local` (lo activa el lanzador; ver arriba).

| Variable | dev (por defecto) | prod |
|---|---|---|
| `DB_URL` | `jdbc:mysql://localhost:3306/lootlist?...` | **obligatoria** |
| `DB_USER` / `DB_PASSWORD` | `root` / `root` | **obligatorias** |
| `JWT_SECRET` (mín. 32 caracteres) | clave de desarrollo | **obligatoria** |
| `CORS_ORIGINS` (separados por coma) | `http://localhost:4200` | **obligatoria** |
| `FOTOS_DIR` (carpeta de las fotos) | `./data/fotos` | **obligatoria** (idealmente un volumen persistente) |
| `FOTOS_MAX_BYTES` | 5242880 (5 MB) | 5242880 |
| `JWT_EXPIRATION_MS` | 86400000 (24 h) | 86400000 |
| `PORT` | 8080 | 8080 |

En `prod` no hay valores por defecto para secretos: si falta una variable, la app no arranca.
Los valores propios (`app.*`) se validan al iniciar: un `JWT_SECRET` corto también impide el arranque.

```bash
cd backend && mvn package
SPRING_PROFILES_ACTIVE=prod DB_URL=jdbc:mysql://host:3306/lootlist DB_USER=... DB_PASSWORD=... \
JWT_SECRET=... CORS_ORIGINS=https://tu-dominio.com java -jar target/lootlist-backend-1.0.0.jar
```

## Migraciones (Flyway)

El esquema de MySQL vive en `backend/src/main/resources/db/migration/mysql` y el de la versión de escritorio (H2) en `db/migration/h2`
(Flyway elige la carpeta según la base, con `{vendor}`). **Todo cambio de esquema se escribe en las dos carpetas.** En MySQL Hibernate solo **valida** (`ddl-auto=validate`)
que las entidades coincidan con las tablas: si cambiás una entidad y no escribís su migración, la app no arranca.

Para cambiar el esquema: crear un archivo nuevo `V2__descripcion.sql` (luego `V3__...`).
**Nunca editar una migración ya aplicada**: Flyway detecta el cambio y falla.

## Tests

### Backend
```bash
cd backend
mvn test
```
- `JwtServiceTest`: token válido, vencido, adulterado y firmado con otra clave.
- `CarpetaServiceTest` y `ProductoServiceTest` (Mockito): reglas de negocio, normalización de datos y ownership.
- `ProcesadorImagenTest`: reducción, transparencia, metadatos descartados, archivos inválidos, demasiado pesados o con demasiados píxeles.
- `AlmacenFotosEnDiscoTest`: claves UUID, rechazo de rutas tipo `../`, borrado idempotente.
- `LocalUserFilterTest`, `LocalBootstrapTest`, `LocalControllerTest` y `LocalModeIntegrationTest` (versión de escritorio): el filtro con token, los datos iniciales y la
  aplicación completa levantada con el perfil `local` (Flyway + H2 + Hibernate, sin login, fotos y base en archivos).
- `ApiIntegrationTest` (MockMvc + H2): registro/login, 401/404/409/400 en formato JSON, aislamiento entre
  usuarios, CRUD con totales por carpeta y borrado en cascada.

Usan H2 en memoria (perfil `test`): no necesitan MySQL ni Docker.

### Frontend (Angular 21 + Vitest + jsdom)
```bash
cd frontend
npm test                    # modo watch
npx ng test --watch=false   # una sola corrida (útil para CI)
```
Los `*.spec.ts` están junto a cada archivo que prueban (201 tests):
- `core/`: sesión y vencimiento del JWT, guards, interceptor (token solo a nuestra API, 401 => login), errores, tema, utilidades.
- `features/lootlist/*.store.spec.ts`: estado de carpetas y productos, incluyendo descartar respuestas viejas.
- Búsqueda y filtro: `core/busqueda.spec.ts`, la parte de filtros del store y `filtros.spec.ts`.
- Componentes: formulario de producto (validaciones, normalización, Esc, subir/reemplazar/quitar foto con vista previa), fila, panel de carpetas y login.
- `core/foto.spec.ts`: el cuerpo multipart que espera el backend.
- `lootlist-page.spec.ts`: la pantalla completa contra un servidor simulado (`HttpTestingController`).
- `app.routes.spec.ts`: redirecciones según haya sesión o no.

`src/app/testing/helpers.ts` reúne las utilidades compartidas (JWT de prueba, helpers de DOM, datos de ejemplo).

### Lanzador de escritorio (Node)
```bash
cd desktop && npm test
```
19 pruebas del manejo del backend (puerto libre, espera, token, apagado limpio, procesos colgados) contra un backend de mentira
en Node. Además se probó con Electron real en un display virtual: ventana, token en cada petición, links de compra en el
navegador del sistema y apagado limpio.

### Automatización
`.github/workflows/ci.yml` ejecuta `mvn test`, `ng test` + build de producción y las pruebas del lanzador en cada cambio.

## Arquitectura del frontend
```
app/
├── app.routes.ts            /login (guestGuard) y / (authGuard), carga diferida (lazy)
├── core/                    servicios sin UI y utilidades
│   ├── auth.service.ts      sesión (token, usuario, vencimiento del JWT)
│   ├── auth.interceptor.ts  agrega el token solo a nuestra API; 401 => vuelve al login
│   ├── auth.guard.ts        authGuard / guestGuard
│   ├── api.service.ts       HTTP puro, sin estado
│   ├── error.service.ts     traduce errores del backend a mensajes
│   ├── busqueda.ts          búsqueda de texto (sin tildes ni mayúsculas)
│   ├── foto.ts              URL pública de una foto y cuerpo multipart
│   ├── imagen.ts            reduce la foto antes de subirla
│   └── theme.service.ts     tema claro/oscuro
└── features/
    ├── auth/login-page      login y registro (formularios reactivos)
    └── lootlist/
        ├── lootlist-page    orquesta; provee los stores (viven solo mientras la página existe)
        ├── carpetas.store   estado de carpetas y carpeta abierta (signals)
        ├── productos.store  productos de la carpeta abierta (+ búsqueda y filtro por urgencia)
        ├── barra, carpetas-panel, filtros, producto-fila, producto-form   componentes de presentación
```

## Arquitectura del backend
```
controller  -> recibe HTTP, valida el body (@Valid) y delega. Sin lógica de negocio.
service     -> reglas de negocio, ownership por usuario, transacciones.
mapper      -> convierte entre entidades y DTOs.
repository  -> acceso a datos (Spring Data, derived queries).
model       -> entidades JPA (solo persistencia).
dto         -> contratos de la API (requests con validación, responses).
config      -> propiedades tipadas y validadas (AppProperties).
exception   -> excepciones de negocio + GlobalExceptionHandler (@RestControllerAdvice).
security    -> JWT, filtro, SecurityConfig, entry point 401 en JSON.
storage     -> AlmacenFotos (interfaz) + implementación en disco, ProcesadorImagen, LimpiezaDeFotos.
migration   -> migraciones de Flyway escritas en Java (V2: fotos de MySQL a archivos).
```

### Formato de error (toda la API)
```json
{ "fecha": "2026-11-24T05:10:00Z", "status": 400, "error": "Bad Request",
  "mensaje": "Hay datos inválidos en la solicitud", "ruta": "/api/carpetas/1/productos",
  "detalles": { "nombre": "El nombre es obligatorio" } }
```
`detalles` solo aparece en errores de validación.

## Seguridad
- Registro y login con usuario y contraseña (BCrypt) + JWT firmado (HS256) en `Authorization: Bearer <token>`.
- Cada usuario ve solo sus carpetas y productos; los ajenos responden 404.
- Todo `/api/**` requiere token salvo `/api/auth/**`.

## API

| Método | Ruta | Qué hace |
|---|---|---|
| POST | /api/auth/registro | Crea usuario `{username, password}` y devuelve el token |
| POST | /api/auth/login | Devuelve `{token, username}` |
| GET | /api/carpetas | Carpetas con total e items |
| POST | /api/carpetas | Crea carpeta `{nombre, color}` |
| DELETE | /api/carpetas/{id} | Borra carpeta y sus productos |
| GET | /api/carpetas/{id}/productos | Productos de la carpeta |
| POST | /api/carpetas/{id}/productos | Crea producto (`multipart`: `datos` + `foto` opcional) |
| PUT | /api/productos/{id} | Edita producto (`multipart`; sin `foto` la conserva, `quitarFoto: true` la borra) |
| DELETE | /api/productos/{id} | Elimina producto y su foto |
| GET | /api/fotos/{clave} | Imagen JPEG (pública, cacheable) |
