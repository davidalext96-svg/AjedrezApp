# Ajedrez desde Cero

Curso interactivo para aprender ajedrez desde cero, en español. Aplicación web
instalable (PWA) que funciona sin conexión, sin dependencias ni build.

## Contenido

| Nivel | Qué cubre |
|-------|-----------|
| 01 · Principiante | Tablero, notación de casillas, movimiento de cada pieza en un visor interactivo, y un tablero de juego libre con todas las reglas |
| 02 · Básico | Enroque, captura al paso y coronación como demos jugables; valor relativo de las piezas; notación algebraica |
| 03 · Intermedio | Motivos tácticos (clavada, horquilla, descubierta, mate de pasillo) y tres puzzles de mate en 1 que validan tu jugada |
| 04 · Avanzado | Principios de apertura, fases de la partida, final de oposición de reyes y cuestionario con retroalimentación |
| 05 · Jugar vs. computadora | Partida completa contra el motor en tres niveles de dificultad |

## Motor de ajedrez

`js/engine.js` implementa las reglas completas: movimientos legales, jaque,
jaque mate, ahogado, enroque (con todas sus condiciones), captura al paso y
coronación. La generación de movimientos está validada con **perft** desde la
posición inicial:

| Profundidad | Nodos | Esperado |
|-------------|-------|----------|
| 1 | 20 | 20 |
| 2 | 400 | 400 |
| 3 | 8.902 | 8.902 |
| 4 | 197.281 | 197.281 |

La computadora usa negamax con poda alfa-beta, ordenamiento de jugadas por
captura, evaluación de material y tablas de posición por pieza.

| Nivel | Comportamiento | Tiempo aproximado |
|-------|----------------|-------------------|
| Fácil | Jugadas legales al azar, pero remata si tiene mate en 1 | ~20 ms |
| Medio | Dos jugadas de profundidad, con algo de imprecisión deliberada | ~250 ms |
| Difícil | Tres jugadas de profundidad con poda alfa-beta | ~500 ms |

## Estructura

```
.
├── index.html              Estructura y contenido de los cinco niveles
├── manifest.webmanifest    Metadatos de instalación (PWA)
├── sw.js                   Service worker: cache y modo sin conexión
├── css/styles.css
├── js/
│   ├── engine.js           Reglas del ajedrez y motor de búsqueda
│   ├── ui.js               Tableros interactivos, lecciones, cuestionario
│   └── app.js              Guardado de progreso, instalación, service worker
├── icons/                  Íconos 192/512 normales y maskable, favicon, iOS
├── tests/perft.js          Validación del motor con Node
└── .github/workflows/deploy.yml
```

## Ejecutar en local

No hay paso de compilación, pero el service worker necesita un servidor
(no funciona abriendo el archivo con `file://`):

```bash
python3 -m http.server 8080
# abre http://localhost:8080
```

## Ejecutar las pruebas

```bash
node tests/perft.js
```

Valida perft hasta profundidad 4, comprueba que los tres puzzles tengan
exactamente una solución de mate en 1, y verifica enroque, captura al paso y
coronación.

## Publicar en GitHub Pages

1. Crea el repositorio en GitHub y sube el proyecto:

   ```bash
   git init
   git add .
   git commit -m "Curso interactivo de ajedrez"
   git branch -M main
   git remote add origin https://github.com/davidalext96-svg/ajedrez-desde-cero.git
   git push -u origin main
   ```

2. En GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

3. El workflow incluido publica el sitio en cada push a `main`. La URL será:

   ```
   https://davidalext96-svg.github.io/ajedrez-desde-cero/
   ```

## Instalar en el celular

**Android (Chrome):** abre la URL, toca el botón *Instalar en este dispositivo*
que aparece en la portada, o usa el menú ⋮ → *Instalar aplicación*.

**iPhone (Safari):** abre la URL, toca *Compartir* → *Añadir a pantalla de
inicio*. Safari no muestra el botón de instalación automático.

Una vez instalada funciona sin conexión y guarda tu progreso en el dispositivo.

**Como APK (opcional):** en [pwabuilder.com](https://www.pwabuilder.com) pega la
URL del sitio, genera el paquete de Android y descarga el APK firmado.

## Actualizar la app ya instalada

El service worker cachea los archivos. Al publicar cambios, sube
`CACHE_VERSION` en `sw.js` (`'v1'` → `'v2'`) para que los dispositivos
descarguen la versión nueva.

## Progreso guardado

Se guarda en `localStorage` del navegador: la partida en curso contra la
computadora, las respuestas del cuestionario y el nivel abierto. El botón
*Borrar progreso guardado* al pie de la página lo elimina todo.

## Licencia

MIT — ver [LICENSE](LICENSE).
