import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Base de datos local 'flashwash.db' en la carpeta actual del script
const dbPath = path.resolve(__dirname, 'flashwash.db');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error al abrir la base de datos SQLite:', err.message);
        return;
    }
    console.log('¡Conectado a la base de datos SQLite con éxito!');
});

function runQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) return reject(err);
            resolve(this);
        });
    });
}

async function inicializarBaseDeDatos() {
    try {
        await runQuery(`
            CREATE TABLE IF NOT EXISTS usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL,
                telefono TEXT NOT NULL,
                correo TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                rol TEXT DEFAULT 'cliente',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await runQuery(`
            CREATE TABLE IF NOT EXISTS servicios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL,
                descripcion TEXT,
                precio REAL NOT NULL,
                duracion_minutos INTEGER NOT NULL,
                activo BOOLEAN DEFAULT 1
            )
        `);

        await runQuery(`
            CREATE TABLE IF NOT EXISTS citas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                usuario_id INTEGER NOT NULL,
                servicio_id INTEGER NOT NULL,
                fecha_hora TEXT NOT NULL,
                estado TEXT DEFAULT 'pendiente',
                vehiculo_info TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
                FOREIGN KEY (servicio_id) REFERENCES servicios(id)
            )
        `);

        await runQuery(`
            CREATE TABLE IF NOT EXISTS password_resets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                usuario_id INTEGER NOT NULL,
                correo TEXT NOT NULL,
                codigo TEXT NOT NULL,
                expira_en INTEGER NOT NULL,
                usado INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
            )
        `);

        await runQuery(`
            CREATE TABLE IF NOT EXISTS pagos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                cita_id INTEGER NOT NULL,
                monto REAL NOT NULL,
                metodo_pago TEXT NOT NULL,
                estado_pago TEXT DEFAULT 'pendiente',
                mensaje_plataforma TEXT DEFAULT 'Pasarela en modo de pruebas / mantenimiento',
                fecha_pago DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (cita_id) REFERENCES citas(id) ON DELETE CASCADE
            )
        `);

        console.log('¡Todas las tablas creadas con éxito en SQLite!');

        // Insertar usuarios iniciales de prueba si aun no existen
        const hash = await bcrypt.hash('123456', 10);
        const usuariosIniciales = [
            ['Admin Flashwash', '3000000000', 'admin@flashwash.com', hash, 'administrador'],
            ['Usuario Normal', '3100000000', 'cliente@flashwash.com', hash, 'cliente']
        ];

        const insertSql = `
            INSERT OR IGNORE INTO usuarios (nombre, telefono, correo, password_hash, rol)
            VALUES (?, ?, ?, ?, ?)
        `;

        for (const u of usuariosIniciales) {
            await runQuery(insertSql, u);
            console.log(`✔ Listo: ${u[2]} | rol: ${u[4]} | clave: 123456`);
        }

    } catch (error) {
        console.error('❌ Error al inicializar la base de datos:', error);
    } finally {
        db.close((closeErr) => {
            if (closeErr) {
                console.error('Error al cerrar la base de datos:', closeErr.message);
            }
        });
    }
}

inicializarBaseDeDatos();