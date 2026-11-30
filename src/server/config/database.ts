import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { RUTA_DB } from './paths';

fs.mkdirSync(path.dirname(RUTA_DB), { recursive: true });

export const db = new DatabaseSync(RUTA_DB);

db.exec('PRAGMA foreign_keys = ON');

db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        rut TEXT UNIQUE NOT NULL,
        correo TEXT UNIQUE NOT NULL,
        clave TEXT NOT NULL,
        nombre TEXT NOT NULL DEFAULT '',
        preferencia_vista INTEGER NOT NULL DEFAULT 0 CHECK (preferencia_vista IN (0, 1)),
        educandus TEXT
    )
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS notificaciones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario_id INTEGER NOT NULL,
        asunto TEXT NOT NULL,
        subtitulo TEXT NOT NULL,
        leida INTEGER NOT NULL DEFAULT 0 CHECK (leida IN (0, 1)),
        oculta INTEGER NOT NULL DEFAULT 0 CHECK (oculta IN (0, 1)),
        fecha_creacion TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
    )
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS proyectos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        codigo TEXT UNIQUE NOT NULL,
        nombre TEXT NOT NULL,
        estado TEXT NOT NULL DEFAULT 'En progreso',
        descripcion TEXT NOT NULL DEFAULT '',
        responsable TEXT NOT NULL DEFAULT '',
        fecha_entrega TEXT NOT NULL DEFAULT '',
        avance TEXT NOT NULL DEFAULT '0%',
        prioridad TEXT NOT NULL DEFAULT 'Media',
        tareas TEXT NOT NULL DEFAULT '0 / 0 completadas',
        stack TEXT NOT NULL DEFAULT '',
        repositorio TEXT NOT NULL DEFAULT '',
        observaciones TEXT NOT NULL DEFAULT '',
        creado_por INTEGER,
        fecha_creacion TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE SET NULL
    )
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS proyecto_personas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        proyecto_id INTEGER NOT NULL,
        usuario_id INTEGER,
        nombre_persona TEXT NOT NULL,
        FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE,
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
    )
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS proyecto_hitos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        proyecto_id INTEGER NOT NULL,
        titulo TEXT NOT NULL,
        completado INTEGER NOT NULL DEFAULT 0 CHECK (completado IN (0, 1)),
        FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE
    )
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS proyecto_artefactos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        proyecto_id INTEGER NOT NULL,
        clave TEXT NOT NULL CHECK (clave IN ('documento', 'requisitos', 'trazado')),
        codigo TEXT NOT NULL,
        titulo TEXT NOT NULL,
        tipo TEXT NOT NULL,
        descripcion TEXT NOT NULL,
        autor TEXT NOT NULL,
        fecha TEXT NOT NULL,
        tamano TEXT NOT NULL,
        version TEXT NOT NULL,
        extracto TEXT NOT NULL,
        UNIQUE (proyecto_id, clave),
        FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE
    )
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS proyecto_historial (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        proyecto_id INTEGER NOT NULL,
        responsable TEXT NOT NULL,
        cambio TEXT NOT NULL,
        fecha TEXT NOT NULL,
        FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE
    )
`);

export const crearNotificacionBienvenida = (usuarioId: number, nombreUsuario = ''): void => {
    const saludo = nombreUsuario.trim()
        ? `Bienvenido al sistema, ${nombreUsuario.trim()}`
        : 'Bienvenido al sistema';

    const insert = db.prepare(
        'INSERT INTO notificaciones (usuario_id, asunto, subtitulo) VALUES (?, ?, ?)'
    );
    insert.run(usuarioId, saludo, 'Cuenta creada y verificada');
};