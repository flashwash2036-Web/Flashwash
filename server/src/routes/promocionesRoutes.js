import { Router } from 'express';
import { verificarAutenticacion } from '../middlewares/authMiddleware.js';
import { requerirAdmin } from '../middlewares/roleMiddleware.js';
import * as promocionesController from '../controllers/promocionesController.js';

const router = Router();

router.use(verificarAutenticacion);

router.get('/', promocionesController.listarPromociones);
router.post('/', requerirAdmin, promocionesController.crearPromocion);
router.put('/:id', requerirAdmin, promocionesController.actualizarPromocion);
router.delete('/:id', requerirAdmin, promocionesController.eliminarPromocion);

export default router;
