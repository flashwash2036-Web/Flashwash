import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Asegurar la carga de .env con ruta absoluta
const serverEnv = path.resolve(__dirname, '../../.env');
const rootEnv = path.resolve(__dirname, '../../../.env');
if (fs.existsSync(serverEnv)) {
    dotenv.config({ path: serverEnv });
} else if (fs.existsSync(rootEnv)) {
    dotenv.config({ path: rootEnv });
} else {
    dotenv.config();
}

function escaparHtml(texto) {
    return String(texto || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

async function crearTransporter() {
    const user = (process.env.EMAIL_USER || process.env.SMTP_USER || '').trim();
    const passRaw = (process.env.EMAIL_PASS || process.env.SMTP_PASS || '').trim();
    const pass = passRaw.replace(/\s+/g, '');
    const service = (process.env.EMAIL_SERVICE || '').trim().toLowerCase();
    const host = process.env.SMTP_HOST || process.env.EMAIL_HOST;
    const port = Number(process.env.SMTP_PORT || process.env.EMAIL_PORT || 587);
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;

    if (!user || !pass) {
        throw new Error('Configuración de correo incompleta: se requieren EMAIL_USER y EMAIL_PASS en el archivo .env.');
    }

    const config = service
        ? { service, auth: { user, pass } }
        : { host: host || 'smtp.gmail.com', port, secure, auth: { user, pass } };

    return {
        transporter: nodemailer.createTransport(config),
        user
    };
}

function construirHtmlRecuperacion(nombreUsuario, codigo6Digitos) {
    const plantilla = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Restablecer Contraseña - FlashWash</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f6f9; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; -webkit-font-smoothing: antialiased;">
  
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f4f6f9; padding: 40px 15px;">
    <tr>
      <td align="center">
        
        <!-- Contenedor Principal -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 520px; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0, 0, 0, 0.06);">
          
          <!-- Encabezado -->
          <tr>
            <td align="center" style="background: linear-gradient(135deg, #0066ff 0%, #0044cc 100%); background-color: #0066ff; padding: 30px 20px;">
              <h1 style="margin: 0; color: #ffffff; font-size: 26px; font-weight: 700; letter-spacing: 0.5px;">
                FlashWash
              </h1>
              <p style="margin: 5px 0 0 0; color: #dbeafe; font-size: 13px;">
                Lavado rápido y profesional para tu vehículo
              </p>
            </td>
          </tr>

          <!-- Cuerpo del Mensaje -->
          <tr>
            <td style="padding: 35px 30px 25px 30px; color: #334155;">
              <h2 style="margin: 0 0 15px 0; font-size: 20px; color: #0f172a; font-weight: 600;">
                Solicitud de restablecimiento de contraseña
              </h2>
              <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #475569;">
                Hola <strong>{{NOMBRE_USUARIO}}</strong>, recibimos una solicitud para cambiar la contraseña de tu cuenta en FlashWash. Usa el siguiente código de verificación para completar el proceso:
              </p>

              <!-- Caja del Codigo OTP -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 25px 0;">
                <tr>
                  <td align="center" style="background-color: #f8fafc; border: 2px dashed #cbd5e1; border-radius: 8px; padding: 18px;">
                    <span style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #0066ff; font-family: 'Courier New', Courier, monospace;">
                      {{CODIGO_6_DIGITOS}}
                    </span>
                  </td>
                </tr>
              </table>

              <p style="margin: 0 0 15px 0; font-size: 14px; line-height: 1.5; color: #64748b; text-align: center;">
                Este código expirará en <strong>15 minutos</strong> por motivos de seguridad.
              </p>

              <!-- Aviso de Seguridad -->
              <div style="margin-top: 25px; padding-top: 20px; border-top: 1px solid #e2e8f0;">
                <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #64748b;">
                  Si no solicitaste el restablecimiento de tu contraseña, puedes ignorar este correo de forma segura. Tu cuenta permanecerá protegida.
                </p>
              </div>
            </td>
          </tr>

          <!-- Pie de Pagina -->
          <tr>
            <td align="center" style="background-color: #f8fafc; padding: 20px 30px; border-top: 1px solid #e2e8f0;">
              <p style="margin: 0; font-size: 12px; color: #94a3b8;">
                © 2026 FlashWash. Todos los derechos reservados.
              </p>
              <p style="margin: 5px 0 0 0; font-size: 11px; color: #94a3b8;">
                Este es un mensaje automático, por favor no respondas a este correo.
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>`;

    return plantilla
        .replace('{{NOMBRE_USUARIO}}', escaparHtml(nombreUsuario || 'Usuario'))
        .replace('{{CODIGO_6_DIGITOS}}', escaparHtml(codigo6Digitos));
}

export async function enviarCodigoRecuperacion(nombreUsuario, correoDestino, codigo6Digitos) {
    const { transporter, user } = await crearTransporter();
    const remitente = process.env.EMAIL_FROM || process.env.SMTP_FROM || (user ? `"FlashWash" <${user}>` : '"FlashWash" <no-reply@flashwash.com>');

    const info = await transporter.sendMail({
        from: remitente,
        to: correoDestino,
        subject: 'Código de verificación para restablecer tu contraseña - FlashWash',
        text: `Hola ${nombreUsuario || 'Usuario'}, tu código de verificación de FlashWash es: ${codigo6Digitos}. Expira en 15 minutos.`,
        html: construirHtmlRecuperacion(nombreUsuario, codigo6Digitos)
    });

    console.log(`📧 Correo de recuperación enviado exitosamente a ${correoDestino} desde ${user}`);
    return { messageId: info.messageId };
}
