
document.addEventListener("DOMContentLoaded", () => {
    
    // 1. Proteger la ruta: Si ya hay sesion, saltar directo al dashboard
    if (localStorage.getItem("usuario") && window.location.pathname.includes("index.html")) {
        window.location.href = "dashboard.html";
    }

    const loginForm = document.getElementById("loginForm");
    const mensajeError = document.getElementById("mensaje");

    // 2. Logica de Inicio de Sesion contra el Backend (SQLite)
    if (loginForm) {
        loginForm.addEventListener("submit", async function (e) {
            e.preventDefault();

            const correo = document.getElementById("correo").value.trim();
            const password = document.getElementById("password").value;

            if (!correo || !password) {
                if (mensajeError) {
                    mensajeError.innerText = "Por favor, ingresa un correo y contraseña válidos.";
                }
                return;
            }

            try {
                const response = await fetch("http://localhost:3000/api/auth/login", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        email: correo,
                        password: password
                    })
                });

                const data = await response.json();

                if (response.ok) {
                    if (mensajeError) mensajeError.innerText = "";

                    const usuarioData = data.usuario || data.user || data;
                    const nombreUsuario = usuarioData.nombre || correo;
                    const correoUsuario = String(usuarioData.email || usuarioData.correo || correo || "").trim().toLowerCase();
                    const rolUsuario = usuarioData.rol || (correoUsuario === "admin@flashwash.com" ? "administrador" : "cliente");

                    localStorage.setItem("usuario", nombreUsuario);
                    localStorage.setItem("rol", rolUsuario);
                    localStorage.setItem("correo", correoUsuario);
                    if (data.token) {
                        localStorage.setItem("token", data.token);
                    }

                    window.location.href = "dashboard.html";
                } else {
                    if (mensajeError) {
                        mensajeError.innerText = data.error || data.mensaje || "Correo o contraseña incorrectos.";
                    }
                }
            } catch (error) {
                console.error("Error al iniciar sesión:", error);
                if (mensajeError) {
                    mensajeError.innerText = "No se pudo conectar con el servidor. Verifica que esté encendido.";
                }
            }
        });
    }
    const modalRecuperar = document.getElementById("modal-recuperar-password");
    const btnAbrirRecuperar = document.getElementById("btn-abrir-recuperar");
    const btnCerrarRecuperar = document.getElementById("btn-cerrar-recuperar");
    const btnVolverPaso1 = document.getElementById("btn-volver-paso-1");
    const formSolicitarCodigo = document.getElementById("form-solicitar-codigo");
    const formRestablecerPassword = document.getElementById("form-restablecer-password");
    const recuperarMensaje = document.getElementById("recuperar-mensaje");
    const recuperarSubtitulo = document.getElementById("recuperar-subtitulo");
    let correoRecuperacionActivo = "";

    function mostrarMensajeRecuperar(texto, tipo = "error", previewUrl = null) {
        if (!recuperarMensaje) return;
        recuperarMensaje.classList.remove("hidden", "bg-red-50", "text-red-600", "bg-green-50", "text-green-700");
        if (tipo === "success") {
            recuperarMensaje.classList.add("bg-green-50", "text-green-700");
        } else {
            recuperarMensaje.classList.add("bg-red-50", "text-red-600");
        }
        recuperarMensaje.textContent = texto;
        if (previewUrl) {
            const link = document.createElement("a");
            link.href = previewUrl;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.className = "block underline font-bold mt-1";
            link.textContent = "Ver correo de prueba (Ethereal)";
            recuperarMensaje.appendChild(link);
        }
    }

    function mostrarPasoRecuperar(paso) {
        if (!formSolicitarCodigo || !formRestablecerPassword) return;
        if (paso === 1) {
            formSolicitarCodigo.classList.remove("hidden");
            formRestablecerPassword.classList.add("hidden");
            if (recuperarSubtitulo) {
                recuperarSubtitulo.textContent = "Ingresa tu correo electrónico para enviarte un código de verificación de 6 dígitos.";
            }
        } else {
            formSolicitarCodigo.classList.add("hidden");
            formRestablecerPassword.classList.remove("hidden");
            if (recuperarSubtitulo) {
                recuperarSubtitulo.textContent = `Ingresa el código de 6 dígitos enviado a ${correoRecuperacionActivo} y tu nueva contraseña.`;
            }
        }
    }

    function abrirModalRecuperar() {
        if (!modalRecuperar) return;
        if (recuperarMensaje) recuperarMensaje.classList.add("hidden");
        if (formSolicitarCodigo) formSolicitarCodigo.reset();
        if (formRestablecerPassword) formRestablecerPassword.reset();

        const correoLogin = document.getElementById("correo")?.value.trim() || "";
        const inputCorreoRec = document.getElementById("recuperar-correo");
        if (inputCorreoRec && correoLogin) {
            inputCorreoRec.value = correoLogin;
        }

        mostrarPasoRecuperar(1);
        modalRecuperar.classList.remove("hidden");
        modalRecuperar.classList.add("flex");
    }

    function cerrarModalRecuperar() {
        if (!modalRecuperar) return;
        modalRecuperar.classList.add("hidden");
        modalRecuperar.classList.remove("flex");
    }

    if (btnAbrirRecuperar) btnAbrirRecuperar.addEventListener("click", abrirModalRecuperar);
    if (btnCerrarRecuperar) btnCerrarRecuperar.addEventListener("click", cerrarModalRecuperar);
    if (btnVolverPaso1) {
        btnVolverPaso1.addEventListener("click", () => {
            if (recuperarMensaje) recuperarMensaje.classList.add("hidden");
            mostrarPasoRecuperar(1);
        });
    }
    if (modalRecuperar) {
        modalRecuperar.addEventListener("click", (e) => {
            if (e.target === modalRecuperar) cerrarModalRecuperar();
        });
    }

    if (formSolicitarCodigo) {
        formSolicitarCodigo.addEventListener("submit", async (e) => {
            e.preventDefault();
            const correoInput = document.getElementById("recuperar-correo").value.trim().toLowerCase();
            const btnEnviar = document.getElementById("btn-enviar-codigo");

            if (!correoInput) {
                mostrarMensajeRecuperar("Por favor ingresa tu correo electrónico.");
                return;
            }

            if (btnEnviar) {
                btnEnviar.disabled = true;
                btnEnviar.textContent = "Enviando código...";
            }

            try {
                const response = await fetch("http://localhost:3000/api/auth/forgot-password", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ correo: correoInput })
                });
                const data = await response.json();

                if (response.ok) {
                    correoRecuperacionActivo = correoInput;
                    mostrarPasoRecuperar(2);
                    mostrarMensajeRecuperar(data.mensaje || "Código enviado a tu correo.", "success", data.previewUrl || null);
                } else {
                    mostrarMensajeRecuperar(data.error || "No se pudo enviar el código.");
                }
            } catch (err) {
                console.error("Error solicitando código:", err);
                mostrarMensajeRecuperar("No se pudo conectar con el servidor.");
            } finally {
                if (btnEnviar) {
                    btnEnviar.disabled = false;
                    btnEnviar.textContent = "Enviar código de 6 dígitos";
                }
            }
        });
    }

    if (formRestablecerPassword) {
        formRestablecerPassword.addEventListener("submit", async (e) => {
            e.preventDefault();
            const codigo = document.getElementById("recuperar-codigo").value.trim();
            const nuevaPassword = document.getElementById("recuperar-nueva-password").value;
            const confirmarPassword = document.getElementById("recuperar-confirmar-password").value;
            const btnConfirmar = document.getElementById("btn-confirmar-reset");

            if (!/^\d{6}$/.test(codigo)) {
                mostrarMensajeRecuperar("El código debe tener exactamente 6 dígitos.");
                return;
            }
            if (nuevaPassword.length < 6) {
                mostrarMensajeRecuperar("La nueva contraseña debe tener al menos 6 caracteres.");
                return;
            }
            if (nuevaPassword !== confirmarPassword) {
                mostrarMensajeRecuperar("Las contraseñas no coinciden.");
                return;
            }

            if (btnConfirmar) {
                btnConfirmar.disabled = true;
                btnConfirmar.textContent = "Restableciendo...";
            }

            try {
                const response = await fetch("http://localhost:3000/api/auth/reset-password", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        correo: correoRecuperacionActivo,
                        codigo,
                        nuevaPassword
                    })
                });
                const data = await response.json();

                if (response.ok) {
                    mostrarMensajeRecuperar(data.mensaje || "Contraseña restablecida correctamente.", "success");
                    const correoLoginEl = document.getElementById("correo");
                    if (correoLoginEl && correoRecuperacionActivo) {
                        correoLoginEl.value = correoRecuperacionActivo;
                    }
                    setTimeout(() => {
                        cerrarModalRecuperar();
                    }, 1500);
                } else {
                    mostrarMensajeRecuperar(data.error || "No se pudo restablecer la contraseña.");
                }
            } catch (err) {
                console.error("Error restableciendo contraseña:", err);
                mostrarMensajeRecuperar("No se pudo conectar con el servidor.");
            } finally {
                if (btnConfirmar) {
                    btnConfirmar.disabled = false;
                    btnConfirmar.textContent = "Restablecer contraseña";
                }
            }
        });
    }
});

// Logica de Cierre de Sesion (Eliminar sesion)
// Se declara en el objeto window para que pueda ser llamada desde los botones "onclick" del HTML
window.cerrarSesion = function () {
    // Eliminar el registro del usuario y su token
    localStorage.removeItem("usuario");
    localStorage.removeItem("rol");
    localStorage.removeItem("correo");
    localStorage.removeItem("token");
    localStorage.removeItem("usuarioActivo");

    // Devolver a la pantalla de autenticacion
    window.location.href = "index.html";
};