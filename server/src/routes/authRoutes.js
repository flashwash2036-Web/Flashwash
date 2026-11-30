import { Router } from 'express';
// 1. Importar controlador
import * as authController from '../controllers/authController.js';

// 2. Importamos el middleware de Autentificacion
import { verificarAutenticacion } from '../middlewares/authMiddleware.js';

const router = Router();

// Ruta PUBLICA para registrar nuevos usuarios
router.post('/register', authController.register);

// Ruta PUBLICA (No lleva middleware porque el usuario apenas va a iniciar sesion)
router.post('/login', authController.login);

// Rutas PUBLICAS para restablecer contraseña con codigo OTP de 6 digitos
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);

// Ruta PROTEGIDA (Lleva el middleware en el medio)
// Si el token es valido, pasa; si no, rebota con error.
router.get('/perfil', verificarAutenticacion, (req, res) => {
    res.json({
        mensaje: '¡Acceso concedido! Tienes un token válido.',
        usuarioAutenticado: req.usuario
    });
});

export default router;