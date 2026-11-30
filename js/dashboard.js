// CONFIGURACIoN DE API Y VALIDACIoN DE SESIoN
const API_BASE = "http://localhost:3000/api";

const rawUsuario = localStorage.getItem("usuario");
const authToken = localStorage.getItem("token");
if (!rawUsuario || !authToken) {
    window.location.href = "index.html";
}

function escaparHtml(texto) {
    return String(texto ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getUsuarioSesion() {
    if (!rawUsuario) return { nombre: "Usuario", email: "", rol: "cliente" };
    try {
        const parsed = JSON.parse(rawUsuario);
        if (parsed && typeof parsed === "object") {
            const email = String(parsed.email || parsed.correo || localStorage.getItem("correo") || "").trim().toLowerCase();
            const storedRol = String(parsed.rol || localStorage.getItem("rol") || "").trim().toLowerCase();
            const rol = storedRol === "administrador" || email === "admin@flashwash.com" ? "administrador" : "cliente";
            return {
                nombre: parsed.nombre || parsed.email || "Usuario",
                email,
                rol,
            };
        }
    } catch (_) {
        // Si se guardo como texto plano
    }
    let email = String(localStorage.getItem("correo") || "").trim().toLowerCase();
    if (!email && (rawUsuario === "Admin Flashwash" || rawUsuario === "Administrador")) {
        email = "admin@flashwash.com";
    }
    const storedRol = String(localStorage.getItem("rol") || "").trim().toLowerCase();
    const rol = storedRol === "administrador" || email === "admin@flashwash.com" ? "administrador" : "cliente";
    return {
        nombre: rawUsuario,
        email,
        rol,
    };
}

const sesionActual = getUsuarioSesion();
const currentUser = sesionActual.nombre;
const currentRol = sesionActual.rol;
const esAdmin = sesionActual.rol === "administrador" || sesionActual.email === "admin@flashwash.com";

function obtenerUsuarioActivo() {
    return sesionActual;
}

function esUsuarioAdmin() {
    return esAdmin;
}

async function apiFetch(endpoint, options = {}) {
    const token = localStorage.getItem("token");
    const headers = {
        ...(options.headers || {}),
        Authorization: `Bearer ${token || ""}`,
    };
    if (options.body && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
    }

    const res = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers,
    });

    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || (res.status === 403 && String(data.error || "").toLowerCase().includes("token"))) {
        mostrarToast("Tu sesión expiró. Inicia sesión nuevamente.", "error");
        setTimeout(() => window.cerrarSesion(), 1000);
        throw new Error(data.error || "Sesión inválida");
    }
    if (!res.ok) {
        throw new Error(data.error || data.mensaje || "Error en la solicitud");
    }
    return data;
}

// Caches en memoria sincronizadas con SQLite
let citasCache = [];
let vehiculosCache = [];
let promocionesCache = [];
let metodoPagoActual = "tarjeta";

// NAVEGACIoN ENTRE VISTAS
function showView(viewId) {
    if (viewId === "vista-admin" && !esUsuarioAdmin()) {
        viewId = "vista-inicio";
    }

    document.querySelectorAll(".vista").forEach(v => {
        v.classList.remove("active");
    });
    const target = document.getElementById(viewId);
    if (target) target.classList.add("active");

    document.querySelectorAll("nav a, nav button").forEach(a => {
        a.classList.remove("nav-active");
        if (a.dataset.view === viewId || ((a.id === "nav-btn-admin" || a.id === "nav-btn-admin-mobile") && viewId === "vista-admin")) {
            a.classList.add("nav-active");
        }
    });

    actualizarResumenInicio();

    if (viewId === "vista-citas") {
        prepararFormularioCita();
        cargarCitasDesdeAPI().then(() => renderCitas());
        cargarVehiculosDesdeAPI();
    }
    if (viewId === "vista-promociones") initPromociones();
    if (viewId === "vista-perfil") {
        cargarVehiculosDesdeAPI().then(() => cargarPerfil());
    }
    if (viewId === "vista-admin") {
        cargarCitasDesdeAPI().then(() => renderAdminCitas());
    }
}

// MoDULO: GESTIoN DE CITAS (SQLite API)
const servicios = [
    { id: "lavado-sencillo",    nombre: "Lavado de Automóvil Sencillo", precio: "$25.000", duracion: "30-40 min" },
    { id: "polichado-completo", nombre: "Polichado Completo",           precio: "$45.000", duracion: "50-60 min" },
    { id: "lavado-motor",       nombre: "Lavado de Motor",              precio: "$30.000", duracion: "20 min"    },
    { id: "lavado-interior",    nombre: "Lavado Interior",              precio: "$35.000", duracion: "45 min"    },
    { id: "encerado-premium",   nombre: "Encerado Premium",             precio: "$55.000", duracion: "60-90 min" },
    { id: "lavado-moto",        nombre: "Lavado de Motocicleta",        precio: "$15.000", duracion: "15-20 min" },
];

function irAgendarServicio(servicioId) {
    showView("vista-citas");
    const selectServicio = document.getElementById("cita-servicio");
    if (selectServicio && servicioId) {
        const existe = Array.from(selectServicio.options).some(opt => opt.value === servicioId);
        if (existe) {
            selectServicio.value = servicioId;
        }
    }
    const formCita = document.getElementById("form-cita");
    if (formCita) {
        formCita.scrollIntoView({ behavior: "smooth", block: "start" });
    }
}

function prepararFormularioCita() {
    const inputUsuario = document.getElementById("cita-usuario");
    if (inputUsuario && !inputUsuario.value.trim()) {
        inputUsuario.value = currentUser;
    }
    const btnLimpiar = document.getElementById("btn-limpiar-citas");
    if (btnLimpiar) {
        btnLimpiar.classList.toggle("hidden", !esAdmin);
    }
    actualizarSugerenciasVehiculos();
}

function actualizarSugerenciasVehiculos() {
    const datalist = document.getElementById("lista-vehiculos-sugeridos");
    if (!datalist) return;
    datalist.innerHTML = vehiculosCache.map(v => {
        const etiqueta = `${v.placa} - ${v.marca} ${v.modelo}`;
        return `<option value="${escaparHtml(etiqueta)}"></option>`;
    }).join("");
}

function getCitas() {
    return citasCache;
}

async function cargarCitasDesdeAPI() {
    try {
        const data = await apiFetch("/citas");
        citasCache = Array.isArray(data.citas) ? data.citas : [];
        actualizarResumenInicio();
        sincronizarCarritoConCitas();
    } catch (err) {
        console.error("Error cargando citas:", err);
    }
    return citasCache;
}

function renderCitas() {
    const citas = getCitas();
    const container = document.getElementById("lista-citas");
    if (!container) return;

    if (citas.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <span class="material-symbols-outlined empty-icon">event_busy</span>
                <p class="empty-title">Sin citas agendadas</p>
                <p class="empty-sub">Agenda tu primera cita y mantén tu vehículo impecable.</p>
            </div>`;
        return;
    }

    const estadoClase = {
        "Pendiente":  "badge-pendiente",
        "En proceso": "badge-proceso",
        "Completada": "badge-completada",
        "Cancelada":  "badge-cancelada",
    };

    const estadoIcono = {
        "Pendiente":  "schedule",
        "En proceso": "autorenew",
        "Completada": "check_circle",
        "Cancelada":  "cancel",
    };

    container.innerHTML = citas.map((c) => {
        const fechaObj = new Date(c.fecha + "T00:00:00");
        const fechaStr = isNaN(fechaObj.getTime())
            ? escaparHtml(c.fecha)
            : fechaObj.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
        const iconoServicio = String(c.servicio || "").toLowerCase().includes("moto") ? "two_wheeler" : "directions_car";

        const adminActivo = esUsuarioAdmin();

        let actionsHtml = "";
        if (adminActivo) {
            actionsHtml = `
                <div class="flex gap-2 w-full">
                    <button class="btn-cancelar flex-1 justify-center" style="color: #3b82f6; background: #eff6ff;" onclick="abrirModalEditarCita(${Number(c.id)})">
                        <span class="material-symbols-outlined" style="font-size:15px">edit</span> Editar
                    </button>
                    <button class="btn-cancelar flex-1 justify-center" style="color: #ef4444; background: #fef2f2;" onclick="eliminarCita(${Number(c.id)})">
                        <span class="material-symbols-outlined" style="font-size:15px">delete</span> Eliminar
                    </button>
                </div>
            `;
        } else {
            const yaCancelada = c.estado === "Cancelada";
            const yaCompletada = c.estado === "Completada";

            let botonAccion = `
                <button class="btn-cancelar flex-1 justify-center" style="color: #dc2626; background: #fee2e2;" onclick="cancelarCita(${Number(c.id)})">
                    <span class="material-symbols-outlined" style="font-size:15px">cancel</span> Cancelar Cita
                </button>
            `;

            if (yaCancelada) {
                botonAccion = `
                    <button class="btn-cancelar flex-1 justify-center opacity-60 cursor-not-allowed" style="color: #94a3b8; background: #f1f5f9;" disabled title="Esta cita ya fue cancelada">
                        <span class="material-symbols-outlined" style="font-size:15px">block</span> Cancelada
                    </button>
                `;
            } else if (yaCompletada) {
                botonAccion = `
                    <button class="btn-cancelar flex-1 justify-center opacity-60 cursor-not-allowed" style="color: #166534; background: #dcfce7;" disabled title="Esta cita ya fue completada">
                        <span class="material-symbols-outlined" style="font-size:15px">check_circle</span> Completada
                    </button>
                `;
            }

            actionsHtml = `
                <div class="flex gap-2 w-full">
                    <button class="btn-cancelar flex-1 justify-center" style="color: #3b82f6; background: #eff6ff;" onclick="abrirModalEditarCita(${Number(c.id)})">
                        <span class="material-symbols-outlined" style="font-size:15px">edit</span> Editar
                    </button>
                    ${botonAccion}
                </div>
            `;
        }

        const badgePago = c.pagado
            ? `<span class="badge" style="background:#dcfce7;color:#166534;margin-left:4px;">Pagada</span>`
            : "";

        return `
        <div class="cita-card animate-in">
            <div class="cita-header">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                        <span class="material-symbols-outlined">${iconoServicio}</span>
                    </div>
                    <div>
                        <h4 class="font-bold text-gray-800 text-base leading-tight">${escaparHtml(c.servicio)}</h4>
                        <p class="text-[11px] text-gray-500 mt-0.5">
                            ${esAdmin && c.usuario ? `Cliente: <span class="font-semibold text-gray-700">${escaparHtml(c.usuario)}</span> • ` : ""}
                            Vehículo: <span class="font-semibold text-gray-700">${escaparHtml(c.vehiculo)}</span>
                        </p>
                    </div>
                </div>
                <div class="flex items-center flex-wrap gap-1 justify-end">
                    <span class="badge ${estadoClase[c.estado] || ""}">
                        <span class="material-symbols-outlined" style="font-size:14px">${estadoIcono[c.estado] || "info"}</span>
                        ${escaparHtml(c.estado)}
                    </span>
                    ${badgePago}
                </div>
            </div>
            <div class="cita-body">
                <div class="cita-detail">
                    <span class="material-symbols-outlined" style="font-size:15px;color:#3b82f6">calendar_month</span>
                    <span>${fechaStr}</span>
                </div>
                <div class="cita-detail">
                    <span class="material-symbols-outlined" style="font-size:15px;color:#3b82f6">schedule</span>
                    <span>${escaparHtml(c.hora)} hrs • ${escaparHtml(c.duracion)}</span>
                </div>
                <div class="cita-detail">
                    <span class="material-symbols-outlined" style="font-size:15px;color:#3b82f6">payments</span>
                    <span>${escaparHtml(c.precio)}</span>
                </div>
                ${c.notas ? `<div class="cita-detail"><span class="material-symbols-outlined" style="font-size:15px;color:#3b82f6">notes</span><span>${escaparHtml(c.notas)}</span></div>` : ""}
            </div>
            <div class="cita-footer">${actionsHtml}</div>
        </div>`;
    }).join("");
}

async function cancelarCita(id) {
    const cita = citasCache.find(c => Number(c.id) === Number(id));
    if (!cita) return;

    if (cita.estado === "Cancelada") {
        mostrarToast("Esta cita ya se encuentra cancelada", "info");
        return;
    }
    if (cita.estado === "Completada") {
        mostrarToast("No es posible cancelar una cita ya completada", "error");
        return;
    }
    if (!confirm("¿Deseas cancelar esta cita de lavado?")) return;

    try {
        await apiFetch(`/citas/${id}/cancelar`, { method: "PATCH" });
        await cargarCitasDesdeAPI();
        removerDelCarrito(id);
        cerrarPasarela();
        renderCitas();
        if (esAdmin) renderAdminCitas();
        mostrarToast("Tu cita ha sido cancelada exitosamente", "warning");
    } catch (err) {
        mostrarToast(err.message, "error");
    }
}

async function eliminarCita(id) {
    if (!esUsuarioAdmin()) {
        mostrarToast("Solo el administrador puede eliminar citas permanentemente", "error");
        return;
    }
    if (!confirm("¿Estás seguro de eliminar esta cita?")) return;

    try {
        await apiFetch(`/citas/${id}`, { method: "DELETE" });
        await cargarCitasDesdeAPI();
        removerDelCarrito(id);
        cerrarPasarela();
        renderCitas();
        renderAdminCitas();
        mostrarToast("Cita eliminada", "warning");
    } catch (err) {
        mostrarToast(err.message, "error");
    }
}

async function limpiarCitas() {
    if (!esAdmin) return;
    if (!confirm("¿Estás seguro de eliminar TODO el historial de citas?")) return;

    try {
        await apiFetch("/citas", { method: "DELETE" });
        citasCache = [];
        saveCarrito([]);
        cerrarPasarela();
        renderCitas();
        renderAdminCitas();
        actualizarResumenInicio();
        mostrarToast("Historial limpiado", "warning");
    } catch (err) {
        mostrarToast(err.message, "error");
    }
}

function abrirModalEditarCita(id) {
    const cita = citasCache.find(c => Number(c.id) === Number(id));
    if (!cita) return;

    const servicioObj = servicios.find(s => s.id === cita.servicio_slug || s.nombre === cita.servicio);
    const selectServicio = document.getElementById("edit-cita-servicio");
    if (servicioObj && selectServicio) {
        selectServicio.value = servicioObj.id;
    }

    document.getElementById("edit-cita-id").value = cita.id;
    document.getElementById("edit-cita-fecha").value = cita.fecha || "";
    document.getElementById("edit-cita-hora").value = cita.hora || "09:00";
    document.getElementById("edit-cita-vehiculo").value = cita.vehiculo || "";
    document.getElementById("edit-cita-notas").value = cita.notas || "";

    const selectEstado = document.getElementById("edit-cita-estado");
    if (selectEstado) {
        selectEstado.value = cita.estado || "Pendiente";
        selectEstado.disabled = !esUsuarioAdmin();
    }

    document.getElementById("modal-editar-cita").classList.add("active");
}

function cerrarModalEditarCita() {
    document.getElementById("modal-editar-cita").classList.remove("active");
}

async function guardarEdicionCita(e) {
    e.preventDefault();
    const id = parseInt(document.getElementById("edit-cita-id").value, 10);
    const servicioId = document.getElementById("edit-cita-servicio").value;
    const servicioObj = servicios.find(s => s.id === servicioId) || servicios[0];

    const payload = {
        servicio: servicioObj.nombre,
        servicio_slug: servicioObj.id,
        precio: servicioObj.precio,
        duracion: servicioObj.duracion,
        fecha: document.getElementById("edit-cita-fecha").value,
        hora: document.getElementById("edit-cita-hora").value,
        vehiculo: document.getElementById("edit-cita-vehiculo").value.trim(),
        notas: document.getElementById("edit-cita-notas").value.trim(),
    };
    if (esUsuarioAdmin()) {
        payload.estado = document.getElementById("edit-cita-estado").value;
    }

    try {
        await apiFetch(`/citas/${id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
        });
        await cargarCitasDesdeAPI();
        renderCitas();
        if (esAdmin) renderAdminCitas();
        cerrarModalEditarCita();
        mostrarToast("Cita actualizada con éxito!", "success");
    } catch (err) {
        mostrarToast(err.message, "error");
    }
}

async function agendarCita(e) {
    e.preventDefault();
    const form = e.target;

    const usuarioCita = (form.querySelector("#cita-usuario")?.value || currentUser).trim();
    const servicioId = form.querySelector("#cita-servicio").value;
    const servicioObj = servicios.find(s => s.id === servicioId) || servicios[0];
    const fecha = form.querySelector("#cita-fecha").value;
    const hora = form.querySelector("#cita-hora").value;
    const vehiculo = form.querySelector("#cita-vehiculo").value.trim();
    const notas = form.querySelector("#cita-notas").value.trim();

    if (!vehiculo) {
        mostrarToast("Por favor ingresa la placa del vehículo", "error");
        return;
    }

    try {
        const data = await apiFetch("/citas", {
            method: "POST",
            body: JSON.stringify({
                usuario: usuarioCita || currentUser,
                servicio: servicioObj.nombre,
                servicio_slug: servicioObj.id,
                precio: servicioObj.precio,
                duracion: servicioObj.duracion,
                fecha,
                hora,
                vehiculo,
                notas,
            }),
        });

        const nuevaCita = data.cita;
        await cargarCitasDesdeAPI();
        agregarAlCarrito({
            id: nuevaCita.id,
            nombre: servicioObj.nombre,
            precio: servicioObj.precio,
        });
        form.reset();
        prepararFormularioCita();
        setFechaMinima();
        renderCitas();
        mostrarToast("Cita agendada con éxito. Completa tu pago.", "success");
        abrirPasarela(servicioObj.nombre, servicioObj.precio);
    } catch (err) {
        mostrarToast(err.message, "error");
    }
}

function setFechaMinima() {
    const hoy = new Date().toISOString().split("T")[0];
    const inputFecha = document.getElementById("cita-fecha");
    if (inputFecha) inputFecha.min = hoy;
}

// MoDULO: GESTIoN DE PROMOCIONES (SQLite API)
function getPromociones() {
    return promocionesCache;
}

async function cargarPromocionesDesdeAPI() {
    try {
        const data = await apiFetch("/promociones");
        promocionesCache = Array.isArray(data.promociones) ? data.promociones : [];
    } catch (err) {
        console.error("Error cargando promociones:", err);
    }
    return promocionesCache;
}

function initPromociones() {
    const btnNueva = document.getElementById("btn-nueva-promo");
    const subtitulo = document.getElementById("subtitulo-promociones");

    if (btnNueva) {
        btnNueva.classList.toggle("hidden", !esAdmin);
    }
    if (subtitulo) {
        subtitulo.textContent = esAdmin
            ? "Crea, edita y administra las ofertas para tus clientes."
            : "Consulta y copia tus cupones activos para ahorrar en tu próxima cita.";
    }

    cargarPromocionesDesdeAPI().then(() => renderPromociones());
}

function renderPromociones() {
    const container = document.getElementById("grid-promos");
    if (!container) return;
    let promos = getPromociones();

    if (!esAdmin) {
        promos = promos.filter(p => p.activa);
    }

    if (promos.length === 0) {
        container.innerHTML = `
            <div class="empty-state col-span-full">
                <span class="material-symbols-outlined empty-icon">local_offer</span>
                <p class="empty-title">Sin promociones disponibles</p>
                <p class="empty-sub">${esAdmin ? "Crea una nueva promoción con el botón superior." : "Vuelve pronto para descubrir nuevas ofertas."}</p>
            </div>`;
        return;
    }

    container.innerHTML = promos.map(p => {
        const promoId = Number(p.id);
        const cuponSafe = escaparHtml(p.cupon);
        const colorSafe = ["promo-blue", "promo-purple", "promo-green", "promo-orange"].includes(p.color) ? p.color : "promo-blue";

        const adminTopBar = esAdmin ? `
            <div class="flex justify-between items-start mb-2">
                <span class="badge ${p.activa ? "badge-completada" : "badge-cancelada"} text-[10px]">
                    ${p.activa ? "Activa" : "Inactiva"}
                </span>
                <div class="flex gap-1">
                    <button class="bg-white/20 hover:bg-white/40 p-1.5 rounded-lg transition" onclick="togglePromoStatus(${promoId})" title="${p.activa ? "Desactivar" : "Activar"}">
                        <span class="material-symbols-outlined text-sm text-white">${p.activa ? "visibility_off" : "visibility"}</span>
                    </button>
                    <button class="bg-white/20 hover:bg-white/40 p-1.5 rounded-lg transition" onclick="abrirModalPromo(${promoId})" title="Editar">
                        <span class="material-symbols-outlined text-sm text-white">edit</span>
                    </button>
                    <button class="bg-red-500/80 hover:bg-red-500 p-1.5 rounded-lg transition" onclick="eliminarPromo(${promoId})" title="Eliminar">
                        <span class="material-symbols-outlined text-sm text-white">delete</span>
                    </button>
                </div>
            </div>
        ` : `
            <div class="flex justify-between items-start mb-2">
                <span class="badge badge-completada text-[10px]">Activa</span>
                <button class="text-[11px] font-bold bg-white/20 hover:bg-white/30 text-white px-2.5 py-1 rounded-lg transition" onclick="usarPromo('${cuponSafe}')">
                    Usar en cita
                </button>
            </div>
        `;

        return `
        <div class="promo-card ${colorSafe} animate-in ${esAdmin && !p.activa ? "opacity-60 grayscale" : ""}">
            ${adminTopBar}
            <div class="promo-icon-wrap">
                <span class="material-symbols-outlined promo-main-icon">${escaparHtml(p.icono)}</span>
                <div class="promo-descuento">${escaparHtml(p.descuento)} OFF</div>
            </div>
            <h3 class="promo-titulo mt-2">${escaparHtml(p.titulo)}</h3>
            <p class="promo-desc mb-4">${escaparHtml(p.descripcion)}</p>

            <div class="promo-cupon-row mt-auto">
                <span class="promo-cupon-label">CUPÓN:</span>
                <span class="promo-cupon-code" id="cupon-${promoId}">${cuponSafe}</span>
                <button class="btn-copiar" onclick="copiarCupon('${cuponSafe}', ${promoId})" title="Copiar cupón">
                    <span class="material-symbols-outlined" style="font-size:15px">content_copy</span>
                </button>
            </div>
        </div>`;
    }).join("");
}

async function eliminarPromo(id) {
    if (!esAdmin) return;
    if (!confirm("¿Estás seguro de eliminar esta promoción?")) return;
    try {
        await apiFetch(`/promociones/${id}`, { method: "DELETE" });
        await cargarPromocionesDesdeAPI();
        renderPromociones();
        mostrarToast("Promoción eliminada", "warning");
    } catch (err) {
        mostrarToast(err.message, "error");
    }
}

async function togglePromoStatus(id) {
    if (!esAdmin) return;
    const promo = promocionesCache.find(p => Number(p.id) === Number(id));
    if (!promo) return;

    try {
        await apiFetch(`/promociones/${id}`, {
            method: "PUT",
            body: JSON.stringify({ activa: !promo.activa }),
        });
        await cargarPromocionesDesdeAPI();
        renderPromociones();
        mostrarToast(!promo.activa ? "Promoción activada" : "Promoción desactivada", "info");
    } catch (err) {
        mostrarToast(err.message, "error");
    }
}

function abrirModalPromo(id = null) {
    if (!esAdmin) return;
    const modal = document.getElementById("modal-promocion");
    const form = document.getElementById("form-promocion");
    form.reset();

    if (id) {
        const p = promocionesCache.find(x => Number(x.id) === Number(id));
        if (!p) return;
        document.getElementById("promo-id").value = p.id;
        document.getElementById("promo-titulo").value = p.titulo;
        document.getElementById("promo-desc").value = p.descripcion;
        document.getElementById("promo-descuento").value = p.descuento.replace("OFF", "").trim();
        document.getElementById("promo-cupon").value = p.cupon;
        document.getElementById("promo-color").value = p.color;
        document.getElementById("promo-icono").value = p.icono;
        document.getElementById("promo-estado").value = p.activa ? "true" : "false";
    } else {
        document.getElementById("promo-id").value = "";
        document.getElementById("promo-estado").value = "true";
    }

    modal.classList.add("active");
}

function cerrarModalPromo() {
    document.getElementById("modal-promocion").classList.remove("active");
}

async function guardarPromocion(e) {
    e.preventDefault();
    if (!esAdmin) return;

    const id = document.getElementById("promo-id").value;
    const titulo = document.getElementById("promo-titulo").value.trim();
    const descripcion = document.getElementById("promo-desc").value.trim();
    let descuento = document.getElementById("promo-descuento").value.trim();
    if (!descuento.includes("%") && !descuento.includes("$")) descuento += "%";

    const cupon = document.getElementById("promo-cupon").value.trim().toUpperCase();
    const color = document.getElementById("promo-color").value;
    const icono = document.getElementById("promo-icono").value;
    const activa = document.getElementById("promo-estado").value === "true";

    try {
        if (id) {
            await apiFetch(`/promociones/${id}`, {
                method: "PUT",
                body: JSON.stringify({ titulo, descripcion, descuento, cupon, color, icono, activa }),
            });
            mostrarToast("Promoción actualizada", "success");
        } else {
            await apiFetch("/promociones", {
                method: "POST",
                body: JSON.stringify({ titulo, descripcion, descuento, cupon, color, icono, activa }),
            });
            mostrarToast("Promoción creada", "success");
        }
        await cargarPromocionesDesdeAPI();
        cerrarModalPromo();
        renderPromociones();
    } catch (err) {
        mostrarToast(err.message, "error");
    }
}

function copiarCupon(cupon, id) {
    navigator.clipboard.writeText(cupon).then(() => {
        const el = document.getElementById(`cupon-${id}`);
        if (el) {
            el.textContent = "Copiado!";
            el.style.color = "#22c55e";
            setTimeout(() => { el.textContent = cupon; el.style.color = ""; }, 2000);
        }
        mostrarToast(`Cupón ${cupon} copiado al portapapeles`, "success");
    }).catch(() => {
        mostrarToast(`Cupón: ${cupon}`, "info");
    });
}

function usarPromo(cupon) {
    showView("vista-citas");
    const notasEl = document.getElementById("cita-notas");
    if (notasEl && !notasEl.value.includes(cupon)) {
        notasEl.value = notasEl.value.trim()
            ? `${notasEl.value.trim()} — Cupón: ${cupon}`
            : `Cupón aplicado: ${cupon}`;
    }
    mostrarToast(`Cupón ${cupon} listo en tu cita`, "info");
}

// MoDULO: GESTIoN DE MI PERFIL Y VEHiCULOS (SQLite API)
function getVehiculos() {
    return vehiculosCache;
}

async function cargarVehiculosDesdeAPI() {
    try {
        const data = await apiFetch("/vehiculos");
        vehiculosCache = Array.isArray(data.vehiculos) ? data.vehiculos : [];
        actualizarResumenInicio();
        actualizarSugerenciasVehiculos();
    } catch (err) {
        console.error("Error cargando vehículos:", err);
    }
    return vehiculosCache;
}

function getPerfil() {
    const guardados = JSON.parse(localStorage.getItem("perfil_fw") || "null");
    const rolEtiqueta = esAdmin ? "Administrador" : "Cliente";
    const correoBase = sesionActual.email || (esAdmin ? "admin@flashwash.com" : "cliente@flashwash.com");

    if (guardados && guardados.nombre && guardados.nombre === currentUser) {
        return {
            ...guardados,
            email: guardados.email || correoBase,
            membresia: rolEtiqueta,
        };
    }

    return {
        nombre: currentUser,
        email: correoBase,
        telefono: "+57 300 000 0000",
        direccion: "Bogotá, Colombia",
        membresia: rolEtiqueta,
    };
}

function savePerfil(p) {
    localStorage.setItem("perfil_fw", JSON.stringify(p));
}

function cargarPerfil() {
    const perfil = getPerfil();
    const citas = getCitas();
    const vehiculos = getVehiculos();

    document.getElementById("perfil-nombre").value    = perfil.nombre    || "";
    document.getElementById("perfil-email").value     = perfil.email     || "";
    document.getElementById("perfil-telefono").value  = perfil.telefono  || "";
    document.getElementById("perfil-direccion").value = perfil.direccion || "";
    document.getElementById("perfil-membresia").textContent  = perfil.membresia || (esAdmin ? "Administrador" : "Cliente");
    document.getElementById("perfil-avatar-inicial").textContent = (perfil.nombre || "U")[0].toUpperCase();
    document.getElementById("perfil-header-nombre").textContent  = perfil.nombre || "Usuario";
    document.getElementById("perfil-header-email").textContent   = perfil.email  || "";

    const statCitas = document.getElementById("perfil-stat-citas");
    const statVehiculos = document.getElementById("perfil-stat-vehiculos");
    if (statCitas) statCitas.textContent = citas.length;
    if (statVehiculos) statVehiculos.textContent = vehiculos.length;

    renderVehiculos();
}

function guardarPerfil(e) {
    e.preventDefault();
    const nombreLimpio = document.getElementById("perfil-nombre").value.trim() || currentUser;
    const emailLimpio = document.getElementById("perfil-email").value.trim();

    const perfil = {
        nombre:    nombreLimpio,
        email:     emailLimpio,
        telefono:  document.getElementById("perfil-telefono").value.trim(),
        direccion: document.getElementById("perfil-direccion").value.trim(),
        membresia: esAdmin ? "Administrador" : "Cliente",
    };

    savePerfil(perfil);
    localStorage.setItem("usuario", nombreLimpio);
    if (emailLimpio) localStorage.setItem("correo", emailLimpio);

    const usuarioEl = document.getElementById("usuario-header");
    if (usuarioEl) usuarioEl.textContent = nombreLimpio;

    document.getElementById("perfil-avatar-inicial").textContent = nombreLimpio[0].toUpperCase();
    document.getElementById("perfil-header-nombre").textContent  = nombreLimpio;
    document.getElementById("perfil-header-email").textContent   = emailLimpio;
    mostrarToast("Perfil actualizado correctamente", "success");
}

function renderVehiculos() {
    const vehiculos = getVehiculos();
    const container = document.getElementById("lista-vehiculos");
    if (!container) return;

    if (vehiculos.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <span class="material-symbols-outlined empty-icon">no_crash</span>
                <p class="empty-title">Sin vehículos registrados</p>
                <p class="empty-sub">Agrega tu primer vehículo para agilizar las citas.</p>
            </div>`;
        return;
    }

    const tipoIcono = {
        "Sedán": "directions_car",
        "SUV": "directions_car",
        "Camioneta": "local_shipping",
        "Motocicleta": "two_wheeler",
        "Moto": "two_wheeler",
        "Otro": "garage"
    };

    container.innerHTML = vehiculos.map(v => `
        <div class="vehiculo-card animate-in">
            <div class="vehiculo-icon-wrap">
                <span class="material-symbols-outlined" style="font-size:26px">${tipoIcono[v.tipo] || "directions_car"}</span>
            </div>
            <div class="vehiculo-info">
                <p class="vehiculo-nombre">${escaparHtml(v.marca)} ${escaparHtml(v.modelo)}</p>
                <div class="vehiculo-detalles">
                    <span class="vehiculo-placa">${escaparHtml(v.placa)}</span>
                    <span class="vehiculo-tag">${escaparHtml(v.tipo)}</span>
                    ${v.color ? `<span class="vehiculo-tag" style="background:#f0fdf4;color:#16a34a">${escaparHtml(v.color)}</span>` : ""}
                </div>
            </div>
            <button class="btn-eliminar-vehiculo" onclick="eliminarVehiculo(${Number(v.id)})" title="Eliminar">
                <span class="material-symbols-outlined" style="font-size:17px">delete</span>
            </button>
        </div>
    `).join("");
}

async function agregarVehiculo(e) {
    e.preventDefault();
    const form  = e.target;
    const marca  = form.querySelector("#v-marca").value.trim();
    const modelo = form.querySelector("#v-modelo").value.trim();
    const placa  = form.querySelector("#v-placa").value.trim().toUpperCase();
    const tipo   = form.querySelector("#v-tipo").value;
    const color  = form.querySelector("#v-color").value.trim();

    if (!marca || !modelo || !placa) {
        mostrarToast("Completa todos los campos del vehículo", "error");
        return;
    }

    try {
        await apiFetch("/vehiculos", {
            method: "POST",
            body: JSON.stringify({ marca, modelo, placa, tipo, color }),
        });
        await cargarVehiculosDesdeAPI();
        form.reset();
        renderVehiculos();
        cargarPerfil();
        mostrarToast("Vehículo agregado correctamente", "success");
        document.getElementById("modal-vehiculo").classList.remove("active");
    } catch (err) {
        mostrarToast(err.message, "error");
    }
}

async function eliminarVehiculo(id) {
    try {
        await apiFetch(`/vehiculos/${id}`, { method: "DELETE" });
        await cargarVehiculosDesdeAPI();
        renderVehiculos();
        cargarPerfil();
        mostrarToast("Vehículo eliminado", "warning");
    } catch (err) {
        mostrarToast(err.message, "error");
    }
}

function abrirModalVehiculo() {
    document.getElementById("modal-vehiculo").classList.add("active");
}

function cerrarModalVehiculo() {
    document.getElementById("modal-vehiculo").classList.remove("active");
}

// SISTEMA DE NOTIFICACIONES TOAST
function mostrarToast(mensaje, tipo = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = `toast toast-${tipo}`;
    const iconos = { success: "check_circle", error: "error", warning: "warning", info: "info" };
    toast.innerHTML = `
        <span class="material-symbols-outlined" style="font-size:17px">${iconos[tipo] || "info"}</span>
        <span>${escaparHtml(mensaje)}</span>`;
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("visible"));
    setTimeout(() => {
        toast.classList.remove("visible");
        setTimeout(() => toast.remove(), 400);
    }, 3500);
}

// RESUMEN DE INICIO Y CIERRE DE SESIoN
function actualizarResumenInicio() {
    const citasVisibles = getCitas();
    const vehiculos = getVehiculos();
    const adminActivo = esUsuarioAdmin();

    const elCitas = document.getElementById("inicio-total-citas");
    const elVehiculos = document.getElementById("inicio-total-vehiculos");
    const elRol = document.getElementById("inicio-rol-texto");

    if (elCitas) elCitas.textContent = citasVisibles.length;
    if (elVehiculos) elVehiculos.textContent = vehiculos.length;
    if (elRol) {
        elRol.textContent = adminActivo ? "Administrador Flashwash" : "Cliente Flashwash";
    }
}

window.cerrarSesion = function () {
    localStorage.removeItem("usuario");
    localStorage.removeItem("rol");
    localStorage.removeItem("correo");
    localStorage.removeItem("token");
    localStorage.removeItem("usuarioActivo");
    window.location.href = "index.html";
};

// PANEL ADMIN, PERMISOS Y PERSONAL
const PERSONAL_DISPONIBLE = [
    "Sin asignar",
    "Carlos Méndez",
    "Diana Rojas",
    "Andrés Castro",
    "Valentina Gómez"
];

function aplicarPermisosAdmin() {
    const rolEl = document.getElementById("rol-header");
    if (rolEl) rolEl.textContent = esUsuarioAdmin() ? "Administrador" : "Cliente";

    const btnAdmin = document.getElementById("nav-btn-admin");
    const btnAdminMobile = document.getElementById("nav-btn-admin-mobile");

    [btnAdmin, btnAdminMobile].forEach(btn => {
        if (!btn) return;
        btn.classList.toggle("hidden", !esUsuarioAdmin());
    });

    if (!esUsuarioAdmin()) {
        const vistaAdmin = document.getElementById("vista-admin");
        if (vistaAdmin && vistaAdmin.classList.contains("active")) {
            showView("vista-inicio");
        }
    }
}

function renderAdminCitas() {
    const tbody = document.getElementById("admin-citas-tbody");
    const filtro = document.getElementById("admin-filtro-estado")?.value || "todas";
    if (!tbody) return;

    const citas = getCitas().filter(c => filtro === "todas" || c.estado === filtro);

    if (citas.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="py-6 text-center text-gray-400">
                    No hay citas registradas para este filtro.
                </td>
            </tr>`;
        return;
    }

    tbody.innerHTML = citas.map(cita => {
        const opciones = PERSONAL_DISPONIBLE.map(persona => {
            const selected = (cita.personal || "Sin asignar") === persona ? "selected" : "";
            return `<option value="${escaparHtml(persona)}" ${selected}>${escaparHtml(persona)}</option>`;
        }).join("");

        return `
            <tr class="hover:bg-gray-50 transition">
                <td class="py-3 px-4">
                    <div class="font-bold text-gray-800">${escaparHtml(cita.servicio || "Servicio")}</div>
                    <div class="text-[11px] text-gray-500">${escaparHtml(cita.usuario || "Cliente")} • ${escaparHtml(cita.vehiculo || "Vehículo")}</div>
                </td>
                <td class="py-3 px-4 text-gray-600">
                    <div>${escaparHtml(cita.fecha || "-")}</div>
                    <div class="text-[11px] text-gray-400">${escaparHtml(cita.hora || "")}</div>
                </td>
                <td class="py-3 px-4">
                    <select onchange="asignarPersonalAdmin(${Number(cita.id)}, this.value)" class="bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-gray-700">
                        ${opciones}
                    </select>
                </td>
                <td class="py-3 px-4">
                    <span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-600">
                        ${escaparHtml(cita.estado || "Pendiente")}
                    </span>
                </td>
                <td class="py-3 px-4 text-right">
                    <button type="button" onclick="abrirModalModificarCitaAdmin(${Number(cita.id)})" class="bg-blue-600 hover:bg-blue-700 text-white font-bold px-3 py-1.5 rounded-lg text-xs transition">
                        Modificar
                    </button>
                </td>
            </tr>`;
    }).join("");
}

async function asignarPersonalAdmin(citaId, nuevoPersonal) {
    try {
        await apiFetch(`/citas/${citaId}`, {
            method: "PUT",
            body: JSON.stringify({ personal: nuevoPersonal }),
        });
        await cargarCitasDesdeAPI();
        renderAdminCitas();
        mostrarToast(`Personal asignado: ${nuevoPersonal}`, "info");
    } catch (err) {
        mostrarToast(err.message, "error");
    }
}

function abrirModalModificarCitaAdmin(citaId) {
    abrirModalEditarCita(citaId);
}

// PASARELA DE PAGOS Y CARRITO
function getCarrito() {
    return JSON.parse(localStorage.getItem("carrito_fw") || "[]");
}

function saveCarrito(items) {
    localStorage.setItem("carrito_fw", JSON.stringify(items));
    actualizarBadgeCarrito();
}

function parsePrecio(precioStr) {
    const limpio = String(precioStr || "0").replace(/[^\d]/g, "");
    return Number(limpio) || 0;
}

function formatPrecio(valor) {
    return "$" + Number(valor || 0).toLocaleString("es-CO");
}

function actualizarBadgeCarrito() {
    const badge = document.getElementById("carrito-badge");
    if (!badge) return;
    const totalItems = getCarrito().length;
    badge.textContent = totalItems;
    badge.classList.toggle("hidden", totalItems === 0);
    badge.classList.toggle("flex", totalItems > 0);
}

function agregarAlCarrito(item) {
    const carrito = getCarrito();
    carrito.push(item);
    saveCarrito(carrito);
}

function removerDelCarrito(citaId) {
    let carrito = getCarrito();
    const longitudAntes = carrito.length;
    carrito = carrito.filter(item => String(item.id) !== String(citaId));
    if (carrito.length !== longitudAntes) {
        saveCarrito(carrito);
    }
}

function sincronizarCarritoConCitas() {
    const citas = getCitas();
    let carrito = getCarrito();
    const longitudAntes = carrito.length;
    carrito = carrito.filter(item => {
        if (item.id) {
            const cita = citas.find(c => String(c.id) === String(item.id));
            if (!cita) return false;
            if (cita.estado === "Cancelada" || cita.estado === "Completada" || cita.pagado) return false;
        }
        return true;
    });
    if (carrito.length !== longitudAntes) {
        saveCarrito(carrito);
    } else {
        actualizarBadgeCarrito();
    }
}

function abrirCarritoHeader() {
    const carrito = getCarrito();
    if (carrito.length === 0) {
        mostrarToast("Tu carrito está vacío. Agenda una cita para continuar.", "info");
        return;
    }
    if (carrito.length === 1) {
        abrirPasarela(carrito[0].nombre, carrito[0].precio);
        return;
    }
    const ultimo = carrito[carrito.length - 1];
    const total = carrito.reduce((sum, item) => sum + parsePrecio(item.precio), 0);
    abrirPasarela(`${ultimo.nombre} (+${carrito.length - 1} más)`, formatPrecio(total));
}

function abrirPasarela(nombreServicio, precioServicio) {
    document.getElementById("carrito-servicio-nombre").innerText = nombreServicio;
    document.getElementById("carrito-servicio-precio").innerText = precioServicio;
    document.getElementById("carrito-total").innerText = precioServicio;

    document.getElementById("paso-carrito").classList.remove("hidden");
    document.getElementById("paso-metodos-pago").classList.add("hidden");
    document.getElementById("paso-cargando").classList.add("hidden");
    document.getElementById("btn-cerrar-pasarela").style.display = "flex";
    seleccionarMetodo("tarjeta");

    document.getElementById("modal-pasarela").classList.add("active");
}

function cerrarPasarela() {
    document.getElementById("modal-pasarela").classList.remove("active");
}

function irAMetodosPago() {
    document.getElementById("paso-carrito").classList.add("hidden");
    document.getElementById("paso-metodos-pago").classList.remove("hidden");
}

function volverAlCarrito() {
    document.getElementById("paso-metodos-pago").classList.add("hidden");
    document.getElementById("paso-carrito").classList.remove("hidden");
}

function seleccionarMetodo(metodo) {
    metodoPagoActual = metodo;
    document.querySelectorAll(".metodo-tab").forEach(tab => tab.classList.remove("active"));
    document.getElementById(`tab-${metodo}`).classList.add("active");

    ["tarjeta", "pse", "nequi"].forEach(m => {
        const contenedor = document.getElementById(`campos-${m}`);
        if (!contenedor) return;
        const esActivo = m === metodo;
        contenedor.classList.toggle("hidden", !esActivo);
        contenedor.querySelectorAll("input, select").forEach(el => {
            el.required = esActivo;
        });
    });
}

async function procesarPagoSimulado(e) {
    e.preventDefault();

    document.getElementById("paso-metodos-pago").classList.add("hidden");
    document.getElementById("btn-cerrar-pasarela").style.display = "none";
    document.getElementById("paso-cargando").classList.remove("hidden");

    const carrito = getCarrito();
    const citaIds = carrito.map(item => item.id).filter(Boolean);
    const montoTotal = document.getElementById("carrito-total")?.innerText || "$0";

    try {
        await apiFetch("/pagos", {
            method: "POST",
            body: JSON.stringify({
                citaIds,
                metodo_pago: metodoPagoActual,
                montoTotal,
            }),
        });
        saveCarrito([]);
        await cargarCitasDesdeAPI();
        renderCitas();
        if (esAdmin) renderAdminCitas();

        const formPago = document.getElementById("form-pago");
        if (formPago) formPago.reset();
        cerrarPasarela();
        mostrarToast("¡Pago procesado y guardado con éxito!", "success");
    } catch (err) {
        cerrarPasarela();
        mostrarToast(err.message || "Error al procesar el pago", "error");
    }
}

// INICIALIZACIoN DE LA APLICACIoN AL CARGAR EL DOM
document.addEventListener("DOMContentLoaded", async () => {
    const usuarioEl = document.getElementById("usuario-header");
    if (usuarioEl) usuarioEl.textContent = currentUser;

    aplicarPermisosAdmin();
    prepararFormularioCita();
    setFechaMinima();
    showView("vista-inicio");

    // Cargar datos iniciales desde SQLite
    await Promise.all([
        cargarCitasDesdeAPI(),
        cargarVehiculosDesdeAPI(),
        cargarPromocionesDesdeAPI()
    ]);

    const citaForm = document.getElementById("form-cita");
    if (citaForm) citaForm.addEventListener("submit", agendarCita);

    const perfilForm = document.getElementById("form-perfil");
    if (perfilForm) perfilForm.addEventListener("submit", guardarPerfil);

    const vehiculoForm = document.getElementById("form-vehiculo");
    if (vehiculoForm) vehiculoForm.addEventListener("submit", agregarVehiculo);

    const formEditarCita = document.getElementById("form-editar-cita");
    if (formEditarCita) formEditarCita.addEventListener("submit", guardarEdicionCita);

    const formPromocion = document.getElementById("form-promocion");
    if (formPromocion) formPromocion.addEventListener("submit", guardarPromocion);

    const modalVehiculo = document.getElementById("modal-vehiculo");
    if (modalVehiculo) modalVehiculo.addEventListener("click", e => { if (e.target === modalVehiculo) cerrarModalVehiculo(); });

    const modalEditarCita = document.getElementById("modal-editar-cita");
    if (modalEditarCita) modalEditarCita.addEventListener("click", e => { if (e.target === modalEditarCita) cerrarModalEditarCita(); });

    const modalPromocion = document.getElementById("modal-promocion");
    if (modalPromocion) modalPromocion.addEventListener("click", e => { if (e.target === modalPromocion) cerrarModalPromo(); });
});
