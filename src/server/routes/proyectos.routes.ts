import { Router, Request, Response } from 'express';
import { db } from '../config/database';

const router = Router();

interface ProyectoRow {
    id: number;
    codigo: string;
    nombre: string;
    estado: string;
    descripcion: string;
    responsable: string;
    fecha_entrega: string;
    avance: string;
    prioridad: string;
    tareas: string;
    stack: string;
    repositorio: string;
    observaciones: string;
}

const construirProyectoCompleto = (fila: ProyectoRow) => {
    const personasRows = db
        .prepare('SELECT nombre_persona FROM proyecto_personas WHERE proyecto_id = ? ORDER BY id ASC')
        .all(fila.id) as Array<{ nombre_persona: string }>;

    const hitosRows = db
        .prepare('SELECT titulo, completado FROM proyecto_hitos WHERE proyecto_id = ? ORDER BY id ASC')
        .all(fila.id) as Array<{ titulo: string; completado: number }>;

    const artefactosRows = db
        .prepare(`
            SELECT clave, codigo, titulo, tipo, descripcion, autor, fecha, tamano, version, extracto
            FROM proyecto_artefactos
            WHERE proyecto_id = ?
        `)
        .all(fila.id) as Array<{
            clave: 'documento' | 'requisitos' | 'trazado';
            codigo: string;
            titulo: string;
            tipo: string;
            descripcion: string;
            autor: string;
            fecha: string;
            tamano: string;
            version: string;
            extracto: string;
        }>;

    const historialRows = db
        .prepare('SELECT id, responsable, cambio, fecha FROM proyecto_historial WHERE proyecto_id = ? ORDER BY id DESC')
        .all(fila.id) as Array<{ id: number; responsable: string; cambio: string; fecha: string }>;

    const artefactosMap: Record<string, any> = {
        documento: {
            codigo: `DOC-${fila.codigo}`,
            titulo: `Documento Base — ${fila.nombre}`,
            tipo: 'PDF',
            descripcion: fila.descripcion || 'Documento base del proyecto.',
            autor: fila.responsable,
            fecha: fila.fecha_entrega || '-',
            tamano: 'PDF · 1.0 MB',
            version: 'v1.0',
            extracto: fila.observaciones || '-'
        },
        requisitos: {
            codigo: `REQ-${fila.codigo}`,
            titulo: 'Requisitos de Usuario',
            tipo: 'DOCX',
            descripcion: 'Especificación de requisitos del proyecto.',
            autor: fila.responsable,
            fecha: fila.fecha_entrega || '-',
            tamano: 'DOCX · 650 KB',
            version: 'v1.0',
            extracto: 'Requisitos funcionales y no funcionales.'
        },
        trazado: {
            codigo: `MTZ-${fila.codigo}`,
            titulo: 'Matriz de Trazado',
            tipo: 'XLSX',
            descripcion: 'Matriz de trazabilidad del proyecto.',
            autor: fila.responsable,
            fecha: fila.fecha_entrega || '-',
            tamano: 'XLSX · 480 KB',
            version: 'v1.0',
            extracto: 'Cobertura de requisitos y entregables.'
        }
    };

    artefactosRows.forEach((art) => {
        artefactosMap[art.clave] = {
            codigo: art.codigo,
            titulo: art.titulo,
            tipo: art.tipo,
            descripcion: art.descripcion,
            autor: art.autor,
            fecha: art.fecha,
            tamano: art.tamano,
            version: art.version,
            extracto: art.extracto
        };
    });

    return {
        dbId: fila.id,
        id: fila.codigo,
        nombre: fila.nombre,
        estado: fila.estado,
        descripcion: fila.descripcion,
        responsable: fila.responsable,
        fecha: fila.fecha_entrega,
        avance: fila.avance,
        prioridad: fila.prioridad,
        tareas: fila.tareas,
        stack: fila.stack,
        repositorio: fila.repositorio,
        observaciones: fila.observaciones,
        equipo: personasRows.map((p) => p.nombre_persona),
        hitos: hitosRows.map((h) => ({
            titulo: h.titulo,
            completado: Number(h.completado) === 1
        })),
        artefactos: artefactosMap,
        historial: historialRows
    };
};

// GET /api/usuarios -> Lista usuarios registrados para asociar al proyecto
router.get('/usuarios', (_req: Request, res: Response) => {
    try {
        const filas = db
            .prepare('SELECT id, nombre, correo, rut FROM usuarios ORDER BY nombre ASC')
            .all();
        res.json({ usuarios: filas });
    } catch (error) {
        console.error('Error al listar usuarios:', error);
        res.status(500).json({ error: 'Error al consultar usuarios' });
    }
});

// GET /api/proyectos -> Obtiene todos los proyectos de SQLite
router.get('/proyectos', (_req: Request, res: Response) => {
    try {
        const filas = db
            .prepare('SELECT * FROM proyectos ORDER BY id ASC')
            .all() as unknown as ProyectoRow[];

        const proyectos = filas.map(construirProyectoCompleto);
        res.json({ proyectos });
    } catch (error) {
        console.error('Error al obtener proyectos:', error);
        res.status(500).json({ error: 'Error al consultar proyectos' });
    }
});

// GET /api/proyectos/:codigo/historial -> Obtiene el historial de cambios de un proyecto
router.get('/proyectos/:codigo/historial', (req: Request, res: Response) => {
    const rawCodigo = req.params.codigo;
    const codigoStr = Array.isArray(rawCodigo) ? rawCodigo[0] ?? '' : rawCodigo ?? '';
    const codigo = decodeURIComponent(codigoStr).trim();

    if (!codigo) {
        res.status(400).json({ error: 'Código de proyecto requerido' });
        return;
    }

    try {
        const proyecto = db
            .prepare('SELECT id FROM proyectos WHERE codigo = ? LIMIT 1')
            .get(codigo) as { id: number } | undefined;

        if (!proyecto) {
            res.status(404).json({ error: 'Proyecto no encontrado' });
            return;
        }

        const historial = db
            .prepare('SELECT id, responsable, cambio, fecha FROM proyecto_historial WHERE proyecto_id = ? ORDER BY id DESC')
            .all(proyecto.id);

        res.json({ historial });
    } catch (error) {
        console.error('Error al obtener historial del proyecto:', error);
        res.status(500).json({ error: 'Error interno al consultar historial' });
    }
});

// POST /api/proyectos/:codigo/historial -> Registra un nuevo cambio en el historial del proyecto
router.post('/proyectos/:codigo/historial', (req: Request, res: Response) => {
    const rawCodigo = req.params.codigo;
    const codigoStr = Array.isArray(rawCodigo) ? rawCodigo[0] ?? '' : rawCodigo ?? '';
    const codigo = decodeURIComponent(codigoStr).trim();

    const responsable = String(req.body.responsable ?? '').trim() || 'Usuario';
    const cambio = String(req.body.cambio ?? '').trim();
    const fecha = String(req.body.fecha ?? '').trim() || new Date().toLocaleDateString('es-CL');

    if (!codigo || !cambio) {
        res.status(400).json({ error: 'El código del proyecto y la descripción del cambio son obligatorios.' });
        return;
    }

    try {
        const proyecto = db
            .prepare('SELECT id, nombre FROM proyectos WHERE codigo = ? LIMIT 1')
            .get(codigo) as { id: number; nombre: string } | undefined;

        if (!proyecto) {
            res.status(404).json({ error: 'Proyecto no encontrado en SQLite' });
            return;
        }

        const resultado = db
            .prepare('INSERT INTO proyecto_historial (proyecto_id, responsable, cambio, fecha) VALUES (?, ?, ?, ?)')
            .run(proyecto.id, responsable, cambio, fecha);

        const nuevoRegistro = {
            id: Number(resultado.lastInsertRowid),
            responsable,
            cambio,
            fecha
        };

        const historialActualizado = db
            .prepare('SELECT id, responsable, cambio, fecha FROM proyecto_historial WHERE proyecto_id = ? ORDER BY id DESC')
            .all(proyecto.id);

        res.status(201).json({
            mensaje: 'Cambio registrado en historial',
            registro: nuevoRegistro,
            historial: historialActualizado
        });
    } catch (error) {
        console.error('Error al registrar cambio en historial:', error);
        res.status(500).json({ error: 'Error interno al guardar en historial' });
    }
});

// POST /api/proyectos -> Guarda un nuevo proyecto con personas, hitos, artefactos e historial
router.post('/proyectos', (req: Request, res: Response) => {
    const codigo = String(req.body.id ?? req.body.codigo ?? '').trim();
    const nombre = String(req.body.nombre ?? '').trim();
    const estado = String(req.body.estado ?? 'En progreso').trim();
    const descripcion = String(req.body.descripcion ?? '').trim();
    const responsable = String(req.body.responsable ?? '').trim();
    const fechaEntrega = String(req.body.fecha ?? '').trim();
    const avance = String(req.body.avance ?? '0%').trim();
    const prioridad = String(req.body.prioridad ?? 'Media').trim();
    const tareas = String(req.body.tareas ?? '0 / 0 completadas').trim();
    const stack = String(req.body.stack ?? '').trim();
    const repositorio = String(req.body.repositorio ?? '').trim();
    const observaciones = String(req.body.observaciones ?? '').trim();
    const creadoPor = Number(req.body.creadoPor) > 0 ? Number(req.body.creadoPor) : null;

    const equipo: string[] = Array.isArray(req.body.equipo)
        ? req.body.equipo.map((p: unknown) => String(p).trim()).filter(Boolean)
        : [];

    const hitos: Array<{ titulo: string; completado?: boolean }> = Array.isArray(req.body.hitos)
        ? req.body.hitos
        : [];

    if (!codigo || !nombre) {
        res.status(400).json({ error: 'El código y el nombre del proyecto son obligatorios.' });
        return;
    }

    const hoy = new Date().toLocaleDateString('es-CL');

    try {
        db.exec('BEGIN TRANSACTION');

        const insertProyecto = db.prepare(`
            INSERT INTO proyectos (
                codigo, nombre, estado, descripcion, responsable, fecha_entrega,
                avance, prioridad, tareas, stack, repositorio, observaciones, creado_por
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        const resultado = insertProyecto.run(
            codigo,
            nombre,
            estado,
            descripcion || 'Sin descripción registrada.',
            responsable || 'Sin asignar',
            fechaEntrega || 'Por definir',
            avance || '0%',
            prioridad,
            tareas,
            stack || 'Por definir',
            repositorio || 'Sin repositorio asignado',
            observaciones || 'Sin observaciones adicionales.',
            creadoPor
        );

        const proyectoId = Number(resultado.lastInsertRowid);

        const insertPersona = db.prepare(
            'INSERT INTO proyecto_personas (proyecto_id, usuario_id, nombre_persona) VALUES (?, ?, ?)'
        );
        const buscarUsuario = db.prepare(
            'SELECT id FROM usuarios WHERE LOWER(nombre) = LOWER(?) OR LOWER(correo) = LOWER(?) LIMIT 1'
        );
        const insertNotif = db.prepare(
            'INSERT INTO notificaciones (usuario_id, asunto, subtitulo) VALUES (?, ?, ?)'
        );

        const usuariosNotificados = new Set<number>();

        const listaPersonas = equipo.length > 0 ? equipo : [responsable || 'Sin asignar'];
        for (const persona of listaPersonas) {
            const usuarioEncontrado = buscarUsuario.get(persona, persona) as { id: number } | undefined;
            const usuarioIdAsociado = usuarioEncontrado ? usuarioEncontrado.id : null;

            insertPersona.run(proyectoId, usuarioIdAsociado, persona);

            if (usuarioIdAsociado && !usuariosNotificados.has(usuarioIdAsociado)) {
                usuariosNotificados.add(usuarioIdAsociado);
                insertNotif.run(
                    usuarioIdAsociado,
                    `Asociado al proyecto ${codigo}: ${nombre}`,
                    'Nuevo proyecto asignado'
                );
            }
        }

        const insertHito = db.prepare(
            'INSERT INTO proyecto_hitos (proyecto_id, titulo, completado) VALUES (?, ?, ?)'
        );
        const listaHitos = hitos.length > 0
            ? hitos
            : [{ titulo: 'Planificación inicial del proyecto', completado: false }];

        for (const hito of listaHitos) {
            const tituloHito = String(hito.titulo ?? '').trim();
            if (tituloHito) {
                insertHito.run(proyectoId, tituloHito, hito.completado ? 1 : 0);
            }
        }

        const insertArtefacto = db.prepare(`
            INSERT INTO proyecto_artefactos (
                proyecto_id, clave, codigo, titulo, tipo, descripcion, autor, fecha, tamano, version, extracto
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        const sufijo = codigo.replace(/^PRJ-/i, '') || String(proyectoId).padStart(2, '0');
        const autorDoc = responsable || 'Sistema';

        insertArtefacto.run(
            proyectoId,
            'documento',
            `DOC-${sufijo}`,
            `Documento Base — ${nombre}`,
            'PDF',
            descripcion || 'Documento técnico general del proyecto.',
            autorDoc,
            hoy,
            'PDF · 1.0 MB',
            'v1.0',
            observaciones || 'Documento inicial generado al crear el proyecto.'
        );

        insertArtefacto.run(
            proyectoId,
            'requisitos',
            `REQ-${sufijo}`,
            'Requisitos de Usuario',
            'DOCX',
            'Catálogo inicial de requisitos funcionales y reglas de negocio.',
            autorDoc,
            hoy,
            'DOCX · 640 KB',
            'v1.0',
            'Levantamiento inicial de requisitos pendiente de revisión.'
        );

        insertArtefacto.run(
            proyectoId,
            'trazado',
            `MTZ-${sufijo}`,
            'Matriz de Trazado',
            'XLSX',
            'Seguimiento entre requisitos, entregables y pruebas.',
            autorDoc,
            hoy,
            'XLSX · 480 KB',
            'v1.0',
            'Trazabilidad inicial registrada en base de datos.'
        );

        db.prepare(
            'INSERT INTO proyecto_historial (proyecto_id, responsable, cambio, fecha) VALUES (?, ?, ?, ?)'
        ).run(
            proyectoId,
            autorDoc,
            `Proyecto "${nombre}" creado (equipo: ${listaPersonas.join(', ')})`,
            hoy
        );

        db.exec('COMMIT');

        const filaCreada = db
            .prepare('SELECT * FROM proyectos WHERE id = ?')
            .get(proyectoId) as unknown as ProyectoRow;

        res.status(201).json({
            mensaje: 'Proyecto guardado en SQLite',
            proyecto: construirProyectoCompleto(filaCreada)
        });
    } catch (error: any) {
        db.exec('ROLLBACK');
        if (String(error?.message || '').includes('UNIQUE constraint failed: proyectos.codigo')) {
            res.status(400).json({ error: `El código "${codigo}" ya existe en la base de datos.` });
            return;
        }
        console.error('Error al crear proyecto:', error);
        res.status(500).json({ error: 'Error interno al guardar el proyecto' });
    }
});

export default router;