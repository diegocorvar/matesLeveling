# matesLeveling

## Propósito

Estudio entre semana, tipo Anki pero dinámico, para un taller de matemáticas. Alumnos de
12 a 14 años, **mobile-first**. El profesor crea plantillas en `admin.html`; el alumno ve
su inicio en `index.html` y repasa.

## Stack

- HTML, CSS y JS puro (módulos ES), **sin build ni dependencias instaladas**. Se sirve con
  Live Server (puerto 5501, ver `.vscode/settings.json`, no versionado).
- KaTeX y math.js por CDN (jsDelivr, con `integrity`).
- **Prohibido `eval()` y `new Function()`**: las expresiones pasan por el parser propio de
  `math-engine.js`.
- Objetivo futuro: **Vercel + Supabase** (todavía no conectado). Todo acceso a datos pasa
  por `storage.js`; la interfaz no toca `localStorage` directamente.

## Mapa del proyecto

| Archivo | Responsabilidad |
|---|---|
| `index.html` | Inicio del alumno (datos todavía de maqueta) |
| `admin.html` | Creador de tarjetas: pestañas Mazos, Agregar, Explorar |
| `assets/css/styles.css` | Tokens de color, tipografía y estilos del inicio |
| `assets/css/admin.css` | Estilos del creador (plano, tipo Anki) |
| `assets/js/storage.js` | Persistencia en `localStorage`, esquema de plantilla, ejemplos |
| `assets/js/math-engine.js` | Parser, fracciones exactas, render a TeX, generación de instancias |
| `assets/js/decks.js` | Mazos y sub-mazos `Padre::Hijo` (funciones puras) |
| `assets/js/editor.js` | Editor de una tarjeta (se monta en Agregar y en Explorar) |
| `assets/js/admin.js` | Navegación y vistas del creador |
| `assets/fonts/SuperMario256.ttf` | Fuente de los números grandes |
| `assets/icons/` | `star.webp`, `user-profile-photo.webp` |

## Sistema de diseño

- Modo oscuro plano: fondo `#191919`, superficie `#242424`, acento `#7c8bff`.
- Ámbar `#ffc629` para estrellas (y foco); esmeralda `#3ee6a8` para `Perfects`.
- `SuperMario256` solo en los contadores y títulos donde ya se usa.
- Sin cajas anidadas.
- `admin.html`: utilitario, estilo Anki. Pantallas del alumno: limpias y mobile-first.

## Datos (`localStorage`)

Clave `matesLeveling.admin`: `{ version, decks: [], templates: [] }`. Cada plantilla:
`id, type ('dynamic'|'static'), deck, front, backMode ('auto'|'manual'), back,
showDecimalHint, variables, constraints, requireIntegerResult, tags, createdAt,
srs { status, intervalDays, easeFactor, repetitions, lapses, dueAt, lastInstanceSignature }`.

## Convenciones

- **Commits atómicos**, un cambio lógico por commit, mensajes en español (Conventional
  Commits). **Sin coautoría de IA**: nada de `Co-Authored-By`, `Generated with …`, enlaces
  ni menciones a IA en ningún mensaje.
- Al tocar interfaz usar las skills `frontend-design`, `impeccable` (modo herramienta) y
  `design:accessibility-review`.
- Verificar en **360 px, 390 px y 1280 px** y auditar con axe: **0 infracciones WCAG 2.2 AA**
  en todas las pantallas, sin errores propios en consola.
- **No añadir enlaces visibles a `admin.html` desde `index.html`.**

## Pendientes y notas

- Algunos mensajes de `math-engine.js` dicen «Bloque» aunque la interfaz dice «Variables».
- No hay `favicon.ico`.
