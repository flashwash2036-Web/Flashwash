import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(__dirname, 'flashwash.db');

const db = new sqlite3.Database(dbPath);

async function crearUsuarios() {
    const hash = await bcrypt.hash('123456', 10);

    const usuarios = [
        ['Admin Flashwash', '3000000000', 'admin@flashwash.com', hash, 'administrador'],
        ['Usuario Normal', '3100000000', 'cliente@flashwash.com', hash, 'cliente']
    ];

    const sql = `INSERT OR IGNORE INTO usuarios (nombre, telefono, correo, password_hash, rol) VALUES (?, ?, ?, ?, ?)`;

    for (const u of usuarios) {
        await new Promise((resolve, reject) => {
            db.run(sql, u, function (err) {
                if (err) return reject(err);
                console.log(`✔ Listo: ${u[2]} | rol: ${u[4]} | clave: 123456`);
                resolve();
            });
        });
    }

    db.close();
}

crearUsuarios();