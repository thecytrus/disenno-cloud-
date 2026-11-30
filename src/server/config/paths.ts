import path from 'path';

// Raíz del proyecto. Funciona igual desde src/server/config (ts-node)
// y desde dist/server/config (compilado), porque ambos están a la misma profundidad.
export const RAIZ = path.resolve(__dirname, '..', '..', '..');
export const RUTA_PUBLIC = path.join(RAIZ, 'public');
export const RUTA_DB = path.join(RAIZ, 'database', 'proyecto_db.sqlite');
