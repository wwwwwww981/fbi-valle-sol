require("dotenv").config();
const { REST, Routes, SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");

const commands = [
  new SlashCommandBuilder()
    .setName("setup")
    .setDescription("Crea el canal y el panel de placas del FBI Valle Sol."),
  new SlashCommandBuilder()
    .setName("placa")
    .setDescription("Registra un agente y publica su placa.")
    .addStringOption(o => o.setName("nombre").setDescription("Nombre del agente").setRequired(true).setMaxLength(80))
    .addAttachmentOption(o => o.setName("foto").setDescription("Fotografía del agente").setRequired(true))
    .addRoleOption(o => o.setName("rango").setDescription("Selecciona el rol del agente (opcional si pones el ID)").setRequired(false))
    .addStringOption(o => o.setName("rango_id").setDescription("ID del rol (opcional si seleccionas el rol)").setRequired(false).setMaxLength(20))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
].map(c => c.toJSON());

async function main() {
  const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;
  if (!DISCORD_TOKEN || !CLIENT_ID) throw new Error("Faltan DISCORD_TOKEN o CLIENT_ID en .env");
  const rest = new REST({ version: "10" }).setToken(DISCORD_TOKEN);
  const route = GUILD_ID
    ? Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID)
    : Routes.applicationCommands(CLIENT_ID);
  await rest.put(route, { body: commands });
  console.log(GUILD_ID ? "Comandos registrados en el servidor." : "Comandos globales registrados.");
}
main().catch(error => { console.error(error); process.exit(1); });