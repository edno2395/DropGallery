
# 📸 Galeria Manager Edno

### Tu biblioteca multimedia, organizada y bajo tu control.

**Galeria Manager Edno** es una aplicación web diseñada para administrar, organizar y visualizar fotografías, videos y carpetas almacenadas en Dropbox desde una interfaz moderna, intuitiva y adaptable.

Centraliza tus archivos multimedia en un solo lugar, facilita su organización y permite gestionar tu contenido de manera sencilla, sin necesidad de instalar programas adicionales.

---

## ✨ Características principales

### 📁 Explorador de archivos
- Navegación por carpetas y subcarpetas de Dropbox.
- Creación y renombrado de carpetas.
- Movimiento y eliminación de carpetas.
- Navegación mediante rutas de ubicación.
- Selección individual y múltiple de archivos.
- Operaciones masivas para copiar, mover y eliminar.
- Tabla optimizada con desplazamiento vertical y horizontal.

### 🖼️ Biblioteca de imágenes
- Visualización de fotografías almacenadas en Dropbox.
- Miniaturas para identificar rápidamente cada imagen.
- Visor de fotografías individual y en grupo.
- Navegación entre imágenes mediante flechas y deslizamiento.
- Zoom para ampliar y examinar fotografías.
- Recorte y edición de imágenes.
- Selección de varias fotografías.
- Copia, movimiento, descarga y eliminación de archivos.

### 🎬 Biblioteca de videos
- Identificación y organización de videos.
- Vista previa mediante miniaturas.
- Reproducción de contenido multimedia.
- Visor de videos.
- Navegación entre archivos.
- Selección múltiple de videos.
- Descarga individual y múltiple.
- Copia, movimiento y eliminación de archivos.

### ☁️ Integración con Dropbox
- Autenticación mediante OAuth 2.0 + PKCE.
- Conexión con tu cuenta personal de Dropbox.
- Consulta de carpetas y archivos.
- Acceso al contenido almacenado en la nube.
- Gestión de archivos directamente desde la aplicación.
- Consulta del espacio de almacenamiento utilizado y disponible.

### 🎨 Interfaz y experiencia de usuario
- Diseño moderno y minimalista.
- Tema claro y oscuro.
- Menú lateral de navegación.
- Panel principal con indicadores.
- Ventanas modales y alertas interactivas.
- Diseño adaptable a diferentes tamaños de pantalla.
- Tablas optimizadas para grandes cantidades de archivos.

---

## 🛠️ Tecnologías utilizadas

| Tecnología | Aplicación |
|---|---|
| HTML5 | Estructura de la aplicación |
| CSS3 | Diseño y estilos visuales |
| JavaScript | Lógica e interactividad |
| Bootstrap 5 | Diseño adaptable |
| jQuery | Manipulación de elementos |
| DataTables | Gestión de tablas |
| SweetAlert2 | Alertas y confirmaciones |
| Dropbox API | Integración con almacenamiento en la nube |
| OAuth 2.0 + PKCE | Autenticación y autorización |

---

## 🚀 Instalación y ejecución

### 1. Descargar el proyecto

Clona el repositorio:

```bash
git clone https://github.com/edno2395/DropGallery.git
```

O descarga el proyecto directamente desde GitHub.

### 2. Configurar Dropbox

Abre el archivo:

`js/config.js`

Configura tu App Key y la URL de redirección correspondiente.

```javascript
window.APP_CONFIG = {
    DROPBOX_APP_KEY: "TU_APP_KEY",
    REDIRECT_URI: "http://127.0.0.1:8000/"
};
```

Registra la misma URL de redirección en Dropbox App Console y habilita los permisos OAuth necesarios.

**Importante:** No publiques tokens de acceso ni credenciales privadas. La App Key es pública y no debe confundirse con un App Secret.

### 3. Ejecutar localmente

Abre una terminal dentro de la carpeta del proyecto y ejecuta:

```bash
py -m http.server 8000 --bind 127.0.0.1
```

Abre tu navegador en:

http://127.0.0.1:8000/

### 4. Publicar en GitHub Pages

1. Ingresa al repositorio DropGallery.
2. Accede a Settings.
3. Selecciona Pages.
4. Configura Deploy from a branch.
5. Selecciona la rama main.
6. Selecciona la carpeta / (root).
7. Guarda los cambios.

Configura también la URL de GitHub Pages como Redirect URI en Dropbox App Console.

---

## 📌 Evolución del proyecto

| Fase | Desarrollo |
|---|---|
| Fase 1 | Conexión y autenticación con Dropbox. |
| Fase 2 | Explorador y administración de carpetas. |
| Fase 3 | Gestión y visualización de imágenes y videos. |
| Fase 4 | Edición de imágenes, recorte, zoom y visor multimedia. |
| Fase 5 | Mejoras de navegación, miniaturas y operaciones múltiples. |
| Fase 6 | Gestión avanzada de archivos y experiencia multimedia. |
| Fase 7 | Optimización del explorador, tablas, desplazamiento y diseño general. |

---

## 🔒 Seguridad

- Autenticación mediante OAuth 2.0 con PKCE.
- No requiere almacenar contraseñas de Dropbox.
- Los permisos de acceso dependen de la autorización concedida por el usuario.
- No se deben compartir tokens de acceso ni credenciales privadas.
- Las operaciones sobre archivos se realizan mediante la API oficial de Dropbox.

---

## 🌐 Repositorio

**GitHub:**  
https://github.com/edno2395/DropGallery

**Desarrollador:** edno2395

**Proyecto:** Galeria Manager Edno

---

### 💜 Nuestra idea

Organizar tus recuerdos no debería ser complicado.

Galeria Manager Edno busca ofrecer una experiencia práctica, visual y eficiente para administrar fotografías, videos y archivos desde un solo espacio.

**Galeria Manager Edno — Tu contenido, tu espacio, tu organización.**
