# Webpage Review QA (extensión Chrome)

Herramienta interna para dejar **pins** y **marcas rectangulares** con **texto** sobre cualquier página. Los datos viven en `chrome.storage.local` y se cargan de nuevo al volver a la misma URL (sin `#`; sí se distingue el query string).

## Stack

WXT, React 19, TypeScript, Tailwind CSS 3.

## Desarrollo

```bash
npm install
npm run dev
```

Cargá la carpeta `.output/chrome-mv3` en `chrome://extensions` o en Brave en `brave://extensions`, con modo desarrollador.

## Navegadores

Funciona en cualquier Chromium reciente (**Chrome**, **Brave**, **Edge**, **Opera**, etc.). La UI principal vive en el **Side Panel** del navegador para evitar romper sitios complejos como Gmail.

No se inyecta en páginas del sistema (`chrome://`, `brave://`, `edge://`), en la tienda de extensiones ni en PDFs del visor interno.

## Build

```bash
npm run build
```

El paquete listo para instalar queda en `.output/chrome-mv3`.

## Uso

1. Hacé click en el icono de la extensión para abrir el **Side Panel**.
2. Elegí **Ver / mover**, **Crear pin** o **Marcar área** desde el panel.
3. En modo **Pin**, hacé click en la página. En modo **Marca**, arrastrá un rectángulo.
4. Activá **Seguir creando después de colocar** si querés poner varios pins o marcas sin volver a tocar el modo.
5. Elegí el color desde el bloque de modos; si hay una anotación seleccionada, también cambia su color.
6. Editá texto y eliminación desde el Side Panel. Al seleccionar un pin con texto, el comentario aparece también al lado del pin en la página.
7. En modo **Ver**, las áreas se pueden **mover** (arrastrando el relleno) y **redimensionar** (handles en bordes y esquinas).

La página solo recibe una capa mínima para pins/marcas/captura; no hay toolbar ni editor flotante dentro del sitio. En reposo, el host de la extensión queda en `0×0` para reducir interferencias con layouts sensibles.

En apps con scroll interno (por ejemplo LinkedIn o Gmail), las anotaciones nuevas intentan anclarse al contenedor scrollable donde se hizo click, en vez de al documento global.

Navegación **SPA**: al cambiar la URL sin recarga completa, la extensión reacciona al evento `wxt:locationchange` y carga las anotaciones de la nueva clave de URL.

## Estructura útil

- [entrypoints/content/](entrypoints/content/) — content script mínimo (pins, marcas y captura).
- [entrypoints/sidepanel/](entrypoints/sidepanel/) — UI principal de control y edición.
- [lib/annotationStorage.ts](lib/annotationStorage.ts) — persistencia.
- [lib/urlKey.ts](lib/urlKey.ts) — clave estable por página.
- [lib/coords.ts](lib/coords.ts) — posiciones en porcentaje del documento.
