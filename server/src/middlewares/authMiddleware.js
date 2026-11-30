import jwt from 'jsonwebtoken';

export const verificarAutenticacion = (req, res, next) => {
    const authHeader = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            error: 'Acceso denegado. Encabezado de autorización ausente o mal formado.'
        });
    }

    const token = authHeader.split(' ')[1];
    const jwtSecret = process.env.JWT_SECRET || 'flashwash_jwt_secret_key_default';

    try {
        const decoded = jwt.verify(token, jwtSecret);
        req.usuario = decoded;
        next();
    } catch (error) {
        return res.status(403).json({ error: 'Token inválido o expirado.' });
    }
};
