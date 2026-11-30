# Proyecto diseño de software

## Estructura

- `src/server/` backend (config, controllers, routes, validators)
- `src/client/` TypeScript del navegador (se compila a `public/js/`)
- `public/` HTML y archivos estáticos
- `database/` base de datos SQLite (se crea sola al iniciar)
- `dist/` backend compilado (generado)

## Uso

```
npm install
npm run dev
```

Abrir http://localhost:3000. Requiere Node 22.5 o superior (usa `node:sqlite`).

Desarrollo: `npm run dev` (ts-node) y en otra terminal `npm run build:client`.
