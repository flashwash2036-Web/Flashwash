import pool from '../config/db.js';

export const listarVehiculos = async (req, res) => {
    try {
        const [rows] = await pool.query(
            'SELECT id, marca, modelo, placa, tipo, color FROM vehiculos WHERE usuario_id = ? ORDER BY id DESC',
            [req.usuario.id]
        );
        return res.json({ exito: true, vehiculos: rows });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const crearVehiculo = async (req, res) => {
    const marca = String(req.body.marca || '').trim();
    const modelo = String(req.body.modelo || '').trim();
    const placa = String(req.body.placa || '').trim().toUpperCase();
    const tipo = String(req.body.tipo || 'Sedán').trim();
    const color = String(req.body.color || '').trim();

    if (!marca || !modelo || !placa) {
        return res.status(400).json({ error: 'Marca, modelo y placa son obligatorios.' });
    }

    try {
        const [resultado] = await pool.query(
            'INSERT INTO vehiculos (usuario_id, marca, modelo, placa, tipo, color) VALUES (?, ?, ?, ?, ?, ?)',
            [req.usuario.id, marca, modelo, placa, tipo, color]
        );
        return res.status(201).json({
            exito: true,
            vehiculo: { id: resultado.insertId, marca, modelo, placa, tipo, color }
        });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

export const eliminarVehiculo = async (req, res) => {
    const vehiculoId = Number(req.params.id);
    try {
        const [resultado] = await pool.query(
            'DELETE FROM vehiculos WHERE id = ? AND usuario_id = ?',
            [vehiculoId, req.usuario.id]
        );
        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: 'Vehículo no encontrado.' });
        }
        return res.json({ exito: true, mensaje: 'Vehículo eliminado.' });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};
