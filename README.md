![Webpage Review QA](./assets/images/thumbnail_QA.png)

# Webpage Review QA

**v0.0.0** · Extensión de navegador (Chrome / Firefox) para **anotaciones visuales locales** sobre cualquier página web — pins y áreas de revisión para flujos de QA.

| | |
|---|---|
| **Stack** | [WXT](https://wxt.dev) + React 19 + TypeScript + Tailwind CSS |
| **Navegadores** | Chrome (Chromium) y Firefox |
| **Panel** | Side panel al hacer clic en el icono de la extensión |
| **Almacenamiento** | `chrome.storage.local` (por URL, en el dispositivo) |

---

## Qué problema resuelve

En revisiones de sitios web (QA, diseño, desarrollo) hace falta marcar pantallas con comentarios puntuales o zonas concretas sin depender de capturas externas ni herramientas pesadas.

**Webpage Review QA** dibuja anotaciones directamente sobre la página: colocás pins o rectángulos, escribís notas, las organizás en el panel lateral y todo queda guardado por URL en tu navegador.

---

## Características

### Anotaciones en la página

- **Pins** — marcadores en un punto de la página
- **Áreas** — rectángulos dibujados arrastrando; redimensionables con handles en modo “Ver / mover”
- **Colores** — paleta de seis tonos (ámbar, rosa, cielo, violeta, esmeralda, pizarra)
- **Notas** — texto por anotación, visible en la página al seleccionar un pin
- **Completado** — checkbox por ítem en la lista del panel
- **Ocultar / ver** — toggle para mostrar u ocultar todas las anotaciones sin borrarlas

### Modos de trabajo

| Modo | Uso |
|------|-----|
| **Ver / mover** | Seleccionar, arrastrar pins y áreas, redimensionar regiones |
| **Crear pin** | Un clic en la página coloca un pin |
| **Marcar área** | Arrastrar para definir un rectángulo |

- **Seguir creando** — tras colocar una anotación, el modo de creación permanece activo
- Las coordenadas se guardan en **porcentaje del documento** (o del contenedor con scroll si el clic cae dentro de uno)

### Panel lateral (side panel)

- Lista de anotaciones de la URL actual
- Edición de notas, cambio de color, borrado y selección desde la lista
- Sincronización en tiempo real con el content script de la pestaña activa
- Contador de anotaciones y vista de la clave de URL

### Persistencia

- Datos locales por `urlKey` (origen + pathname)
- Autoguardado con debounce (~300 ms) al editar, mover o eliminar

---

## Requisitos

- **Node.js** 18+ (recomendado LTS)
- Navegador compatible con extensiones Manifest V3 (Chrome, Edge, Brave, Firefox con WXT)

La extensión **no** funciona en páginas restringidas: `chrome://`, `brave://`, tienda de extensiones, algunos visores internos del navegador, etc.

---

## Instalación y desarrollo

### Dependencias

```bash
npm install
```

### Modo desarrollo

```bash
npm run dev
```

Carga la carpeta `.output/chrome-mv3` (o la que indique WXT) en **chrome://extensions** → **Cargar descomprimida**.

Para Firefox:

```bash
npm run dev:firefox
```

### Build de producción

```bash
npm run build
```

Empaqueta para distribución:

```bash
npm run zip
```

### Otros scripts

| Script | Descripción |
|--------|-------------|
| `npm run compile` | Verificación de tipos (`tsc --noEmit`) |
| `npm run build:firefox` | Build para Firefox |
| `npm run zip:firefox` | ZIP para Firefox |

---

## Uso rápido

1. Instalá o cargá la extensión en el navegador.
2. Abrí un sitio con `https://` (o `http://` en entornos permitidos).
3. Hacé clic en el icono de **Webpage Review QA** para abrir el **side panel**.
4. Elegí **Crear pin** o **Marcar área** y interactuá en la página.
5. Volvé a **Ver / mover** para ajustar posición y tamaño.
6. Escribí notas y marcá ítems como completados desde el panel.

---

## Estructura del proyecto

```text
Webpage_Review/
├── entrypoints/
│   ├── background.ts          # Abre el side panel al clic en la acción
│   ├── content/
│   │   ├── index.tsx          # Montaje del overlay en la página
│   │   ├── App.tsx            # Pins, áreas, drag, mensajería con el panel
│   │   └── style.css
│   └── sidepanel/
│       ├── index.html
│       ├── main.tsx           # UI del panel lateral
│       └── style.css
├── lib/
│   ├── annotationStorage.ts   # Persistencia en storage.local
│   ├── colors.ts              # Paleta de anotaciones
│   ├── coords.ts              # Conversión documento / viewport / scroll
│   ├── types.ts               # Tipos y mensajes panel ↔ content
│   └── urlKey.ts              # Clave por URL
├── assets/
│   └── images/
│       └── thumbnail_QA.png
├── wxt.config.ts
├── package.json
└── README.md
```

---

## Arquitectura (resumen)

```mermaid
flowchart LR
  subgraph browser [Navegador]
    SP[Side panel React]
    CS[Content script overlay]
    BG[Background]
    ST[(storage.local)]
  end
  BG --> SP
  SP <-->|QA_* messages| CS
  CS --> ST
```

- El **content script** renderiza las anotaciones sobre la página y responde a comandos del panel.
- El **side panel** envía comandos (`QA_SET_MODE`, `QA_UPDATE_TEXT`, etc.) y recibe actualizaciones (`QA_STATE_CHANGED`).
- El **background** configura el side panel para abrirse al clic en el icono de la extensión.

---

## Roadmap (ideas)

- Exportar / importar anotaciones (JSON)
- Captura de pantalla con anotaciones incrustadas
- Filtros por color o estado completado
- Soporte para anotaciones entre rutas del mismo dominio

---

## Licencia

Uso libre para estudio y proyectos personales. Ajustá la licencia (MIT, GPL, etc.) antes de publicar si lo necesitás para producción comercial.

---

## Autor

**Kalil Fiat**
