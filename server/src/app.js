import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Buscar .env en server/ o en la raiz
const serverEnv = path.resolve(__dirname, '../.env');
const rootEnv = path.resolve(__dirname, '../../.env');
if (fs.existsSync(serverEnv)) {
    dotenv.config({ path: serverEnv });
} else if (fs.existsSync(rootEnv)) {
    dotenv.config({ path: rootEnv });
} else {
    dotenv.config();
}

import authRoutes from './routes/authRoutes.js';
import citasRoutes from './routes/citasRoutes.js';
import vehiculosRoutes from './routes/vehiculosRoutes.js';
import promocionesRoutes from './routes/promocionesRoutes.js';
import pagosRoutes from './routes/pagosRoutes.js';

const app = express();

// Middlewares esenciales
app.use(express.json());
app.use(cors());

// Rate limiting para proteger rutas de autenticacion contra fuerza bruta
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 30, // maximo 30 intentos por ventana por IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiados intentos desde esta IP. Intenta de nuevo en 15 minutos.' }
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);
app.use('/api/auth/reset-password', authLimiter);

// Rutas de la API
app.use('/api/auth', authRoutes);
app.use('/api/citas', citasRoutes);
app.use('/api/vehiculos', vehiculosRoutes);
app.use('/api/promociones', promocionesRoutes);
app.use('/api/pagos', pagosRoutes);

export default app;
