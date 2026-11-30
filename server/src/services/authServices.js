import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';

// Funcion para validar las credenciales del usuario
export const validarCredenciales = async (email, password) => {
    try {
        const correoLimpio = String(email || '').trim().toLowerCase();
        const [rows] = await pool.query(
            'SELECT * FROM usuarios WHERE LOWER(correo) = ?',
            [correoLimpio]
        );

        if (rows.length === 0) {
            return { exito: false, mensaje: 'Usuario no encontrado' };
        }

        const usuario = rows[0];

        const passwordValida = await bcrypt.compare(password, usuario.password_hash);
        if (!passwordValida) {
            return { exito: false, mensaje: 'Contraseña incorrecta' };
        }

        return {
            exito: true,
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                correo: usuario.correo,
                email: usuario.correo,
                rol: usuario.rol
            }
        };
    } catch (error) {
        console.error("Error en authServices:", error);
        return { exito: false, mensaje: 'Error en la base de datos' };
    }
};