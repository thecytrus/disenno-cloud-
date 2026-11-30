const urlBackend = 'http://localhost:3000/api';

const formRegistro = document.getElementById('formRegistro') as HTMLFormElement;
if (formRegistro) {
    formRegistro.addEventListener('submit', async (e) => {
        e.preventDefault();

        const rut = (document.getElementById('rutReg') as HTMLInputElement).value.trim();
        const correo = (document.getElementById('correoReg') as HTMLInputElement).value.trim();
        const clave = (document.getElementById('claveReg') as HTMLInputElement).value;
        const nombre = (document.getElementById('nombreReg') as HTMLInputElement).value.trim();
        const preferenciaVista = Number((document.getElementById('vistaReg') as HTMLSelectElement).value);
        const educandus = (document.getElementById('educandusReg') as HTMLInputElement).value.trim();
        const msjElemento = document.getElementById('mensajeReg');

        try {
            const respuesta = await fetch(`${urlBackend}/registro`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ rut, correo, clave, nombre, preferenciaVista, educandus })
            });

            const data = await respuesta.json();

            if (msjElemento) {
                msjElemento.innerText = respuesta.ok ? data.mensaje : data.error;
                msjElemento.className = respuesta.ok ? 'mensaje exito' : 'mensaje error';
            }
        } catch (error) {
            console.error("Error conectando al backend", error);
        }
    });
}

const formLogin = document.getElementById('formLogin') as HTMLFormElement;
if (formLogin) {
    formLogin.addEventListener('submit', async (e) => {
        e.preventDefault();

        const credencial = (document.getElementById('credencialLog') as HTMLInputElement).value;
        const clave = (document.getElementById('claveLog') as HTMLInputElement).value;
        const msjElemento = document.getElementById('mensajeLog');

        try {
            const respuesta = await fetch(`${urlBackend}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ credencial, clave })
            });

            const data = await respuesta.json();

            if (respuesta.ok) {
                sessionStorage.setItem('usuario', JSON.stringify(data));

                if (msjElemento) {
                    msjElemento.innerText = `Bienvenido, ${data.nombre}. Ingresaste mediante: ${data.tipoIngreso}`;
                    msjElemento.className = 'mensaje exito';
                }

                setTimeout(() => {
                    window.location.href = 'inicio.html';
                }, 1500);
            } else {
                if (msjElemento) {
                    msjElemento.innerText = data.error;
                    msjElemento.className = 'mensaje error';
                }
            }
        } catch (error) {
            console.error("Error conectando al backend", error);
        }
    });
}