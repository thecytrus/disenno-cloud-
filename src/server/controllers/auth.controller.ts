import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { db, crearNotificacionBienvenida } from '../config/database';
import { ModuloValidacion } from '../validators/ModuloValidacion';

export async function registro(req: Request, res: Response): Promise<any> {
    const rutCrudo = String(req.body.rut ?? '').trim();
    const correo = String(req.body.correo ?? '').trim().toLowerCase();
    const { clave } = req.body;
    const nombre = String(req.body.nombre ?? '').trim();
    const preferenciaVista = Number(req.body.preferenciaVista);
    const educandus = String(req.body.educandus ?? '').trim() || null;

    if (!ModuloValidacion.validarFormatoRut(rutCrudo)) {
        return res.status(400).json({ error: 'El formato del RUT ingresado es inválido.' });
    }

    if (!ModuloValidacion.validarFormatoCorreo(correo)) {
        return res.status(400).json({ error: 'El formato del correo ingresado es inválido.' });
    }

    if (!nombre) {
        return res.status(400).json({ error: 'El nombre es obligatorio.' });
    }

    if (preferenciaVista !== 0 && preferenciaVista !== 1) {
        return res.status(400).json({ error: 'La preferencia de vista debe ser 0 o 1.' });
    }

    const rutNormalizado = ModuloValidacion.normalizarRut(rutCrudo);

    try {
        const hashClave = await bcrypt.hash(clave, 10);

        const insert = db.prepare(
            'INSERT INTO usuarios (rut, correo, clave, nombre, preferencia_vista, educandus) VALUES (?, ?, ?, ?, ?, ?)'
        );

        const resultado = insert.run(
            rutNormalizado,
            correo,
            hashClave,
            nombre,
            preferenciaVista,
            educandus
        );

        crearNotificacionBienvenida(Number(resultado.lastInsertRowid), nombre);

        return res.status(201).json({
            mensaje: 'Usuario registrado exitosamente con RUT y Correo'
        });

    } catch (error: any) {
        if (error.message.includes('UNIQUE constraint failed: usuarios.rut')) {
            return res.status(400).json({ error: 'El RUT ya se encuentra registrado' });
        } else if (error.message.includes('UNIQUE constraint failed: usuarios.correo')) {
            return res.status(400).json({ error: 'El correo ya se encuentra registrado' });
        } else {
            return res.status(500).json({ error: 'Error interno en la base de datos' });
        }
    }
}

export async function login(req: Request, res: Response): Promise<any> {
    const credencialCruda = String(req.body.credencial ?? '').trim();
    const { clave } = req.body;

    const { tipo, valido } = ModuloValidacion.validarCredencial(credencialCruda);

    if (!valido) {
        return res.status(400).json({
            error: `El formato del ${tipo} ingresado es inválido.`
        });
    }

    // Normaliza la credencial según sea Correo o RUT
    const credencialBusqueda = tipo === 'Correo'
        ? credencialCruda.toLowerCase()
        : ModuloValidacion.normalizarRut(credencialCruda);

    try {
        const query = db.prepare(
            'SELECT * FROM usuarios WHERE rut = ? OR correo = ?'
        );

        const usuario = query.get(
            credencialBusqueda,
            credencialBusqueda
        ) as any;

        if (!usuario) {
            return res.status(401).json({
                error: `${tipo} no encontrado en el sistema`
            });
        }

        const claveValida = await bcrypt.compare(clave, usuario.clave);

        if (claveValida) {
            return res.status(200).json({
                mensaje: 'Autenticación exitosa',
                usuarioId: usuario.id,
                tipoIngreso: tipo,
                nombre: usuario.nombre,
                preferenciaVista: usuario.preferencia_vista,
                educandus: usuario.educandus
            });
        } else {
            return res.status(401).json({
                error: 'La contraseña es incorrecta'
            });
        }

    } catch (error) {
        return res.status(500).json({
            error: 'Error interno en la base de datos'
        });
    }
}