# 📸 Galeria Manager

### Tu biblioteca multimedia, organizada, segura y bajo tu control.

**Galeria Manager** es una aplicación web desarrollada para administrar, organizar y visualizar fotografías, videos y archivos almacenados en Dropbox desde una única plataforma.

Ofrece una experiencia moderna, intuitiva y adaptable a computadoras, tablets y dispositivos móviles, permitiendo gestionar bibliotecas multimedia de forma práctica, rápida y eficiente.

Su objetivo es centralizar la administración de archivos en la nube, facilitando su organización, visualización, edición y transferencia mediante una interfaz sencilla y funcional.

---

## ✨ Características principales

### 📁 Explorador de archivos
- Navegación por carpetas y subcarpetas de Dropbox.
- Creación, edición y eliminación de carpetas.
- Copia y movimiento de archivos entre directorios.
- Navegación mediante rutas y ubicación de carpetas.
- Selección individual y múltiple de archivos.
- Operaciones masivas de copia, movimiento y eliminación.
- Tablas con búsqueda, ordenamiento y desplazamiento vertical y horizontal.
- Visualización de información, fechas y tamaños de archivos.

### 🖼️ Biblioteca de imágenes
- Visualización de fotografías almacenadas en Dropbox.
- Generación y presentación de miniaturas.
- Visor de fotografías individual y grupal.
- Navegación entre imágenes mediante flechas y gestos de deslizamiento.
- Zoom para ampliar y examinar fotografías.
- Recorte, rotación y edición de imágenes.
- Selección múltiple de fotografías.
- Organización mediante carpetas y favoritos.
- Descarga individual y múltiple.
- Copia, movimiento y eliminación de fotografías.

### 🎬 Biblioteca de videos
- Identificación y organización de archivos de video.
- Visualización de miniaturas y vistas previas.
- Reproducción de videos desde la aplicación.
- Visor multimedia individual y grupal.
- Navegación entre videos mediante flechas y deslizamiento.
- Reproducción consecutiva de videos seleccionados.
- Controles de reproducción y visualización.
- Selección múltiple de videos.
- Descarga individual y múltiple.
- Copia, movimiento y eliminación de archivos.

### ☁️ Integración con Dropbox
- Conexión con cuentas personales de Dropbox.
- Autenticación mediante OAuth 2.0 con PKCE.
- Consulta de carpetas, archivos y subcarpetas.
- Acceso al contenido almacenado en la nube.
- Gestión de archivos directamente desde la aplicación.
- Consulta del espacio de almacenamiento utilizado y disponible.
- Actualización del contenido para sincronizar los cambios.

### 🔐 Seguridad y protección
- Pantalla de bloqueo mediante PIN.
- Configuración de claves numéricas de 4 o 6 dígitos.
- Teclado numérico con distribución aleatoria.
- Protección local de acceso a la aplicación.
- Autenticación segura con Dropbox.
- Gestión de permisos mediante autorización del usuario.

### 📱 Diseño y experiencia de usuario
- Interfaz moderna, elegante y minimalista.
- Diseño adaptable a computadoras, tablets y celulares.
- Tema claro y oscuro.
- Menú lateral de navegación.
- Panel principal con indicadores de almacenamiento.
- Ventanas modales y alertas interactivas.
- Visores multimedia optimizados.
- Controles intuitivos para facilitar la navegación.
- Carga de fotografías y videos desde dispositivos móviles.
- Compatibilidad con selección de archivos y arrastrar y soltar desde computadoras.

---

## 🛠️ Tecnologías utilizadas

| Tecnología | Aplicación |
|---|---|
| HTML5 | Estructura de la aplicación |
| CSS3 | Diseño y estilos visuales |
| JavaScript | Lógica e interactividad |
| Bootstrap 5 | Diseño adaptable |
| jQuery | Manipulación de elementos |
| DataTables | Administración de tablas |
| SweetAlert2 | Alertas y confirmaciones |
| Dropbox API | Integración con almacenamiento en la nube |
| OAuth 2.0 + PKCE | Autenticación y autorización |

---

## 🚀 Instalación y ejecución

### 1. Descargar el proyecto

Clona el repositorio desde GitHub:

```bash
git clone https://github.com/edno2395/DropGallery.git
```

También puedes descargar el proyecto directamente desde GitHub en formato ZIP.

### 2. Configurar la conexión con Dropbox

Abre el archivo:

`js/config.js`

Configura los datos de tu aplicación:

```javascript
window.APP_CONFIG = {
    DROPBOX_APP_KEY: "TU_APP_KEY",
    REDIRECT_URI: "http://127.0.0.1:8000/"
};
```

**Importante:** Registra la misma URL de redirección en Dropbox App Console y habilita los permisos OAuth necesarios para las operaciones de la aplicación.

No publiques tokens de acceso ni credenciales privadas.

### 3. Ejecutar localmente

Abre una terminal dentro de la carpeta del proyecto y ejecuta:

```bash
py -m http.server 8000 --bind 127.0.0.1
```

Después, abre tu navegador e ingresa a:

http://127.0.0.1:8000/

### 4. Publicar en GitHub Pages

Para publicar la aplicación:

1. Ingresa al repositorio DropGallery.
2. Accede a Settings.
3. Selecciona Pages.
4. Configura la opción Deploy from a branch.
5. Selecciona la rama `main`.
6. Selecciona la carpeta `/ (root)`.
7. Guarda los cambios.

Configura también la dirección HTTPS de GitHub Pages como URL de redirección en Dropbox App Console.

---

## 📌 Evolución y desarrollo del proyecto

El desarrollo de Galeria Manager se organiza en diferentes fases de implementación y mejora continua.

| Fase | Desarrollo |
|---|---|
| Fase 1 | Conexión y autenticación con Dropbox. |
| Fase 2 | Explorador y administración de carpetas. |
| Fase 3 | Gestión y visualización de imágenes y videos. |
| Fase 4 | Edición de imágenes, recorte, zoom y visor multimedia. |
| Fase 5 | Mejoras de navegación, miniaturas y operaciones múltiples. |
| Fase 6 | Gestión avanzada de archivos y experiencia multimedia. |
| Fase 7 | Optimización del explorador, tablas, desplazamiento y diseño general. |
| Mejoras continuas | Seguridad mediante PIN, visor grupal, descargas múltiples y optimización para dispositivos móviles. |

---

## 🔒 Consideraciones de seguridad

- La aplicación utiliza OAuth 2.0 con PKCE para la autorización con Dropbox.
- No necesita almacenar la contraseña personal de Dropbox.
- Los permisos dependen de la autorización concedida por el usuario.
- La App Key es un identificador público y no debe confundirse con un secreto privado.
- Los tokens de acceso deben mantenerse protegidos.
- El PIN proporciona una protección local de la interfaz, pero no sustituye los controles de seguridad de Dropbox.

---

## 🌐 Información del proyecto

**Nombre:** Galeria Manager  
**Repositorio:** [GitHub - DropGallery](https://github.com/edno2395/DropGallery)  
**Plataforma de almacenamiento:** Dropbox  
**Tipo de aplicación:** Gestor multimedia web  
**Estado:** En desarrollo y mejora continua.

---

## 💜 Nuestra filosofía

Creemos que administrar tus fotografías y videos debe ser una experiencia sencilla, organizada y agradable.

Galeria Manager nace con la idea de ofrecer una herramienta que permita centralizar tus recuerdos, administrar tus archivos y acceder a tu contenido desde cualquier dispositivo.

**Galeria Manager — Tus archivos, tu espacio, tu control.**
