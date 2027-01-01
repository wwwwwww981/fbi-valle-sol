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
const SETUP_USER_ID = "1583587163046547519";
const locks = new Set();

function nextPlateFromTopic(topic) {
  const match = String(topic || "").match(/Última placa:\\s*(\\d+)/i);
  return Math.max(1, (match ? Number(match[1]) : 0) + 1);
}
function padPlate(number) {
  return String(number).padStart(3, "0");
}
function isImage(file) {
  return (file.contentType || "").startsWith("image/") ||
    /\\.(png|jpe?g|gif|webp)$/i.test(file.name || "");
}
function findChannel(guild) {
  return guild.channels.cache.find(c => c.name === CHANNEL_NAME) || null;
}

client.once("ready", () => {
  console.log("FBI Valle Sol conectado como " + client.user.tag);
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "setup") {
    if (interaction.user.id !== SETUP_USER_ID) {
      await interaction.reply({
        content: "No tienes permiso para ejecutar /setup.",
        ephemeral: true
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });
    try {
      let channel = findChannel(interaction.guild);

      // Sustituye el antiguo canal de texto por un canal de foro.
      if (channel && channel.type !== ChannelType.GuildForum) {
        await channel.delete("Sustituir #placas de texto por un foro de placas");
        channel = null;
      }

      if (!channel) {
        channel = await interaction.guild.channels.create({
          name: CHANNEL_NAME,
          type: ChannelType.GuildForum,
          topic: "FBI Valle Sol | Última placa: 000",
          reason: "Crear el foro de identificaciones del FBI Valle Sol"
        });
      } else if (!/Última placa:/i.test(channel.topic || "")) {
        await channel.setTopic("FBI Valle Sol | Última placa: 000");
      }

      await interaction.editReply(
        "¡Foro de placas preparado! Cada uso de /placa creará una publicación independiente en " +
        "<#" + channel.id + ">."
      );
    } catch (error) {
      console.error("Error en /setup:", error);
      await interaction.editReply(
        "No he podido crear el foro. Comprueba que el bot tenga permiso para gestionar canales."
      );
    }
    return;
  }

  if (interaction.commandName === "placa") {
    // Solo este rol puede crear publicaciones de placas.
    if (!interaction.member.roles.cache.has(PLACA_ROLE_ID)) {
      await interaction.reply({
        content: "No tienes permiso para crear placas. Necesitas el rol autorizado del FBI Valle Sol.",
        ephemeral: true
      });
      return;
    }

    const guildId = interaction.guildId;
    if (locks.has(guildId)) {
      await interaction.reply({
        content: "Se está registrando otra placa. Espera unos segundos y vuelve a intentarlo.",
        ephemeral: true
      });
      return;
    }
    locks.add(guildId);
    await interaction.deferReply({ ephemeral: true });

    try {
      const name = interaction.options.getString("nombre", true).trim();
      const selectedRole = interaction.options.getRole("rango");
      const roleId = interaction.options.getString("rango_id");
      const photo = interaction.options.getAttachment("foto", true);

      if (selectedRole && roleId) {
        await interaction.editReply("Elige el rango del menú o introduce su ID, pero no ambas opciones.");
        return;
      }
      if (!selectedRole && !roleId) {
        await interaction.editReply("Debes seleccionar un rango o introducir el ID de un rol.");
        return;
      }

      let role = selectedRole;
      if (roleId) {
        if (!/^\\d{17,20}$/.test(roleId.trim())) {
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
        await interaction.editReply("No encuentro el foro #placas. El usuario autorizado debe ejecutar /setup primero.");
        return;
      }

      const needed = [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.CreatePublicThreads,
        PermissionsBitField.Flags.SendMessagesInThreads,
        PermissionsBitField.Flags.EmbedLinks
      ];
      if (!channel.permissionsFor(client.user).has(needed)) {
        await interaction.editReply(
          "Me faltan permisos en #placas: ver canal, enviar mensajes, crear publicaciones, responder en ellas e insertar enlaces."
        );
        return;
      }

      const number = nextPlateFromTopic(channel.topic);
      const plate = padPlate(number);
      const card = new EmbedBuilder()
        .setColor(0x17365D)
        .setAuthor({ name: "FEDERAL BUREAU OF INVESTIGATION" })
        .setTitle("IDENTIFICACIÓN DE AGENTE")
        .setDescription(
          "**FBI VALLE SOL**\\n" +
          "━━━━━━━━━━━━━━━━━━━━\\n" +
          "**N.º DE PLACA**\\n# " + plate + "\\n\\n" +
          "**AGENTE**\\n" + name + "\\n\\n" +
          "**RANGO**\\n" + role.name
        )
        .setImage(photo.url)
        .setFooter({ text: "VALLE SOL • IDENTIFICACIÓN FICTICIA PARA ROLEPLAY" })
        .setTimestamp();

      // En un foro, cada hilo es una publicación independiente.
      const post = await channel.threads.create({
        name: "Placa " + plate + " - " + name,
        message: { embeds: [card] },
        autoArchiveDuration: 1440,
        reason: "Nueva identificación de agente"
      });

      await channel.setTopic("FBI Valle Sol | Última placa: " + plate);
      await interaction.editReply(
        "Placa #" + plate + " creada para " + name + " en <#" + post.id + ">.\\n" + post.url
      );
    } catch (error) {
      console.error("Error en /placa:", error);
      await interaction.editReply(
        "Ha ocurrido un error al crear la placa. Revisa los permisos del bot e inténtalo de nuevo."
      );
    } finally {
      locks.delete(guildId);
    }
  }
});

client.login(process.env.DISCORD_TOKEN).catch(error => {
  console.error("No se pudo iniciar sesión. Revisa DISCORD_TOKEN.", error);
  process.exit(1);
});
