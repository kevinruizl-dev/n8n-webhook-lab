# Webhook Lab

Laboratorio ligero en navegador para probar webhooks y flujos en n8n. Actualmente simula mensajes entrantes compatibles con WhatsApp Cloud API y permite inspeccionar el intercambio completo.

## Estructura del proyecto

```text
.
├── index.html
├── package.json
├── .gitignore
├── README.md
└── src/
    ├── main.js
    ├── adapters/
    │   ├── index.js
    │   └── whatsapp.js
    ├── services/
    │   └── webhookClient.js
    ├── state/
    │   └── storage.js
    ├── styles/
    │   └── main.css
    ├── ui/
    │   └── app.js
    └── utils/
        └── format.js
```

## Requisitos

- Node.js 18 o superior
- npm

## Variables de entorno

Crea un archivo `.env` en la raíz del proyecto con la URL del webhook de n8n:

```env
VITE_N8N_WEBHOOK_URL=http://localhost:5678/webhook-test/sim-whatsapp
```

Al cambiar el archivo `.env`, reinicia el servidor de desarrollo (`npm run dev`) o vuelve a compilar (`npm run build`). La URL de `.env` no se muestra en la interfaz; si activas las opciones de entorno en **Configuración**, puedes ingresar una URL opcional de reemplazo (vacía por defecto) que se guarda en `localStorage`.

## Comandos

Instalar dependencias:

```bash
npm install
```

Servidor de desarrollo:

```bash
npm run dev
```

Compilación para producción (genera `dist/`):

```bash
npm run build
```

Vista previa de la compilación de producción:

```bash
npm run preview
```

## Características

- Simulación de mensajes entrantes compatibles con WhatsApp Cloud API.
- Método HTTP configurable (`POST`, `PUT`, `PATCH`) y headers JSON personalizados.
- Opciones para incluir `simulation: true` y metadatos `simulator` en el nivel raíz del payload.
- Extracción automática de respuestas de n8n (`reply`, `response`, `message`, `output`, `text.body`, `body`).
- Inspector JSON del último intercambio y copia rápida por mensaje.
- Exportación del historial como archivo JSON.
- Persistencia local en `localStorage` (`config`, `history`, `latest`).

## Extender con nuevos canales

1. Crea un archivo en `src/adapters/` que exporte un objeto con `label` y `build({ text, config, messageId, timestamp })`.
2. Regístralo en `src/adapters/index.js`.
3. Agrega la `<option>` correspondiente en el selector `#channelInput` dentro de `index.html`.

## Notas

- Si la URL del webhook de n8n pertenece a otro origen, el servidor debe permitir CORS.
- La configuración se guarda únicamente en el navegador mediante `localStorage`.
