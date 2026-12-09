# Galeria Manager Edno — Fase 2

Aplicación web estática para GitHub Pages, conectada a Dropbox mediante OAuth 2.0 Authorization Code + PKCE.

## Funcionalidades de esta fase
- Todo lo incluido en Fase 1.
- Navegación dentro de carpetas y ruta de navegación (breadcrumb).
- Crear carpetas.
- Renombrar carpetas.
- Mover carpetas a una ruta de destino existente.
- Enviar carpetas a la papelera de Dropbox.
- Actualizar el contenido de la carpeta actual.
- Tabla DataTables con acciones por carpeta y confirmaciones SweetAlert2.

## Configuración
1. Abre `js/config.js` y coloca tu App Key de Dropbox en `DROPBOX_APP_KEY`.
2. Para probar localmente, usa `REDIRECT_URI: "http://127.0.0.1:8000/"` y registra exactamente esa URL en Dropbox App Console.
3. Para GitHub Pages, cambia `REDIRECT_URI` a `https://edno2395.github.io/DropGallery/` y registra esa misma URL en Dropbox App Console.
4. Mantén habilitado "Permitir clientes públicos".
5. Permisos OAuth requeridos: `account_info.read`, `files.metadata.read`, `files.metadata.write`, `files.content.read`, `files.content.write`.
6. No agregues `files.permanent_delete` en esta versión. La eliminación de carpetas utiliza `files/delete_v2` y envía los elementos a la papelera de Dropbox.
7. No incluyas App Secret ni tokens en el código.

## Publicación en GitHub Pages
Sube el contenido de esta carpeta al repositorio `DropGallery`, dejando `index.html`, `css/`, `js/` y `assets/` en la raíz. En GitHub selecciona Settings > Pages > Deploy from a branch > `main` > `/ (root)`.

## Prueba local
Desde la carpeta del proyecto ejecuta:

```bat
py -m http.server 8000 --bind 127.0.0.1
```

Abre `http://127.0.0.1:8000/`. No mezcles `localhost` con `127.0.0.1`: el Redirect URI debe coincidir exactamente con el host usado.

## Notas de funcionamiento
- El movimiento requiere que la carpeta de destino ya exista. Escribe `/` para mover a la raíz o una ruta como `/Fotos/2026`.
- La eliminación envía la carpeta y su contenido a la papelera de Dropbox; no es una eliminación permanente.
- Esta fase administra carpetas. La carga y eliminación individual/múltiple de fotografías y el visor avanzado se desarrollarán en las siguientes fases.
- Las imágenes mostradas en la sección Imágenes siguen correspondiendo a la carpeta raíz en esta fase.

## Fase 7
- Explorador con desplazamiento vertical interno, encabezado fijo y sin paginación.
- Filas y miniaturas más compactas; en pantallas pequeñas se conserva desplazamiento horizontal para las columnas.
- Dashboard reorganizado para aprovechar mejor la altura y el espacio disponible.
- Conserva las funciones de selección múltiple y operaciones masivas de la Fase 6.

Para instalar, sigue `INSTALACION_FASE7.txt`. Conserva tu propio `js/config.js`; no se incluye en el paquete.
