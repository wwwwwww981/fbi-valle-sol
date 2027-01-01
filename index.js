require("dotenv").config();
const {
  Client, GatewayIntentBits, ChannelType, EmbedBuilder,
  AttachmentBuilder, PermissionsBitField
} = require("discord.js");
const sharp = require("sharp");

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const CHANNEL_NAME = "placas";
const PLACA_ROLE_ID = "1588250646207922207";
const SETUP_USER_ID = "1583587163046547519";
const locks = new Set();

function nextPlateFromTopic(topic) {
  const match = String(topic || "").match(/Última placa:\s*(\d+)/i);
  return Math.max(1, (match ? Number(match[1]) : 0) + 1);
}
function padPlate(number) { return String(number).padStart(3, "0"); }
function isImage(file) {
  return (file.contentType || "").startsWith("image/") ||
    /\.(png|jpe?g|gif|webp)$/i.test(file.name || "");
}
function findChannel(guild) {
  return guild.channels.cache.find(c => c.name === CHANNEL_NAME) || null;
}
function xmlEscape(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
  })[ch]);
}
function fitText(value, maxLength) {
  // Normaliza letras decorativas Unicode para que se lean bien al dibujarlas en la placa.
  const clean = String(value).normalize("NFKC").replace(/[\\u0000-\\u001F\\u007F]/g, "").replace(/\\s+/g, " ").trim();
  return clean.length > maxLength ? clean.slice(0, maxLength - 1) + "…" : clean;
}
async function createPlatePng(photoUrl, plate, name, rank) {
  const response = await fetch(photoUrl);
  if (!response.ok) throw new Error("No se pudo descargar la fotografía.");
  const photoBuffer = Buffer.from(await response.arrayBuffer());
  const metadata = await sharp(photoBuffer).metadata();
  if (!metadata.width || !metadata.height) throw new Error("La fotografía no es válida.");
  const mime = response.headers.get("content-type") || "image/png";
  const photoData = "data:" + mime + ";base64," + photoBuffer.toString("base64");
  const safeName = xmlEscape(fitText(name, 34));
  const rankText = fitText(rank, 50);
  const rankWords = rankText.split(" ");
  const rankLines = [];
  let rankLine = "";
  for (const word of rankWords) {
    const candidate = rankLine ? rankLine + " " + word : word;
    if (candidate.length > 25 && rankLine) {
      rankLines.push(rankLine);
      rankLine = word;
    } else {
      rankLine = candidate;
    }
  }
  if (rankLine) rankLines.push(rankLine);
  const safeRankLines = rankLines.slice(0, 2).map(xmlEscape);
  const safePlate = xmlEscape(plate);

  const svg = [
    '<svg width="1200" height="675" viewBox="0 0 1200 675" xmlns="http://www.w3.org/2000/svg">',
    '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#101e2c"/><stop offset="1" stop-color="#263b50"/></linearGradient>',
    '<linearGradient id="gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b88727"/><stop offset=".5" stop-color="#f5d477"/><stop offset="1" stop-color="#b88727"/></linearGradient>',
    '<clipPath id="photoClip"><rect x="48" y="126" width="430" height="493" rx="18"/></clipPath></defs>',
    '<rect width="1200" height="675" fill="url(#bg)"/><rect x="18" y="18" width="1164" height="639" rx="24" fill="none" stroke="url(#gold)" stroke-width="5"/>',
    '<text x="600" y="66" text-anchor="middle" fill="#f3d37b" font-family="DejaVu Sans,Arial,sans-serif" font-size="29" font-weight="700" letter-spacing="2">FEDERAL BUREAU OF INVESTIGATION</text>',
    '<text x="600" y="105" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans,Arial,sans-serif" font-size="27" font-weight="700" letter-spacing="3">IDENTIFICACIÓN DE AGENTE</text>',
    '<rect x="48" y="126" width="430" height="493" rx="18" fill="#52606d" stroke="#d7b75d" stroke-width="4"/>',
    '<image href="' + photoData + '" x="48" y="126" width="430" height="493" preserveAspectRatio="xMidYMid slice" clip-path="url(#photoClip)"/>',
    '<text x="565" y="171" fill="#f3d37b" font-family="DejaVu Sans,Arial,sans-serif" font-size="25" font-weight="700" letter-spacing="2">FBI VALLE SOL</text><path d="M565 190 H1150" stroke="url(#gold)" stroke-width="3"/>',
    '<text x="565" y="250" fill="#c6d1dc" font-family="DejaVu Sans,Arial,sans-serif" font-size="20" font-weight="700">N.º DE PLACA</text><text x="565" y="310" fill="#ffffff" font-family="DejaVu Sans,Arial,sans-serif" font-size="52" font-weight="700"># ' + safePlate + '</text>',
    '<path d="M565 340 H1150" stroke="#607487" stroke-width="2"/><text x="565" y="397" fill="#c6d1dc" font-family="DejaVu Sans,Arial,sans-serif" font-size="20" font-weight="700">AGENTE</text>',
    '<text x="565" y="445" fill="#ffffff" font-family="DejaVu Sans,Arial,sans-serif" font-size="32" font-weight="700" text-anchor="start">' + safeName + '</text>',
    '<path d="M565 475 H1150" stroke="#607487" stroke-width="2"/><text x="565" y="532" fill="#c6d1dc" font-family="DejaVu Sans,Arial,sans-serif" font-size="20" font-weight="700">RANGO</text>',
    '<text x="565" y="574" fill="#ffffff" font-family="DejaVu Sans,Arial,sans-serif" font-size="28" font-weight="700" text-anchor="start">' +
      safeRankLines.map((line, index) => '<tspan x="565" dy="' + (index === 0 ? 0 : 34) + '">' + line + '</tspan>').join("") +
      '</text>',
    '<text x="600" y="640" text-anchor="middle" fill="#d7b75d" font-family="DejaVu Sans,Arial,sans-serif" font-size="16" letter-spacing="1">VALLE SOL • IDENTIFICACIÓN FICTICIA PARA ROLEPLAY</text></svg>'
  ].join("");

  return sharp(Buffer.from(svg)).png().toBuffer();
}

client.once("ready", () => console.log("FBI Valle Sol conectado como " + client.user.tag));

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "setup") {
    if (interaction.user.id !== SETUP_USER_ID) {
      await interaction.reply({ content: "No tienes permiso para ejecutar /setup.", ephemeral: true });
      return;
    }
    await interaction.deferReply({ ephemeral: true });
    try {
      let channel = findChannel(interaction.guild);
      if (channel && channel.type !== ChannelType.GuildForum) {
        await channel.delete("Sustituir #placas de texto por un foro de placas");
        channel = null;
      }
      if (!channel) {
        channel = await interaction.guild.channels.create({
          name: CHANNEL_NAME, type: ChannelType.GuildForum,
          topic: "FBI Valle Sol | Última placa: 000",
          reason: "Crear el foro de identificaciones del FBI Valle Sol"
        });
      } else if (!/Última placa:/i.test(channel.topic || "")) {
        await channel.setTopic("FBI Valle Sol | Última placa: 000");
      }
      await interaction.editReply("¡Foro de placas preparado! Cada /placa creará una publicación independiente en <#" + channel.id + ">.");
    } catch (error) {
      console.error("Error en /setup:", error);
      await interaction.editReply("No he podido crear el foro. Comprueba que el bot tenga permiso para gestionar canales.");
    }
    return;
  }

  if (interaction.commandName === "placa") {
    if (!interaction.member.roles.cache.has(PLACA_ROLE_ID)) {
      await interaction.reply({ content: "No tienes permiso para crear placas. Necesitas el rol autorizado del FBI Valle Sol.", ephemeral: true });
      return;
    }
    const guildId = interaction.guildId;
    if (locks.has(guildId)) {
      await interaction.reply({ content: "Se está registrando otra placa. Espera unos segundos y vuelve a intentarlo.", ephemeral: true });
      return;
    }
    locks.add(guildId);
    let deferred = false;
    try {
      await interaction.deferReply({ ephemeral: true });
      deferred = true;
      const name = interaction.options.getString("nombre", true).trim();
      const selectedRole = interaction.options.getRole("rango");
      const roleId = interaction.options.getString("rango_id");
      const photo = interaction.options.getAttachment("foto", true);

      if (selectedRole && roleId) {
        await interaction.editReply("Elige el rango del menú o introduce el ID del rol, pero no ambas opciones.");
        return;
      }
      if (!selectedRole && !roleId) {
        await interaction.editReply("Debes seleccionar un rango o introducir el ID de un rol.");
        return;
      }
      let role = selectedRole;
      if (roleId) {
        if (!/^\d{17,20}$/.test(roleId.trim())) {
          await interaction.editReply("El ID del rol no es válido. Copia el ID numérico del rol.");
          return;
        }
        role = await interaction.guild.roles.fetch(roleId.trim()).catch(() => null);
        if (!role) {
          await interaction.editReply("No encuentro ningún rol con ese ID en este servidor.");
          return;
        }
      }
      if (!name) {
        await interaction.editReply("El nombre no puede estar vacío.");
        return;
      }
      if (!isImage(photo)) {
        await interaction.editReply("El archivo debe ser una imagen PNG, JPG, GIF o WEBP.");
        return;
      }
      if (photo.size > 8 * 1024 * 1024) {
        await interaction.editReply("La imagen supera el límite de 8 MB. Sube una imagen más pequeña.");
        return;
      }

      const channel = findChannel(interaction.guild);
      if (!channel || channel.type !== ChannelType.GuildForum) {
        await interaction.editReply("No encuentro el foro #placas. Ejecuta /setup primero.");
        return;
      }
      const needed = [
        PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.CreatePublicThreads, PermissionsBitField.Flags.SendMessagesInThreads,
        PermissionsBitField.Flags.EmbedLinks, PermissionsBitField.Flags.AttachFiles
      ];
      if (!channel.permissionsFor(client.user).has(needed)) {
        await interaction.editReply("Me faltan permisos en #placas: ver canal, enviar mensajes, crear publicaciones, insertar enlaces y adjuntar archivos.");
        return;
      }

      const number = nextPlateFromTopic(channel.topic);
      const plate = padPlate(number);
      const card = new EmbedBuilder()
        .setColor(0x17365D)
        .setTitle("FEDERAL BUREAU OF INVESTIGATION")
        .setDescription("**IDENTIFICACIÓN DE AGENTE**")
        .addFields(
          { name: "N.º DE PLACA", value: "# " + plate, inline: true },
          { name: "AGENTE", value: name, inline: true },
          { name: "RANGO", value: role.name, inline: false }
        )
        .setThumbnail(photo.url)
        .setFooter({ text: "FBI VALLE SOL • Identificación ficticia para roleplay" })
        .setTimestamp();

      const post = await channel.threads.create({
        name: "Placa " + plate + " - " + name,
        message: { embeds: [card], files: [attachment] },
        autoArchiveDuration: 1440,
        reason: "Nueva identificación de agente"
      });
      await channel.setTopic("FBI Valle Sol | Última placa: " + plate);
      await interaction.editReply("Placa #" + plate + " creada para " + name + " en <#" + post.id + ">.\n" + post.url);
    } catch (error) {
      console.error("Error en /placa:", error);
      try {
        if (deferred) {
          await interaction.editReply("Ha ocurrido un error al crear la placa. Revisa la terminal para ver el error exacto.");
        } else if (!interaction.replied) {
          await interaction.reply({ content: "No he podido iniciar el registro de la placa. Inténtalo otra vez.", ephemeral: true });
        }
      } catch (replyError) {
        console.error("No se pudo responder a la interacción:", replyError);
      }
    } finally {
      locks.delete(guildId);
    }
  }
});

client.login(process.env.DISCORD_TOKEN).catch(error => {
  console.error("No se pudo iniciar sesión. Revisa DISCORD_TOKEN.", error);
  process.exit(1);
});
