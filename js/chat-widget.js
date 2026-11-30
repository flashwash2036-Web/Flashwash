/*Widge-Chatbot*/

(function () {
    const CHATBOT_URL = "chatbot.html";
    const ICON_URL = "img/chatbot-icon.png";

    function initChatWidget() {
        if (document.getElementById("fw-chat-launcher")) return;

        // Ventana flotante del chat
        const chatWindow = document.createElement("div");
        chatWindow.id = "fw-chat-window";
        chatWindow.className = "fw-chat-window";
        chatWindow.setAttribute("role", "dialog");
        chatWindow.setAttribute("aria-label", "Asistente Virtual FlashWash");
        chatWindow.setAttribute("aria-hidden", "true");

        chatWindow.innerHTML = `
            <div class="fw-chat-header">
                <div class="fw-chat-header-info">
                    <img src="${ICON_URL}" alt="FlashWash Chat" class="fw-chat-header-icon">
                    <div>
                        <p class="fw-chat-title">Asistente FlashWash</p>
                        <p class="fw-chat-subtitle">En línea • Responde al instante</p>
                    </div>
                </div>
                <div class="fw-chat-actions">
                    <a href="${CHATBOT_URL}" target="_blank" rel="noopener noreferrer" class="fw-chat-action-btn" title="Abrir en pestaña nueva" aria-label="Abrir chat en pestaña nueva">↗</a>
                    <button type="button" id="fw-chat-close" class="fw-chat-action-btn" title="Cerrar chat" aria-label="Cerrar chat">✕</button>
                </div>
            </div>
            <div class="fw-chat-body">
                <iframe id="fw-chat-iframe" class="fw-chat-iframe" title="Asistente Virtual FlashWash"></iframe>
            </div>
        `;

        // Boton flotante en la esquina inferior derecha
        const launcher = document.createElement("button");
        launcher.id = "fw-chat-launcher";
        launcher.type = "button";
        launcher.className = "fw-chat-launcher";
        launcher.setAttribute("aria-label", "Abrir asistente virtual FlashWash");
        launcher.setAttribute("aria-expanded", "false");
        launcher.title = "Asistente FlashWash";
        launcher.innerHTML = `<img src="${ICON_URL}" alt="Abrir chat">`;

        document.body.appendChild(chatWindow);
        document.body.appendChild(launcher);

        const iframe = document.getElementById("fw-chat-iframe");
        const closeBtn = document.getElementById("fw-chat-close");
        let isOpen = false;
        let iframeLoaded = false;

        function setOpen(openState) {
            isOpen = openState;
            if (isOpen && !iframeLoaded) {
                iframe.src = CHATBOT_URL;
                iframeLoaded = true;
            }
            chatWindow.classList.toggle("open", isOpen);
            chatWindow.setAttribute("aria-hidden", String(!isOpen));
            launcher.setAttribute("aria-expanded", String(isOpen));
        }

        launcher.addEventListener("click", () => setOpen(!isOpen));
        closeBtn.addEventListener("click", () => setOpen(false));

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && isOpen) {
                setOpen(false);
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initChatWidget);
    } else {
        initChatWidget();
    }
})();
