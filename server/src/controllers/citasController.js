import pool from '../config/db.js';

function mapearCita(row) {
    return {
        id: row.id,
        usuario_id: row.usuario_id,
        usuario: row.usuario_nombre || row.cuenta_nombre || 'Cliente',
        servicio: row.servicio || 'Servicio de lavado',
        servicio_slug: row.servicio_slug || '',
        fecha: row.fecha || (row.fecha_hora ? row.fecha_hora.split(' ')[0] : ''),
        hora: row.hora || (row.fecha_hora ? row.fecha_hora.split(' ')[1] || '09:00' : '09:00'),
        duracion: row.duracion || '30 min',
        precio: row.precio || '$25.000',
        vehiculo: row.vehiculo || row.vehiculo_info || '',
        notas: row.notas || '',
        personal: row.personal || 'Sin asignar',
        estado: row.estado || 'Pendiente',
        pagado: Boolean(row.pagado),
        created_at: row.created_at
    };
}

export const listarCitas = async (req, res) => {
    try {
        const esAdmin = req.usuario.rol === 'administrador';
        let rows;
        if (esAdmin) {
            const [result] = await pool.query(
                `SELECT c.*, u.nombre AS cuenta_nombre
                 FROM citas c
                 LEFT JOIN usuarios u ON c.usuario_id = u.id
                 ORDER BY c.id DESC`
            );
            rows = result;
        } else {
            const [result] = await pool.query(
                `SELECT c.*, u.nombre AS cuenta_nombre
                 FROM citas c
                 LEFT JOIN usuarios u ON c.usuario_id = u.id
                 WHERE c.usuario_id = ?
                 ORDER BY c.id DESC`,
                [req.usuario.id]
            );
            rows = result;
        }
        return res.json({ exito: true, citas: rows.map(mapearCita) });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const crearCita = async (req, res) => {
    const {
        usuario,
        servicio,
        servicio_slug,
        fecha,
        hora,
        duracion,
        precio,
        vehiculo,
        notas
    } = req.body;

    if (!servicio || !fecha || !hora || !vehiculo) {
        return res.status(400).json({ error: 'Servicio, fecha, hora y vehículo son obligatorios.' });
    }

    try {
        // Buscar servicio_id en tabla servicios para respetar la clave foranea
        const [servRows] = await pool.query(
            'SELECT id FROM servicios WHERE LOWER(nombre) = LOWER(?) LIMIT 1',
            [servicio]
        );
        let servicioId = servRows[0]?.id;
        if (!servicioId) {
            const [anyServ] = await pool.query('SELECT id FROM servicios LIMIT 1');
            servicioId = anyServ[0]?.id || 1;
        }

        const usuarioNombre = String(usuario || req.usuario.nombre || 'Cliente').trim();
        const fechaHora = `${fecha} ${hora}`;

        const [resultado] = await pool.query(
            `INSERT INTO citas (
                usuario_id, usuario_nombre, servicio_id, servicio, servicio_slug,
                fecha, hora, fecha_hora, duracion, precio, vehiculo, vehiculo_info,
                notas, personal, estado, pagado
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Sin asignar', 'Pendiente', 0)`,
            [
                req.usuario.id,
                usuarioNombre,
                servicioId,
                servicio,
                servicio_slug || '',
                fecha,
                hora,
                fechaHora,
                duracion || '30 min',
                precio || '$25.000',
                vehiculo.trim(),
                vehiculo.trim(),
                (notas || '').trim()
            ]
        );

        const [creadas] = await pool.query('SELECT * FROM citas WHERE id = ?', [resultado.insertId]);
        return res.status(201).json({ exito: true, cita: mapearCita(creadas[0]) });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const actualizarCita = async (req, res) => {
    const citaId = Number(req.params.id);
    const esAdmin = req.usuario.rol === 'administrador';

    try {
        const [existentes] = await pool.query('SELECT * FROM citas WHERE id = ?', [citaId]);
        if (existentes.length === 0) {
            return res.status(404).json({ error: 'Cita no encontrada.' });
        }

        const cita = existentes[0];
        if (!esAdmin && cita.usuario_id !== req.usuario.id) {
            return res.status(403).json({ error: 'No tienes permiso para modificar esta cita.' });
        }

        const servicio = req.body.servicio ?? cita.servicio;
        const servicioSlug = req.body.servicio_slug ?? cita.servicio_slug;
        const fecha = req.body.fecha ?? cita.fecha;
        const hora = req.body.hora ?? cita.hora;
        const duracion = req.body.duracion ?? cita.duracion;
        const precio = req.body.precio ?? cita.precio;
        const vehiculo = (req.body.vehiculo ?? cita.vehiculo ?? '').trim();
        const notas = (req.body.notas ?? cita.notas ?? '').trim();
        const estado = esAdmin && req.body.estado ? req.body.estado : cita.estado;
        const personal = esAdmin && req.body.personal !== undefined ? req.body.personal : cita.personal;

        await pool.query(
            `UPDATE citas
             SET servicio = ?, servicio_slug = ?, fecha = ?, hora = ?, fecha_hora = ?,
                 duracion = ?, precio = ?, vehiculo = ?, vehiculo_info = ?, notas = ?,
                 estado = ?, personal = ?
             WHERE id = ?`,
            [
                servicio,
                servicioSlug,
                fecha,
                hora,
                `${fecha} ${hora}`,
                duracion,
                precio,
                vehiculo,
                vehiculo,
                notas,
                estado,
                personal,
                citaId
            ]
        );

        const [actualizadas] = await pool.query('SELECT * FROM citas WHERE id = ?', [citaId]);
        return res.json({ exito: true, cita: mapearCita(actualizadas[0]) });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const cancelarCita = async (req, res) => {
    const citaId = Number(req.params.id);
    const esAdmin = req.usuario.rol === 'administrador';

    try {
        const [existentes] = await pool.query('SELECT * FROM citas WHERE id = ?', [citaId]);
        if (existentes.length === 0) {
            return res.status(404).json({ error: 'Cita no encontrada.' });
        }

        const cita = existentes[0];
        if (!esAdmin && cita.usuario_id !== req.usuario.id) {
            return res.status(403).json({ error: 'No tienes permiso para cancelar esta cita.' });
        }

        if (cita.estado === 'Cancelada') {
            return res.status(400).json({ error: 'Esta cita ya se encuentra cancelada.' });
        }
        if (cita.estado === 'Completada') {
            return res.status(400).json({ error: 'No es posible cancelar una cita ya completada.' });
        }

        await pool.query('UPDATE citas SET estado = ? WHERE id = ?', ['Cancelada', citaId]);
        return res.json({ exito: true, mensaje: 'Cita cancelada exitosamente.' });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const eliminarCita = async (req, res) => {
    const citaId = Number(req.params.id);
    try {
        const [resultado] = await pool.query('DELETE FROM citas WHERE id = ?', [citaId]);
        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: 'Cita no encontrada.' });
        }
        return res.json({ exito: true, mensaje: 'Cita eliminada permanentemente.' });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const limpiarCitas = async (_req, res) => {
    try {
        await pool.query('DELETE FROM citas');
        return res.json({ exito: true, mensaje: 'Historial de citas limpiado.' });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};
