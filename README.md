# SecretWeb — Secret Gift 🎁

Aplicación web para organizar intercambios de regalos (**Amigo Secreto**) de forma automática, segura y anónima.

## Características principales

- Creación de eventos con enlace compartible e invitación por WhatsApp o correo.
- Registro privado de participantes (autenticación por Magic Link o contraseña vía Supabase Auth).
- Lista de deseos con 3 categorías (**Económico**, **Intermedio**, **Costoso**) + preferencias y restricciones.
- Sorteo criptográficamente seguro con **algoritmo de Sattolo** ejecutado en una transacción atómica en PostgreSQL (`SELECT ... FOR UPDATE`).
- **Privacidad blindada con Row Level Security (RLS):** ni el organizador puede ver las asignaciones.
- Notificaciones individuales por correo electrónico (**Resend**) y soporte opcional para **WhatsApp Business Cloud API**.
- Mensajería anónima con protección anti-XSS y control anti-spam.

## Inicio rápido local

```bash
npm install
cp .env.local.example .env.local
# Completa las variables de Supabase y Resend en .env.local
npm run dev
```

## Pruebas y auditoría

```bash
npm test            # Pruebas unitarias (algoritmo Sattolo, plantillas XSS, mensajes)
npm run audit:security  # Auditoría real de RLS y aislamiento contra Supabase
npm run lint
npm run build
```

Consulta la guía completa de publicación en [DESPLIEGUE.md](./DESPLIEGUE.md).
