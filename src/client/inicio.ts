type ClaveDocumento = 'documento' | 'requisitos' | 'trazado';

interface CambioHistorial {
    id?: number;
    responsable: string;
    cambio: string;
    fecha: string;
}

interface HitoProyecto {
    titulo: string;
    completado: boolean;
}

interface InfoArtefacto {
    codigo: string;
    titulo: string;
    tipo: string;
    descripcion: string;
    autor: string;
    fecha: string;
    tamano: string;
    version: string;
    extracto: string;
}

interface ArtefactosProyecto {
    documento: InfoArtefacto;
    requisitos: InfoArtefacto;
    trazado: InfoArtefacto;
}

interface ProyectoItem {
    dbId?: number;
    id: string;
    nombre: string;
    estado: string;
    descripcion: string;
    responsable: string;
    fecha: string;
    avance: string;
    prioridad: string;
    tareas: string;
    stack: string;
    repositorio: string;
    equipo: string[];
    observaciones: string;
    hitos: HitoProyecto[];
    artefactos: ArtefactosProyecto;
    historial: CambioHistorial[];
}

interface NotificacionUsuario {
    id: number;
    usuario_id: number;
    asunto: string;
    subtitulo: string;
    leida: number;
    oculta?: number;
    fecha_creacion: string;
}

(() => {
    const guardado = sessionStorage.getItem('usuario');

    if (!guardado) {
        window.location.href = 'login.html';
        return;
    }

    const usuario = JSON.parse(guardado);
    let esAvanzada = Number(usuario.preferenciaVista) === 1;
    const nombreUsuario = String(usuario.nombre || 'Usuario').trim();

    const poner = (id: string, texto: string) => {
        const el = document.getElementById(id);
        if (el) el.innerText = texto;
    };

    // Avatar con iniciales
    const partes = nombreUsuario.split(/\s+/);
    const iniciales = partes.length > 1
        ? `${partes[0][0]}${partes[1][0]}`.toUpperCase()
        : nombreUsuario.slice(0, 2).toUpperCase();

    poner('avatarIniciales', iniciales);
    poner('menuNombre', nombreUsuario);

    // Menú emergente del avatar
    const btnAvatar = document.getElementById('btnAvatar');
    const menuEmergente = document.getElementById('menuEmergente');

    if (btnAvatar && menuEmergente) {
        btnAvatar.addEventListener('click', (e) => {
            e.stopPropagation();
            if (dropdownProyectos) dropdownProyectos.hidden = true;
            menuEmergente.hidden = !menuEmergente.hidden;
        });
    }

    // --- NOTIFICACIONES CONECTADAS A SQLITE (CON SCROLL Y DESCARTE PERMANENTE) ---
    const listaNotificacionesEl = document.getElementById('listaNotificaciones');
    const contadorNotificacionesEl = document.getElementById('contadorNotificaciones');
    let notificacionesUsuario: NotificacionUsuario[] = [];

    const renderizarNotificaciones = () => {
        if (!listaNotificacionesEl) return;
        listaNotificacionesEl.innerHTML = '';

        const noLeidas = notificacionesUsuario.filter((n) => Number(n.leida) === 0).length;
        if (contadorNotificacionesEl) {
            contadorNotificacionesEl.innerText = noLeidas === 1 ? '1 nueva' : `${noLeidas} nuevas`;
        }

        if (notificacionesUsuario.length === 0) {
            listaNotificacionesEl.innerHTML = `
                <li class="lista-fila">
                    <div class="lista-info">
                        <div class="lista-subtitulo">Sin notificaciones registradas</div>
                    </div>
                </li>
            `;
            return;
        }

        notificacionesUsuario.forEach((notif, index) => {
            const estaNoLeida = Number(notif.leida) === 0;
            const li = document.createElement('li');
            li.className = `lista-fila ${estaNoLeida ? 'no-leida' : 'leida'}`;
            li.title = estaNoLeida ? 'Haz clic para marcar como leída' : 'Notificación leída';

            const numeroFormateado = String(index + 1).padStart(2, '0');
            li.innerHTML = `
                <div class="lista-numero">${numeroFormateado}</div>
                <div class="lista-info">
                    <div class="lista-asunto">${notif.asunto}</div>
                    <div class="lista-subtitulo">${notif.subtitulo}</div>
                </div>
                <button type="button" class="btn-quitar-notif" title="Quitar notificación" aria-label="Quitar notificación">&times;</button>
            `;

            const btnQuitar = li.querySelector<HTMLButtonElement>('.btn-quitar-notif');
            if (btnQuitar) {
                btnQuitar.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    btnQuitar.disabled = true;
                    try {
                        const resp = await fetch(`/api/notificaciones/${notif.id}/ocultar`, {
                            method: 'PATCH'
                        });
                        if (resp.ok) {
                            notificacionesUsuario = notificacionesUsuario.filter((n) => n.id !== notif.id);
                            renderizarNotificaciones();
                        } else {
                            btnQuitar.disabled = false;
                        }
                    } catch (error) {
                        console.error('Error al quitar notificación:', error);
                        btnQuitar.disabled = false;
                    }
                });
            }

            li.addEventListener('click', async () => {
                if (Number(notif.leida) === 1) return;
                try {
                    const resp = await fetch(`/api/notificaciones/${notif.id}/leer`, {
                        method: 'PATCH'
                    });
                    if (resp.ok) {
                        notif.leida = 1;
                        renderizarNotificaciones();
                    }
                } catch (error) {
                    console.error('Error al marcar notificación como leída:', error);
                }
            });

            listaNotificacionesEl.appendChild(li);
        });
    };

    const cargarNotificaciones = async () => {
        const identificador = usuario.id ?? usuario.usuarioId ?? usuario.rut ?? usuario.correo;
        if (!identificador) return;

        try {
            const resp = await fetch(
                `/api/notificaciones/usuario/${encodeURIComponent(String(identificador))}`
            );
            if (!resp.ok) return;

            const data = await resp.json();
            if (data.usuarioId && !usuario.id && !usuario.usuarioId) {
                usuario.id = data.usuarioId;
                usuario.usuarioId = data.usuarioId;
                sessionStorage.setItem('usuario', JSON.stringify(usuario));
            }
            notificacionesUsuario = Array.isArray(data.notificaciones) ? data.notificaciones : [];
            renderizarNotificaciones();
        } catch (error) {
            console.error('Error al cargar notificaciones:', error);
        }
    };

    void cargarNotificaciones();

    // --- PROYECTOS DESDE SQLITE (SIN PROYECTOS DE BASE) ---
    let proyectos: ProyectoItem[] = [];

    const btnSelectorProyecto = document.getElementById('btnSelectorProyecto');
    const dropdownProyectos = document.getElementById('dropdownProyectos');
    const listaProyectosEl = document.getElementById('listaProyectos');
    const buscadorEl = document.getElementById('buscadorProyectos') as HTMLInputElement | null;
    const tbodyHistorial = document.getElementById('tbodyHistorial');
    const listaHitosEl = document.getElementById('proyHitos');
    const botonesDocFijos = document.querySelectorAll<HTMLButtonElement>('[data-doc-tab]');
    const btnDescargarDoc = document.getElementById('btnDescargarDoc');

    let proyectoActual: ProyectoItem | null = null;
    let tabDocActual: ClaveDocumento = 'documento';

    const renderizarHistorial = (historial: CambioHistorial[]) => {
        if (!tbodyHistorial) return;
        tbodyHistorial.innerHTML = '';

        if (historial.length === 0) {
            tbodyHistorial.innerHTML = `
                <tr>
                    <td colspan="4">Sin cambios registrados</td>
                </tr>
            `;
            return;
        }

        historial.forEach((item, index) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <th>${index + 1}</th>
                <td>${item.responsable}</td>
                <td>${item.cambio}</td>
                <td>${item.fecha}</td>
            `;
            tbodyHistorial.appendChild(tr);
        });
    };

    const cargarHistorialProyectoDesdeBD = async (codigoProyecto: string) => {
        try {
            const resp = await fetch(`/api/proyectos/${encodeURIComponent(codigoProyecto)}/historial`);
            if (!resp.ok) return;

            const data = await resp.json();
            const historialBD: CambioHistorial[] = Array.isArray(data.historial) ? data.historial : [];

            if (proyectoActual && proyectoActual.id === codigoProyecto) {
                proyectoActual.historial = historialBD;
                renderizarHistorial(historialBD);
            }
        } catch (error) {
            console.error('Error al cargar historial desde SQLite:', error);
        }
    };

    const renderizarHitos = (hitos: HitoProyecto[]) => {
        if (!listaHitosEl) return;
        listaHitosEl.innerHTML = '';

        if (hitos.length === 0) {
            listaHitosEl.innerHTML = '<li><span>Sin hitos definidos</span></li>';
            return;
        }

        hitos.forEach((hito) => {
            const li = document.createElement('li');
            li.innerHTML = `
                <span class="hito-check ${hito.completado ? 'listo' : 'pendiente'}">${hito.completado ? '✓' : '•'}</span>
                <span>${hito.titulo}</span>
            `;
            listaHitosEl.appendChild(li);
        });
    };

    const limpiarVistaProyecto = () => {
        proyectoActual = null;
        poner('selectorTextoActual', 'Sin proyectos registrados');

        poner('proyCodigo', '---');
        poner('proyTitulo', 'Sin proyectos creados');
        poner('proyEstado', 'Sin estado');
        poner('proyDescripcion', 'Presiona "+ Nuevo proyecto" en la esquina superior izquierda para crear el primero.');
        poner('proyResponsable', '-');
        poner('proyFecha', '-');
        poner('proyAvance', '-');

        poner('proyPrioridad', '-');
        poner('proyTareas', '-');
        poner('proyStack', '-');
        poner('proyRepo', '-');
        poner('proyEquipo', '-');
        poner('proyObservaciones', '-');
        renderizarHitos([]);

        if (btnDescargarDoc) {
            btnDescargarDoc.hidden = true;
        }
        poner('docCodigo', '---');
        poner('docTitulo', 'Sin artefactos');
        poner('docTipo', '-');
        poner('docDescripcion', 'Crea o selecciona un proyecto para ver sus documentos.');
        poner('docAutor', '-');
        poner('docFecha', '-');
        poner('docTamano', '-');
        poner('docVersion', '-');
        poner('docExtracto', '-');

        renderizarHistorial([]);
    };

    const mostrarArtefacto = (clave: ClaveDocumento) => {
        tabDocActual = clave;

        botonesDocFijos.forEach((btn) => {
            btn.classList.toggle('activo', btn.dataset.docTab === clave);
        });

        if (!proyectoActual) {
            if (btnDescargarDoc) btnDescargarDoc.hidden = true;
            return;
        }

        const info = proyectoActual.artefactos[clave];

        if (btnDescargarDoc) {
            btnDescargarDoc.hidden = clave !== 'documento';
        }

        poner('docCodigo', info.codigo);
        poner('docTitulo', info.titulo);
        poner('docTipo', info.tipo);
        poner('docDescripcion', info.descripcion);
        poner('docAutor', info.autor);
        poner('docFecha', info.fecha);
        poner('docTamano', info.tamano);
        poner('docVersion', info.version);
        poner('docExtracto', info.extracto);
    };

    botonesDocFijos.forEach((btn) => {
        btn.addEventListener('click', () => {
            const clave = btn.dataset.docTab as ClaveDocumento;
            if (clave) {
                mostrarArtefacto(clave);
            }
        });
    });

    const seleccionarProyecto = (proy: ProyectoItem) => {
        proyectoActual = proy;
        poner('selectorTextoActual', `${proy.id} — ${proy.nombre}`);

        poner('proyCodigo', proy.id);
        poner('proyTitulo', proy.nombre);
        poner('proyEstado', proy.estado);
        poner('proyDescripcion', proy.descripcion);
        poner('proyResponsable', proy.responsable);
        poner('proyFecha', proy.fecha);
        poner('proyAvance', proy.avance);

        poner('proyPrioridad', proy.prioridad);
        poner('proyTareas', proy.tareas);
        poner('proyStack', proy.stack);
        poner('proyRepo', proy.repositorio);
        poner('proyEquipo', proy.equipo.length > 0 ? proy.equipo.join(', ') : proy.responsable);
        poner('proyObservaciones', proy.observaciones);
        renderizarHitos(proy.hitos);

        mostrarArtefacto(tabDocActual);
        renderizarHistorial(proy.historial);
        void cargarHistorialProyectoDesdeBD(proy.id);
    };

    const renderizarListaProyectos = (filtro = '') => {
        if (!listaProyectosEl) return;
        listaProyectosEl.innerHTML = '';

        const texto = filtro.toLowerCase().trim();
        const filtrados = proyectos.filter(
            (p) => p.nombre.toLowerCase().includes(texto) || p.id.toLowerCase().includes(texto)
        );

        if (filtrados.length === 0) {
            listaProyectosEl.innerHTML = `
                <li class="item-proyecto">
                    <div class="item-proyecto-nombre">No hay proyectos disponibles</div>
                </li>
            `;
            return;
        }

        filtrados.forEach((proy) => {
            const li = document.createElement('li');
            li.className = `item-proyecto ${proyectoActual && proy.id === proyectoActual.id ? 'seleccionado' : ''}`;
            li.innerHTML = `
                <div class="item-proyecto-top">
                    <span>${proy.id} — ${proy.estado}</span>
                    <span>${proy.avance}</span>
                </div>
                <div class="item-proyecto-nombre">${proy.nombre}</div>
            `;

            li.addEventListener('click', (e) => {
                e.stopPropagation();
                seleccionarProyecto(proy);
                if (dropdownProyectos) dropdownProyectos.hidden = true;
                renderizarListaProyectos(buscadorEl?.value || '');
            });

            listaProyectosEl.appendChild(li);
        });
    };

    const cargarProyectosDesdeBD = async () => {
        try {
            const resp = await fetch('/api/proyectos');
            if (!resp.ok) return;

            const data = await resp.json();
            proyectos = Array.isArray(data.proyectos) ? data.proyectos : [];

            if (proyectos.length > 0) {
                seleccionarProyecto(proyectos[0]);
            } else {
                limpiarVistaProyecto();
            }
            renderizarListaProyectos(buscadorEl?.value || '');
        } catch (error) {
            console.error('Error al cargar proyectos desde SQLite:', error);
            limpiarVistaProyecto();
            renderizarListaProyectos();
        }
    };

    if (btnSelectorProyecto && dropdownProyectos) {
        btnSelectorProyecto.addEventListener('click', (e) => {
            e.stopPropagation();
            if (menuEmergente) menuEmergente.hidden = true;
            dropdownProyectos.hidden = !dropdownProyectos.hidden;
            if (!dropdownProyectos.hidden && buscadorEl) {
                buscadorEl.focus();
            }
        });
    }

    if (buscadorEl) {
        buscadorEl.addEventListener('input', () => {
            renderizarListaProyectos(buscadorEl.value);
        });
    }

    document.addEventListener('click', (e) => {
        const target = e.target as Node;
        if (menuEmergente && btnAvatar && !menuEmergente.contains(target) && !btnAvatar.contains(target)) {
            menuEmergente.hidden = true;
        }
        if (dropdownProyectos && btnSelectorProyecto && !dropdownProyectos.contains(target) && !btnSelectorProyecto.contains(target)) {
            dropdownProyectos.hidden = true;
        }
    });

    limpiarVistaProyecto();
    renderizarListaProyectos();
    void cargarProyectosDesdeBD();

    // --- PANTALLA EMERGENTE CREAR PROYECTO (PERSISTENTE EN SQLITE) ---
    const btnAbrirModalProyecto = document.getElementById('btnAbrirModalProyecto');
    const modalCrearProyecto = document.getElementById('modalCrearProyecto');
    const btnCerrarModalProyecto = document.getElementById('btnCerrarModalProyecto');
    const btnCancelarModalProyecto = document.getElementById('btnCancelarModalProyecto');
    const formCrearProyecto = document.getElementById('formCrearProyecto') as HTMLFormElement | null;

    const contenedorPersonasEl = document.getElementById('contenedorPersonasAsociadas');
    const inputNuevaPersonaEl = document.getElementById('inputNuevaPersona') as HTMLInputElement | null;
    const btnAgregarPersonaEl = document.getElementById('btnAgregarPersona');

    const personasDisponibles: string[] = [nombreUsuario];
    let personasSeleccionadas: Set<string> = new Set([nombreUsuario]);

    const cargarUsuariosDisponibles = async () => {
        try {
            const resp = await fetch('/api/usuarios');
            if (!resp.ok) return;

            const data = await resp.json();
            const listaUsuarios = Array.isArray(data.usuarios) ? data.usuarios : [];

            listaUsuarios.forEach((u: { nombre?: string; correo?: string }) => {
                const etiqueta = String(u.nombre || u.correo || '').trim();
                if (etiqueta && !personasDisponibles.includes(etiqueta)) {
                    personasDisponibles.push(etiqueta);
                }
            });
        } catch (error) {
            console.error('Error al cargar usuarios desde SQLite:', error);
        }
    };

    void cargarUsuariosDisponibles();

    const renderizarSelectorPersonas = () => {
        if (!contenedorPersonasEl) return;
        contenedorPersonasEl.innerHTML = '';

        personasDisponibles.forEach((persona) => {
            const seleccionada = personasSeleccionadas.has(persona);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `persona-chip ${seleccionada ? 'seleccionada' : ''}`;
            btn.innerHTML = `<span>${seleccionada ? '✓' : '+'}</span><span>${persona}</span>`;

            btn.addEventListener('click', () => {
                if (personasSeleccionadas.has(persona)) {
                    personasSeleccionadas.delete(persona);
                } else {
                    personasSeleccionadas.add(persona);
                }
                renderizarSelectorPersonas();
            });

            contenedorPersonasEl.appendChild(btn);
        });
    };

    const agregarPersonaManual = () => {
        if (!inputNuevaPersonaEl) return;
        const nueva = inputNuevaPersonaEl.value.trim();
        if (!nueva) return;

        if (!personasDisponibles.includes(nueva)) {
            personasDisponibles.push(nueva);
        }
        personasSeleccionadas.add(nueva);
        inputNuevaPersonaEl.value = '';
        renderizarSelectorPersonas();
    };

    if (btnAgregarPersonaEl) {
        btnAgregarPersonaEl.addEventListener('click', agregarPersonaManual);
    }

    if (inputNuevaPersonaEl) {
        inputNuevaPersonaEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                agregarPersonaManual();
            }
        });
    }

    const abrirModalProyecto = async () => {
        if (dropdownProyectos) dropdownProyectos.hidden = true;
        if (menuEmergente) menuEmergente.hidden = true;

        await cargarUsuariosDisponibles();

        const inputId = document.getElementById('inputProyId') as HTMLInputElement | null;
        const inputResp = document.getElementById('inputProyResponsable') as HTMLInputElement | null;
        const inputAvance = document.getElementById('inputProyAvance') as HTMLInputElement | null;

        if (inputId && !inputId.value) {
            const siguienteNumero = String(proyectos.length + 1).padStart(2, '0');
            inputId.value = `PRJ-${siguienteNumero}`;
        }
        if (inputResp && !inputResp.value) {
            inputResp.value = nombreUsuario;
        }
        if (inputAvance && !inputAvance.value) {
            inputAvance.value = '0%';
        }

        personasSeleccionadas = new Set([nombreUsuario]);
        renderizarSelectorPersonas();

        if (modalCrearProyecto) modalCrearProyecto.hidden = false;
    };

    const cerrarModalProyecto = () => {
        if (modalCrearProyecto) modalCrearProyecto.hidden = true;
    };

    if (btnAbrirModalProyecto) {
        btnAbrirModalProyecto.addEventListener('click', (e) => {
            e.stopPropagation();
            void abrirModalProyecto();
        });
    }

    if (btnCerrarModalProyecto) {
        btnCerrarModalProyecto.addEventListener('click', cerrarModalProyecto);
    }

    if (btnCancelarModalProyecto) {
        btnCancelarModalProyecto.addEventListener('click', cerrarModalProyecto);
    }

    if (modalCrearProyecto) {
        modalCrearProyecto.addEventListener('click', (e) => {
            if (e.target === modalCrearProyecto) {
                cerrarModalProyecto();
            }
        });
    }

    if (formCrearProyecto) {
        formCrearProyecto.addEventListener('submit', async (e) => {
            e.preventDefault();

            const btnSubmit = formCrearProyecto.querySelector<HTMLButtonElement>('button[type="submit"]');
            if (btnSubmit) btnSubmit.disabled = true;

            const idVal = ((document.getElementById('inputProyId') as HTMLInputElement)?.value || '').trim() || `PRJ-${String(proyectos.length + 1).padStart(2, '0')}`;
            const nombreVal = ((document.getElementById('inputProyNombre') as HTMLInputElement)?.value || '').trim() || 'Proyecto sin título';
            const estadoVal = (document.getElementById('inputProyEstado') as HTMLSelectElement)?.value || 'En progreso';
            const descripcionVal = ((document.getElementById('inputProyDescripcion') as HTMLTextAreaElement)?.value || '').trim();
            const responsableVal = ((document.getElementById('inputProyResponsable') as HTMLInputElement)?.value || '').trim() || nombreUsuario;
            const fechaVal = ((document.getElementById('inputProyFecha') as HTMLInputElement)?.value || '').trim();
            const avanceVal = ((document.getElementById('inputProyAvance') as HTMLInputElement)?.value || '').trim() || '0%';
            const prioridadVal = (document.getElementById('inputProyPrioridad') as HTMLSelectElement)?.value || 'Media';
            const tareasVal = ((document.getElementById('inputProyTareas') as HTMLInputElement)?.value || '').trim() || '0 / 0 completadas';
            const stackVal = ((document.getElementById('inputProyStack') as HTMLInputElement)?.value || '').trim();
            const repoVal = ((document.getElementById('inputProyRepo') as HTMLInputElement)?.value || '').trim();
            const observacionesVal = ((document.getElementById('inputProyObservaciones') as HTMLTextAreaElement)?.value || '').trim();

            const equipoAsociado = personasSeleccionadas.size > 0
                ? Array.from(personasSeleccionadas)
                : [responsableVal];

            const lineasHitos = ((document.getElementById('inputProyHitos') as HTMLTextAreaElement)?.value || '')
                .split('\n')
                .map((linea) => linea.trim())
                .filter(Boolean);

            const hitosFormateados: HitoProyecto[] = lineasHitos.map((titulo) => ({
                titulo,
                completado: false
            }));

            try {
                const resp = await fetch('/api/proyectos', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id: idVal,
                        nombre: nombreVal,
                        estado: estadoVal,
                        descripcion: descripcionVal,
                        responsable: responsableVal,
                        fecha: fechaVal,
                        avance: avanceVal,
                        prioridad: prioridadVal,
                        tareas: tareasVal,
                        stack: stackVal,
                        repositorio: repoVal,
                        observaciones: observacionesVal,
                        equipo: equipoAsociado,
                        hitos: hitosFormateados,
                        creadoPor: usuario.id ?? usuario.usuarioId ?? null
                    })
                });

                const data = await resp.json();

                if (!resp.ok) {
                    alert(data.error || 'No se pudo guardar el proyecto en SQLite.');
                    return;
                }

                const proyectoGuardado: ProyectoItem = data.proyecto;
                proyectos = [
                    ...proyectos.filter((p) => p.id.toUpperCase() !== proyectoGuardado.id.toUpperCase()),
                    proyectoGuardado
                ];

                renderizarListaProyectos(buscadorEl?.value || '');
                seleccionarProyecto(proyectoGuardado);
                formCrearProyecto.reset();
                cerrarModalProyecto();
                await cargarNotificaciones();
            } catch (error) {
                console.error('Error al guardar proyecto:', error);
                alert('Error de conexión con el servidor al guardar el proyecto.');
            } finally {
                if (btnSubmit) btnSubmit.disabled = false;
            }
        });
    }

    // Aplicar y alternar Vista Simple / Vista Avanzada
    const vistaSimple = document.getElementById('vistaSimple');
    const vistaAvanzada = document.getElementById('vistaAvanzada');
    const docVistaPreviaBox = document.getElementById('docVistaPreviaBox');
    const contenedor = document.getElementById('contenedor');
    const btnCambiarVista = document.getElementById('btnCambiarVista');

    const aplicarVista = () => {
        if (esAvanzada) {
            if (vistaAvanzada) vistaAvanzada.hidden = false;
            if (docVistaPreviaBox) docVistaPreviaBox.hidden = false;
            if (vistaSimple) vistaSimple.hidden = true;
            if (contenedor) contenedor.classList.add('ancho');
            poner('textoVistaActual', 'Vista: Avanzada');
            if (btnCambiarVista) btnCambiarVista.classList.add('avanzada-activa');
        } else {
            if (vistaSimple) vistaSimple.hidden = false;
            if (vistaAvanzada) vistaAvanzada.hidden = true;
            if (docVistaPreviaBox) docVistaPreviaBox.hidden = true;
            if (contenedor) contenedor.classList.remove('ancho');
            poner('textoVistaActual', 'Vista: Simple');
            if (btnCambiarVista) btnCambiarVista.classList.remove('avanzada-activa');
        }
    };

    aplicarVista();

    if (btnCambiarVista) {
        btnCambiarVista.addEventListener('click', () => {
            esAvanzada = !esAvanzada;
            usuario.preferenciaVista = esAvanzada ? 1 : 0;
            sessionStorage.setItem('usuario', JSON.stringify(usuario));
            aplicarVista();
        });
    }

    const btnSalir = document.getElementById('btnSalir');
    if (btnSalir) {
        btnSalir.addEventListener('click', () => {
            sessionStorage.removeItem('usuario');
            window.location.href = 'login.html';
        });
    }
})();
