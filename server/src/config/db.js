import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.resolve(__dirname, '../../flashwash.db');

const sqliteDb = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error al conectar a la base de datos SQLite:', err.message);
    } else {
        console.log('✔ Conectado exitosamente a la base de datos SQLite (flashwash.db)');
        inicializarTablas();
    }
});

function runRaw(sql, params = []) {
    return new Promise((resolve, reject) => {
        sqliteDb.run(sql, params, function (err) {
            if (err) return reject(err);
            resolve({ insertId: this.lastID, affectedRows: this.changes });
        });
    });
}

function allRaw(sql, params = []) {
    return new Promise((resolve, reject) => {
        sqliteDb.all(sql, params, (err, rows) => {
            if (err) return reject(err);
            resolve(rows);
        });
    });
}

async function inicializarTablas() {
    try {
        await runRaw('PRAGMA foreign_keys = ON');

        await runRaw(`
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

        await runRaw(`
            CREATE TABLE IF NOT EXISTS vehiculos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                usuario_id INTEGER NOT NULL,
                marca TEXT NOT NULL,
                modelo TEXT NOT NULL,
                placa TEXT NOT NULL,
                tipo TEXT DEFAULT 'Sedán',
                color TEXT DEFAULT '',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
            )
        `);

        await runRaw(`
            CREATE TABLE IF NOT EXISTS promociones (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                titulo TEXT NOT NULL,
                descripcion TEXT NOT NULL,
                descuento TEXT NOT NULL,
                cupon TEXT NOT NULL,
                color TEXT DEFAULT 'promo-blue',
                icono TEXT DEFAULT 'local_car_wash',
                activa INTEGER DEFAULT 1,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Asegurar columnas necesarias en la tabla citas existente
        const colsCitas = await allRaw('PRAGMA table_info(citas)');
        const nombresCols = new Set(colsCitas.map(c => c.name));
        const columnasNuevas = [
            ['usuario_nombre', 'TEXT'],
            ['servicio', 'TEXT'],
            ['servicio_slug', 'TEXT'],
            ['fecha', 'TEXT'],
            ['hora', 'TEXT'],
            ['duracion', 'TEXT'],
            ['precio', 'TEXT'],
            ['vehiculo', 'TEXT'],
            ['notas', 'TEXT DEFAULT ""'],
            ['personal', 'TEXT DEFAULT "Sin asignar"'],
            ['pagado', 'INTEGER DEFAULT 0']
        ];

        for (const [col, def] of columnasNuevas) {
            if (!nombresCols.has(col)) {
                await runRaw(`ALTER TABLE citas ADD COLUMN ${col} ${def}`);
            }
        }

        // Sembrar servicios por defecto si esta vacia
        const countServicios = await allRaw('SELECT COUNT(*) AS total FROM servicios');
        if (countServicios[0]?.total === 0) {
            const serviciosBase = [
                ['Lavado de Automóvil Sencillo', 'Lavado exterior completo con agua a presión y shampoo', 25000, 35],
                ['Polichado Completo', 'Tratamiento de carrocería con encerado de alta gama', 45000, 55],
                ['Lavado de Motor', 'Limpieza técnica del vano de motor', 30000, 20],
                ['Lavado Interior', 'Aspirado completo y limpieza de tapizado', 35000, 45],
                ['Encerado Premium', 'Cera carnauba de alta protección', 55000, 75],
                ['Lavado de Motocicleta', 'Lavado completo de motocicletas y rines', 15000, 20]
            ];
            for (const s of serviciosBase) {
                await runRaw(
                    'INSERT INTO servicios (nombre, descripcion, precio, duracion_minutos, activo) VALUES (?, ?, ?, ?, 1)',
                    s
                );
            }
        }

        // Sembrar promociones por defecto si esta vacia
        const countPromos = await allRaw('SELECT COUNT(*) AS total FROM promociones');
        if (countPromos[0]?.total === 0) {
            await runRaw(
                `INSERT INTO promociones (titulo, descripcion, descuento, cupon, color, icono, activa) VALUES
                ('Lavado Express 2x1', 'Trae tu vehículo y el de un amigo y paga solo uno. Válido de lunes a viernes.', '50%', 'FLASH2X1', 'promo-blue', 'local_car_wash', 1),
                ('Polichado Premium', 'Tratamiento completo de carrocería con encerado de alta gama. Aplica en citas programadas.', '30%', 'PLAT30', 'promo-purple', 'verified', 1)`
            );
        }
    } catch (error) {
        console.error('Error inicializando tablas SQLite:', error.message);
    }
}

// Helper para usar consultas tipo promesa (similar a mysql2/promise)
function queryAsync(sql, params = []) {
    return new Promise((resolve, reject) => {
        const trimmed = sql.trim().toUpperCase();
        if (trimmed.startsWith('SELECT') || trimmed.startsWith('PRAGMA')) {
            sqliteDb.all(sql, params, (err, rows) => {
                if (err) return reject(err);
                resolve([rows]);
            });
        } else {
            sqliteDb.run(sql, params, function (err) {
                if (err) return reject(err);
                resolve([{ insertId: this.lastID, affectedRows: this.changes }]);
            });
        }
    });
}

export const pool = {
    query: queryAsync,
    execute: queryAsync,
    getConnection: async () => ({
        query: queryAsync,
        execute: queryAsync,
        release: () => {}
    })
};

export default pool;
