import pool from '../config/db.js';

function mapearPromo(row) {
    return {
        id: row.id,
        titulo: row.titulo,
        descripcion: row.descripcion,
        descuento: row.descuento,
        cupon: row.cupon,
        color: row.color || 'promo-blue',
        icono: row.icono || 'local_car_wash',
        activa: Boolean(row.activa)
    };
}

export const listarPromociones = async (req, res) => {
    const esAdmin = req.usuario.rol === 'administrador';
    try {
        const sql = esAdmin
            ? 'SELECT * FROM promociones ORDER BY id DESC'
            : 'SELECT * FROM promociones WHERE activa = 1 ORDER BY id DESC';
        const [rows] = await pool.query(sql);
        return res.json({ exito: true, promociones: rows.map(mapearPromo) });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const crearPromocion = async (req, res) => {
    const titulo = String(req.body.titulo || '').trim();
    const descripcion = String(req.body.descripcion || '').trim();
    let descuento = String(req.body.descuento || '').trim();
    const cupon = String(req.body.cupon || '').trim().toUpperCase();
    const color = String(req.body.color || 'promo-blue').trim();
    const icono = String(req.body.icono || 'local_car_wash').trim();
    const activa = req.body.activa === false || req.body.activa === 0 ? 0 : 1;

    if (!titulo || !descripcion || !descuento || !cupon) {
        return res.status(400).json({ error: 'Título, descripción, descuento y cupón son obligatorios.' });
    }
    if (!descuento.includes('%') && !descuento.includes('$')) {
        descuento += '%';
    }

    try {
        const [resultado] = await pool.query(
            'INSERT INTO promociones (titulo, descripcion, descuento, cupon, color, icono, activa) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [titulo, descripcion, descuento, cupon, color, icono, activa]
        );
        const [creadas] = await pool.query('SELECT * FROM promociones WHERE id = ?', [resultado.insertId]);
        return res.status(201).json({ exito: true, promocion: mapearPromo(creadas[0]) });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const actualizarPromocion = async (req, res) => {
    const promoId = Number(req.params.id);
    try {
        const [existentes] = await pool.query('SELECT * FROM promociones WHERE id = ?', [promoId]);
        if (existentes.length === 0) {
            return res.status(404).json({ error: 'Promoción no encontrada.' });
        }

        const p = existentes[0];
        const titulo = req.body.titulo !== undefined ? String(req.body.titulo).trim() : p.titulo;
        const descripcion = req.body.descripcion !== undefined ? String(req.body.descripcion).trim() : p.descripcion;
        let descuento = req.body.descuento !== undefined ? String(req.body.descuento).trim() : p.descuento;
        if (descuento && !descuento.includes('%') && !descuento.includes('$')) {
            descuento += '%';
        }
        const cupon = req.body.cupon !== undefined ? String(req.body.cupon).trim().toUpperCase() : p.cupon;
        const color = req.body.color !== undefined ? String(req.body.color).trim() : p.color;
        const icono = req.body.icono !== undefined ? String(req.body.icono).trim() : p.icono;
        const activa = req.body.activa !== undefined ? (req.body.activa ? 1 : 0) : p.activa;

        await pool.query(
            'UPDATE promociones SET titulo = ?, descripcion = ?, descuento = ?, cupon = ?, color = ?, icono = ?, activa = ? WHERE id = ?',
            [titulo, descripcion, descuento, cupon, color, icono, activa, promoId]
        );
        const [actualizadas] = await pool.query('SELECT * FROM promociones WHERE id = ?', [promoId]);
        return res.json({ exito: true, promocion: mapearPromo(actualizadas[0]) });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const eliminarPromocion = async (req, res) => {
    const promoId = Number(req.params.id);
    try {
        const [resultado] = await pool.query('DELETE FROM promociones WHERE id = ?', [promoId]);
        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: 'Promoción no encontrada.' });
        }
        return res.json({ exito: true, mensaje: 'Promoción eliminada.' });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};
