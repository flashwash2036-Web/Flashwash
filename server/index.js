import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Buscar .env en la carpeta server o en la raiz
const serverEnv = path.resolve(__dirname, '.env');
const rootEnv = path.resolve(__dirname, '../.env');
if (fs.existsSync(serverEnv)) {
    dotenv.config({ path: serverEnv });
} else if (fs.existsSync(rootEnv)) {
    dotenv.config({ path: rootEnv });
} else {
    dotenv.config();
}

import app from './src/app.js';

const PORT = process.env.PORT || 3000;

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`🚀 Servidor de Flashwash corriendo en http://localhost:${PORT}`);
});