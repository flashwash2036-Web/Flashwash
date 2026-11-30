import pool from '../config/db.js';

export const registrarPago = async (req, res) => {
    const { citaIds, metodo_pago, montoTotal } = req.body;
    const metodo = String(metodo_pago || 'tarjeta').trim();
    const ids = Array.isArray(citaIds) ? citaIds.map(Number).filter(n => !Number.isNaN(n)) : [];
    const esAdmin = req.usuario.rol === 'administrador';

    try {
        for (const citaId of ids) {
            const [citas] = await pool.query('SELECT * FROM citas WHERE id = ?', [citaId]);
            if (citas.length === 0) continue;
            const cita = citas[0];
            if (!esAdmin && cita.usuario_id !== req.usuario.id) {
                return res.status(403).json({ error: 'No tienes permiso para pagar una cita de otro usuario.' });
            }

            const montoCita = Number(String(cita.precio || montoTotal || '0').replace(/[^\d]/g, '')) || 0;
            await pool.query(
                `INSERT INTO pagos (cita_id, monto, metodo_pago, estado_pago, mensaje_plataforma)
                 VALUES (?, ?, ?, 'completado', 'Pago procesado en FlashWash')`,
                [citaId, montoCita, metodo]
            );
            await pool.query('UPDATE citas SET pagado = 1 WHERE id = ?', [citaId]);
        }

        return res.status(201).json({
            exito: true,
            mensaje: 'Pago registrado correctamente en la base de datos.'
        });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};
