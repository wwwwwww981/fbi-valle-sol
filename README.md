# FBI Valle Sol

Bot de Discord para gestionar las placas de agentes en el servidor de roleplay Valle Sol.

## Funciones iniciales
- /setup: crea el canal #placas y publica el panel informativo.
- /placa: pide nombre, rango (selector de roles de Discord) y fotografía, y publica la placa.
- Numeración automática correlativa guardada en el tema del canal #placas.

## Requisitos
- Node.js 18.18 o superior.
- Una aplicación de bot creada en Discord Developer Portal.
- Permisos del bot: Manage Channels, View Channels, Send Messages, Embed Links y Read Message History.

## Instalación
1. Ejecuta npm install.
2. Copia .env.example a un archivo llamado .env.
3. Completa DISCORD_TOKEN, CLIENT_ID y GUILD_ID.
4. Ejecuta npm run deploy para registrar los comandos.
5. Ejecuta npm start para iniciar el bot.

No publiques ni compartas el archivo .env: contiene el token privado del bot.

## Permisos de comandos
- /setup: administradores.
- /placa: miembros con el permiso Gestionar roles.

La placa es una identificación ficticia para roleplay, no un documento oficial.
