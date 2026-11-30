import { Router } from 'express';
import { verificarAutenticacion } from '../middlewares/authMiddleware.js';
import { requerirAdmin } from '../middlewares/roleMiddleware.js';
import * as citasController from '../controllers/citasController.js';

const router = Router();

router.use(verificarAutenticacion);

router.get('/', citasController.listarCitas);
router.post('/', citasController.crearCita);
router.put('/:id', citasController.actualizarCita);
router.patch('/:id/cancelar', citasController.cancelarCita);
router.delete('/:id', requerirAdmin, citasController.eliminarCita);
router.delete('/', requerirAdmin, citasController.limpiarCitas);

export default router;
