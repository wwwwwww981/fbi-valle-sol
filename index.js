require("dotenv").config();
const {
  Client,
  GatewayIntentBits,
  ChannelType,
  EmbedBuilder,
  PermissionsBitField
} = require("discord.js");

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const CHANNEL_NAME = "placas";
const PLACA_ROLE_ID = "1588250646207922207";
const locks = new Set();

function nextPlateFromTopic(topic) {
  const match = String(topic || "").match(/Última placa:\s*(\d+)/i);
  return Math.max(1, (match ? Number(match[1]) : 0) + 1);
}
function padPlate(number) {
  return String(number).padStart(3, "0");
}
function isImage(file) {
  return (file.contentType || "").startsWith("image/") ||
    /\.(png|jpe?g|gif|webp)$/i.test(file.name || "");
}
function findChannel(guild) {
  return guild.channels.cache.find(c =>
    c.type === ChannelType.GuildText && c.name === CHANNEL_NAME
  ) || null;
}

client.once("ready", () => {
  console.log("FBI Valle Sol conectado como " + client.user.tag);
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "setup") {
    if (interaction.user.id !== "1583587163046547519") {
      await interaction.reply({
        content: "No tienes permiso para ejecutar /setup.",
        ephemeral: true
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });
    try {
      let channel = findChannel(interaction.guild);
      if (!channel) {
        channel = await interaction.guild.channels.create({
          name: CHANNEL_NAME,
          type: ChannelType.GuildText,
          topic: "FBI Valle Sol | Última placa: 000",
          reason: "Configuración inicial del sistema de placas"
        });
      } else if (!/Última placa:/i.test(channel.topic || "")) {
        await channel.setTopic("FBI Valle Sol | Última placa: 000");
      }

      const panel = new EmbedBuilder()
        .setColor(0x17365D)
        .setTitle("FBI VALLE SOL")
        .setDescription(
          "**Registro de agentes — Roleplay**\n\n" +
          "Este canal reúne las placas de los agentes registrados.\n" +
          "Para crear una placa, utiliza **/placa** y completa el nombre, rango y fotografía."
        )
        .setFooter({ text: "FBI Valle Sol • Sistema de identificación RP" })
        .setTimestamp();

      await channel.send({ embeds: [panel] });
      await interaction.editReply("Sistema preparado. Canal: <#" + channel.id + ">.");
    } catch (error) {
      console.error("Error en /setup:", error);
      await interaction.editReply("No he podido completar la configuración. Comprueba que tengo permiso para gestionar canales y enviar mensajes.");
    }
    return;
  }

  if (interaction.commandName === "placa") {
    if (!interaction.member.roles.cache.has(PLACA_ROLE_ID)) {
      await interaction.reply({
        content: "No tienes permiso para crear placas. Necesitas el rol autorizado del FBI Valle Sol.",
        ephemeral: true
      });
      return;
    }

    const guildId = interaction.guildId;
    if (locks.has(guildId)) {
      await interaction.reply({ content: "Se está registrando otra placa. Espera unos segundos y vuelve a intentarlo.", ephemeral: true });
      return;
    }
    locks.add(guildId);
    await interaction.deferReply({ ephemeral: true });

    try {
      const name = interaction.options.getString("nombre", true).trim();
      const role = interaction.options.getRole("rango", true);
      const photo = interaction.options.getAttachment("foto", true);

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
      if (!channel) {
        await interaction.editReply("No encuentro #placas. Un administrador debe ejecutar primero /setup.");
        return;
      }
      const needed = [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.EmbedLinks,
        PermissionsBitField.Flags.ReadMessageHistory
      ];
      if (!channel.permissionsFor(client.user).has(needed)) {
        await interaction.editReply("Me faltan permisos en #placas: ver canal, enviar mensajes, insertar enlaces y leer el historial.");
        return;
      }

      const number = nextPlateFromTopic(channel.topic);
      const plate = padPlate(number);
      const card = new EmbedBuilder()
        .setColor(0x17365D)
        .setAuthor({ name: "FEDERAL BUREAU OF INVESTIGATION" })
        .setTitle("IDENTIFICACIÓN DE AGENTE")
        .setDescription(
          "**FBI VALLE SOL**\n" +
          "━━━━━━━━━━━━━━━━━━━━\n" +
          "**N.º DE PLACA**\n# " + plate + "\n\n" +
          "**AGENTE**\n" + name + "\n\n" +
          "**RANGO**\n" + role.name
        )
        .setImage(photo.url)
        .setFooter({ text: "VALLE SOL • IDENTIFICACIÓN FICTICIA PARA ROLEPLAY" })
        .setTimestamp();

      const starter = await channel.send({
        content: "📁 **Placa #" + plate + " — " + name + "**\\nAbre este hilo para consultar la identificación del agente."
      });
      const thread = await starter.startThread({
        name: "Placa " + plate + " - " + name,
        autoArchiveDuration: 1440,
        reason: "Hilo individual de identificación de agente"
      });
      await thread.send({ embeds: [card] });
      await channel.setTopic("FBI Valle Sol | Última placa: " + plate);
      await interaction.editReply("Placa #" + plate + " creada para " + name + " en el hilo <#" + thread.id + ">.\\n" + thread.url);
    } catch (error) {
      console.error("Error en /placa:", error);
      await interaction.editReply("Ha ocurrido un error al crear la placa. Revisa los permisos del bot e inténtalo de nuevo.");
    } finally {
      locks.delete(guildId);
    }
  }
});

client.login(process.env.DISCORD_TOKEN).catch(error => {
  console.error("No se pudo iniciar sesión. Revisa DISCORD_TOKEN.", error);
  process.exit(1);
});
