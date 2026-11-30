import jwt from 'jsonwebtoken'; // Importamos jsonwebtoken para generar y verificar tokens
import bcrypt from 'bcryptjs';
import pool from '../config/db.js';
import * as authService from '../services/authServices.js';
import { enviarCodigoRecuperacion } from '../services/mailService.js';

// Controlador para el metodo POST de Login
export const login = async (req, res) => {
    const { email, password } = req.body;

    // Validamos que se proporcionen email y contraseña
    if (!email || !password) {
        return res.status(400).json({ error: 'Debes proporcionar email y contraseña' });
    }

    try {
        const resultado = await authService.validarCredenciales(email, password);

        if (!resultado.exito) {
            return res.status(401).json({ error: resultado.mensaje });
        }

        // Generamos el Token JWT firmado con id, email, nombre y rol
        const jwtSecret = process.env.JWT_SECRET || 'flashwash_jwt_secret_key_default';
        const token = jwt.sign(
            {
                id: resultado.usuario.id,
                email: resultado.usuario.email,
                nombre: resultado.usuario.nombre,
                rol: resultado.usuario.rol
            },
            jwtSecret,
            { expiresIn: '8h' }
        );

        // Retornamos la respuesta exitosa con el token y los datos del usuario (sin la contraseña)
        return res.json({
            exito: true,
            mensaje: '¡Autenticación exitosa!',
            token: token,
            usuario: resultado.usuario
        });

    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

// Controlador para el metodo POST de Registro
export const register = async (req, res) => {
    const { nombre, usuario, correo, email, telefono, password, contraseña } = req.body;
    const correoFinal = String(correo || email || '').trim().toLowerCase();
    const claveFinal = String(password || contraseña || '');
    const nombreFinal = String(nombre || '').trim();

    if (!nombreFinal || !correoFinal || !claveFinal) {
        return res.status(400).json({ error: 'Debes proporcionar nombre, correo y contraseña' });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoFinal)) {
        return res.status(400).json({ error: 'El formato del correo electrónico no es válido' });
    }

    if (claveFinal.length < 6) {
        return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
    }

    try {
        const [existentes] = await pool.query(
            'SELECT id FROM usuarios WHERE LOWER(correo) = ?',
            [correoFinal]
        );

        if (existentes.length > 0) {
            return res.status(409).json({ error: 'Ese correo ya está registrado' });
        }

        const passwordHash = await bcrypt.hash(claveFinal, 10);

        const [resultado] = await pool.query(
            'INSERT INTO usuarios (nombre, telefono, correo, password_hash, rol) VALUES (?, ?, ?, ?, ?)',
            [nombreFinal, telefono || '', correoFinal, passwordHash, 'cliente']
        );

        const jwtSecret = process.env.JWT_SECRET || 'flashwash_jwt_secret_key_default';
        const token = jwt.sign(
            {
                id: resultado.insertId,
                email: correoFinal,
                nombre: nombreFinal,
                rol: 'cliente'
            },
            jwtSecret,
            { expiresIn: '8h' }
        );

        return res.status(201).json({
            exito: true,
            mensaje: '¡Usuario registrado correctamente!',
            id: resultado.insertId,
            token,
            rol: 'cliente',
            usuario: {
                id: resultado.insertId,
                nombre: nombreFinal,
                correo: correoFinal,
                email: correoFinal,
                rol: 'cliente',
                alias: usuario || null
            }
        });

    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

// Solicitar codigo OTP de 6 digitos para restablecer contraseña
export const forgotPassword = async (req, res) => {
    const correoFinal = String(req.body.correo || req.body.email || '').trim().toLowerCase();

    if (!correoFinal) {
        return res.status(400).json({ error: 'Debes ingresar tu correo electrónico.' });
    }

    try {
        const [usuarios] = await pool.query(
            'SELECT id, nombre, correo FROM usuarios WHERE LOWER(correo) = ?',
            [correoFinal]
        );

        if (usuarios.length === 0) {
            return res.status(404).json({ error: 'No existe una cuenta registrada con ese correo electrónico.' });
        }

        const usuario = usuarios[0];
        const codigo = String(Math.floor(100000 + Math.random() * 900000));
        const expiraEn = Date.now() + 15 * 60 * 1000;

        await pool.query(
            'UPDATE password_resets SET usado = 1 WHERE LOWER(correo) = ? AND usado = 0',
            [correoFinal]
        );

        await pool.query(
            'INSERT INTO password_resets (usuario_id, correo, codigo, expira_en, usado) VALUES (?, ?, ?, ?, 0)',
            [usuario.id, usuario.correo, codigo, expiraEn]
        );

        await enviarCodigoRecuperacion(usuario.nombre, usuario.correo, codigo);

        return res.json({
            exito: true,
            mensaje: 'Te enviamos un código de 6 dígitos a tu correo electrónico.'
        });
    } catch (error) {
        console.error('Error en forgotPassword:', error);
        let mensajeError = 'No se pudo enviar el correo de recuperación. Verifica la configuración de correo.';
        if (error.code === 'EAUTH' || (error.message && error.message.includes('Username and Password not accepted'))) {
            mensajeError = 'Error de autenticación con Gmail: La contraseña de aplicación configurada en .env no fue aceptada por Google. Genera una contraseña de 16 caracteres en myaccount.google.com/apppasswords.';
        }
        return res.status(500).json({ error: mensajeError });
    }
};

// Verificar codigo OTP de 6 digitos y actualizar contraseña
export const resetPassword = async (req, res) => {
    const correoFinal = String(req.body.correo || req.body.email || '').trim().toLowerCase();
    const codigoLimpio = String(req.body.codigo || '').trim();
    const nuevaClave = String(req.body.nuevaPassword || req.body.password || '');

    if (!correoFinal || !codigoLimpio || !nuevaClave) {
        return res.status(400).json({ error: 'Completa correo, código de 6 dígitos y nueva contraseña.' });
    }

    if (!/^\d{6}$/.test(codigoLimpio)) {
        return res.status(400).json({ error: 'El código de verificación debe tener exactamente 6 dígitos.' });
    }

    if (nuevaClave.length < 6) {
        return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
    }

    try {
        const [registros] = await pool.query(
            'SELECT id, usuario_id, expira_en FROM password_resets WHERE LOWER(correo) = ? AND codigo = ? AND usado = 0 ORDER BY id DESC LIMIT 1',
            [correoFinal, codigoLimpio]
        );

        if (registros.length === 0) {
            return res.status(400).json({ error: 'Código inválido o ya utilizado.' });
        }

        const registro = registros[0];
        if (Date.now() > Number(registro.expira_en)) {
            await pool.query('UPDATE password_resets SET usado = 1 WHERE id = ?', [registro.id]);
            return res.status(400).json({ error: 'El código ha expirado. Solicita uno nuevo.' });
        }

        const passwordHash = await bcrypt.hash(nuevaClave, 10);
        await pool.query('UPDATE usuarios SET password_hash = ? WHERE id = ?', [passwordHash, registro.usuario_id]);
        await pool.query('UPDATE password_resets SET usado = 1 WHERE id = ?', [registro.id]);

        return res.json({
            exito: true,
            mensaje: 'Contraseña restablecida correctamente. Ya puedes iniciar sesión.'
        });
    } catch (error) {
        console.error('Error en resetPassword:', error);
        return res.status(500).json({ error: 'Error al restablecer la contraseña.' });
    }
};
