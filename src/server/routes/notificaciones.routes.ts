import { Router, Request, Response } from 'express';
import { db } from '../config/database';

const router = Router();

router.get('/usuario/:identificador', (req: Request, res: Response) => {
    const rawId = req.params.identificador;
    const idStr = Array.isArray(rawId) ? rawId[0] ?? '' : rawId ?? '';
    const identificador = decodeURIComponent(idStr).trim();

    if (!identificador) {
        res.status(400).json({ error: 'Identificador de usuario requerido' });
        return;
    }

    try {
        const esNumero = /^\d+$/.test(identificador);
        const usuario = esNumero
            ? (db.prepare('SELECT id FROM usuarios WHERE id = ?').get(Number(identificador)) as { id: number } | undefined)
            : (db
                  .prepare('SELECT id FROM usuarios WHERE rut = ? OR correo = ?')
                  .get(identificador, identificador) as { id: number } | undefined);

        if (!usuario) {
            res.status(404).json({ error: 'Usuario no encontrado' });
            return;
        }

        const notificaciones = db
            .prepare(`
                SELECT id, usuario_id, asunto, subtitulo, leida, oculta, fecha_creacion
                FROM notificaciones
                WHERE usuario_id = ? AND oculta = 0
                ORDER BY id DESC
            `)
            .all(usuario.id);

        res.json({ usuarioId: usuario.id, notificaciones });
    } catch (error) {
        console.error('Error al obtener notificaciones:', error);
        res.status(500).json({ error: 'Error interno al consultar notificaciones' });
    }
});

router.patch('/:id/leer', (req: Request, res: Response) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID de notificación inválido' });
        return;
    }

    try {
        const result = db.prepare('UPDATE notificaciones SET leida = 1 WHERE id = ?').run(id);
        if (result.changes === 0) {
            res.status(404).json({ error: 'Notificación no encontrada' });
            return;
        }
        res.json({ mensaje: 'Notificación marcada como leída' });
    } catch (error) {
        console.error('Error al actualizar notificación:', error);
        res.status(500).json({ error: 'Error interno al actualizar notificación' });
    }
});

router.patch('/:id/ocultar', (req: Request, res: Response) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID de notificación inválido' });
        return;
    }

    try {
        const result = db
            .prepare('UPDATE notificaciones SET oculta = 1, leida = 1 WHERE id = ?')
            .run(id);

        if (result.changes === 0) {
            res.status(404).json({ error: 'Notificación no encontrada' });
            return;
        }

        res.json({ mensaje: 'Notificación ocultada correctamente' });
    } catch (error) {
        console.error('Error al ocultar notificación:', error);
        res.status(500).json({ error: 'Error interno al ocultar notificación' });
    }
});

export default router;