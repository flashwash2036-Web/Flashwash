import { Router } from 'express';
import { verificarAutenticacion } from '../middlewares/authMiddleware.js';
import * as vehiculosController from '../controllers/vehiculosController.js';

const router = Router();

router.use(verificarAutenticacion);

router.get('/', vehiculosController.listarVehiculos);
router.post('/', vehiculosController.crearVehiculo);
router.delete('/:id', vehiculosController.eliminarVehiculo);

export default router;
