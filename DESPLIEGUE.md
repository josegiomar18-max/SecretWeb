# 🚀 Guía de Despliegue — Secret Gift

Esta guía cubre la publicación en producción utilizando **Supabase** (base de datos PostgreSQL + Auth + RLS) y **Vercel** (Next.js frontend + API Routes).

---

## 1. Preparar Supabase para producción

1. **Migraciones SQL ejecutadas:** confirma que ya ejecutaste en el **SQL Editor** de tu proyecto Supabase:
   - `supabase/migrations/001_initial_schema.sql` (o si partiste de antes: `002_grant_permissions.sql` + `003_draw_function.sql`).
2. **Confirmación de correo en Auth:**
   - En **Authentication → Providers → Email**, deja activada la opción **Confirm email** para verificar la identidad real de cada participante.
3. **Configurar Resend como SMTP personalizado (recomendado):**
   - Ve a **Project Settings → Auth → SMTP Settings** y habilita **Enable Custom SMTP**:
     - **Host:** `smtp.resend.com`
     - **Port:** `465`
     - **Username:** `resend`
     - **Password:** tu `RESEND_API_KEY`
     - **Sender email:** tu correo verificado en Resend (ej. `no-reply@tudominio.com`)
   - Esto elimina el límite de 2 correos/hora del servidor gratuito de Supabase.
4. *(Opcional)* **Protección anti-bots:** en **Authentication → Attack Protection**, puedes activar **CAPTCHA (Cloudflare Turnstile)** si esperas tráfico público alto.

---

## 2. Configurar Resend y WhatsApp (opcional)

### Resend (obligatorio para notificaciones por correo)
1. En <https://resend.com> ve a **Domains → Add Domain** y agrega los registros DNS (`TXT`/`MX`) de tu dominio (si aún no tienes dominio, en pruebas `onboarding@resend.dev` solo envía al correo propietario de tu cuenta Resend).
2. Genera una API Key con permisos de envío (`RESEND_API_KEY`).

### WhatsApp Business Cloud API (opcional)
Si deseas activar envíos oficiales por WhatsApp:
1. Crea una app tipo Business en <https://developers.facebook.com> y agrega el producto **WhatsApp**.
2. Crea y aprueba una plantilla de utilidad (ej. `secret_gift_draw_result`, idioma `es`) con 3 variables de cuerpo:
   - `{{1}}`: Nombre del evento
   - `{{2}}`: Nombre del destinatario asignado
   - `{{3}}`: Enlace privado al panel del participante
3. Obtén `WHATSAPP_PHONE_NUMBER_ID` y un `WHATSAPP_ACCESS_TOKEN` permanente desde un System User de Meta Business Manager.

*(Si no configuras WhatsApp, Secret Gift funciona completamente por correo electrónico).*

---

## 3. Publicar en Vercel

1. Sube el proyecto a un repositorio privado o público en GitHub (verifica antes con `git status` que `.env.local` **NO** aparezca en la lista gracias a `.gitignore`):
   ```bash
   cd C:\Users\jose_\.gemini\antigravity\scratch\secret-gift
   git status
   git add .
   git commit -m "Secret Gift listo para produccion"
   git branch -M main
   git remote add origin https://github.com/josegiomar18-max/SecretWeb.git
   git push -u origin main
   ```
2. Entra a <https://vercel.com>, haz clic en **Add New → Project** e importa tu repositorio `secret-gift`.
3. En **Environment Variables** agrega:

   | Variable | Entorno | Valor |
   |---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Production, Preview | URL de tu proyecto Supabase |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production, Preview | Clave pública `anon` |
   | `SUPABASE_SERVICE_ROLE_KEY` | Production, Preview | Clave secreta `service_role` (¡nunca usar `NEXT_PUBLIC_`!) |
   | `RESEND_API_KEY` | Production, Preview | Tu API Key de Resend |
   | `RESEND_FROM_EMAIL` | Production, Preview | `Secret Gift <no-reply@tudominio.com>` |
   | `NEXT_PUBLIC_APP_URL` | Production | `https://tu-dominio-o-app.vercel.app` |
   | `WHATSAPP_PHONE_NUMBER_ID` | Production | *(Opcional)* ID del número Meta |
   | `WHATSAPP_ACCESS_TOKEN` | Production | *(Opcional)* Token permanente Meta |
   | `WHATSAPP_TEMPLATE_NAME` | Production | `secret_gift_draw_result` |
   | `WHATSAPP_TEMPLATE_LANG` | Production | `es` |

4. Haz clic en **Deploy**.

---

## 4. Actualizar URLs de redirección en Supabase

Una vez que Vercel te entregue tu URL final (por ejemplo `https://secret-gift.vercel.app` o tu dominio personalizado):

1. Ve a **Supabase → Authentication → URL Configuration**:
   - **Site URL:** `https://secret-gift.vercel.app`
   - **Redirect URLs:** agrega:
     - `https://secret-gift.vercel.app/**`
     - `http://localhost:3000/**` *(si seguirás probando en local)*
2. Actualiza `NEXT_PUBLIC_APP_URL` en Vercel con esa URL exacta y haz **Redeploy** si cambiaste variables.

---

## 5. Checklist de verificación post-despliegue

- [ ] Abrir `https://tu-app.vercel.app/api/health` → debe devolver `"status": "ok"` y `"supabaseConfigured": true`.
- [ ] Crear un evento desde computadora y abrir el enlace `/evento/CODIGO` desde un celular vía WhatsApp.
- [ ] Probar el registro, la lista de deseos, el sorteo y verificar que el organizador no ve asignaciones.
- [ ] Verificar mensajes anónimos entre dos participantes en navegadores separados.
