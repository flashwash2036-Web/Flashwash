import { Router } from 'express';
import { verificarAutenticacion } from '../middlewares/authMiddleware.js';
import * as pagosController from '../controllers/pagosController.js';

const router = Router();

router.use(verificarAutenticacion);
router.post('/', pagosController.registrarPago);

export default router;
