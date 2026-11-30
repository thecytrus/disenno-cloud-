import express, { Request, Response } from 'express';
import cors from 'cors';
import { RUTA_PUBLIC } from './config/paths';
import authRoutes from './routes/auth.routes';
import notificacionesRoutes from './routes/notificaciones.routes';
import proyectosRoutes from './routes/proyectos.routes';

const app = express();
app.use(cors());
app.use(express.json());

app.use(express.static(RUTA_PUBLIC));

app.get('/', (req: Request, res: Response) => {
    res.redirect('/login.html');
});

app.use('/api', authRoutes);
app.use('/api/notificaciones', notificacionesRoutes);
app.use('/api', proyectosRoutes);

app.listen(3000, () => {
    console.log('Servidor backend corriendo en http://localhost:3000/login.html');
});