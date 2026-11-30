# 💧 Flashwash Autolavado - Sistema Web

Plataforma web para agendamiento, gestión de servicios de autolavado y autenticación segura con JWT y recuperación de contraseñas por correo electrónico.

---

## 🚀 Requisitos Previos

- **Node.js** (versión 18 o superior recomendada).
- **pnpm** (o **npm**, cualquiera de los dos funciona perfectamente).

---

## 🛠️ Instrucciones para Ejecutar el Proyecto

### 1. Instalar dependencias del Servidor
Abre una terminal en la carpeta del proyecto y ejecuta:

```bash
cd server
node index.js
```
*(Si no tienes `pnpm`, puedes usar `npm install`)*.

### 2. Configurar Variables de Entorno
Crea o edita el archivo `server/.env` (puedes guiarte de `server/.env.example`):

```env
PORT=3000
JWT_SECRET=MiSuperClaveSecretaFlashwash2026

# Configuración de Correo para Recuperación de Contraseña (Gmail SMTP)
EMAIL_SERVICE=gmail
EMAIL_USER=flashwash.2036@gmail.com
EMAIL_PASS=tu_clave_de_aplicacion
EMAIL_FROM="Flashwash Autolavado <flashwash.2036@gmail.com>"
```

### 3. Iniciar el Servidor Backend
Dentro de la carpeta `server/`, ejecuta:

```bash
node index.js
```
*(O también: `pnpm start` / `npm start`)*.

Verás el mensaje:
```text
🚀 Servidor de Flashwash corriendo en http://localhost:3000
✔ Conectado exitosamente a la base de datos SQLite (flashwash.db)
```

### 4. Abrir la Aplicación
Abre el archivo `index.html` en tu navegador web preferido (o con la extensión Live Server de VS Code).

---

## 📦 Base de Datos
- El proyecto utiliza **SQLite local** (`server/flashwash.db`).
- **No requiere instalar MySQL ni abrir XAMPP**. La base de datos ya está incluida y conectada.
- Usuarios de prueba iniciales:
  - **Admin**: `admin@flashwash.com` / Clave: `123456` (Rol: Administrador)
  - **Cliente**: `cliente@flashwash.com` / Clave: `123456` (Rol: Cliente)

---

## 🔒 Características de Seguridad
- Contraseñas protegidas mediante hasheo criptográfico con **BcryptJS**.
- Sesiones y autorización basada en **JSON Web Tokens (JWT)**.
- Recuperación de contraseña por correo con código seguro de 6 dígitos (válido por 15 min, máx. 5 intentos y token de reseteo de un solo uso).
