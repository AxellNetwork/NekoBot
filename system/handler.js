const config = require("../settings.js");
const Func = require("../lib/function.js");
const serialize = require("../lib/serialize.js");
const Uploader = require("../lib/uploader.js");
const pkg = require("baileys");
const moment = require("moment-timezone");
const cron = require("node-cron");

module.exports = async (m, sock, store) => {
  if (m.key.jid === "status@broadcast") {
    await sock.readMessages([m.key]);
    await sock.sendMessage(
      m.key.jid,
      { react: { text: "📸", key: m.key } },
      { statusJidList: Object.keys(store.contact) },
    );
    console.log(
      chalk.green.bold("– 📸 *Membaca Status WhatsApp dari :* " + m.pushName),
    );
    return;
  }

  await db.main(m);
  if (m.isBot) return;
  if (db.list().settings.self && !m.isOwner) return;
  if (m.isGroup && db.list().group[m.cht]?.mute && !m.isOwner) return;
  
  if (Object.keys(store.groupMetadata).length === 0) {
    store.groupMetadata = await sock.groupFetchAllParticipating();
  }

  const isPrems = db.list().user[m.sender].premium.status;
  const isBanned = db.list().user[m.sender].banned.status;
  const isAdmin = m.isAdmin;
  const botAdmin = m.isBotAdmin;
  const Scraper = await scraper.list();
  const usedPrefix = config.prefix.includes(m.prefix);
  const text = m.text;
  const isCmd = m.prefix && usedPrefix;

  /*
  if (isCmd) {
    require("./case.js")(m,
      sock,
      config,
      text,
      Func,
      Scraper,
      Uploader,
      store,
      isAdmin,
      botAdmin,
      isPrems,
      isBanned,
    );
  }
  */
  
  // Refactored plugin and command handling
  try {
    // Handle events
    for (const name in pg.plugins) {
        const plugin = pg.plugins[name];
        if (typeof plugin.events === "function") {
            await plugin.events.call(sock, m, {
                sock, Func, config, Uploader, store, isAdmin, botAdmin, isPrems, isBanned
            });
        }
    }

    // Handle commands
    const command = m.command.toLowerCase();
    const plugin = pg.commands.get(command);

    if (isCmd && plugin) {
        if (plugin.loading) {
            m.react("🕐");
            m.reply(config.messages.wait);
        }
        if (plugin.settings) {
            if (plugin.settings.owner && !m.isOwner) {
                return m.reply(config.messages.owner);
            }
            if (plugin.settings.group && !m.isGroup) {
                return m.reply(config.messages.group);
            }
            if (plugin.settings.admin && !isAdmin) {
                return m.reply(config.messages.admin);
            }
            if (plugin.settings.botAdmin && !botAdmin) {
                return m.reply(config.messages.botAdmin);
            }
        }

        await plugin(m, {
            sock,
            config,
            text,
            plugins: Object.values(pg.plugins).filter((a) => a.alias),
            Func,
            Scraper,
            Uploader,
            store,
            isAdmin,
            botAdmin,
            isPrems,
            isBanned,
        });

        if (plugin?.settings?.limit && !isPrems && !m.isOwner) {
            db.list().user[m.sender].limit -= 1;
            m.reply(
                `> 💡 *Informasi:* Kamu telah menggunakan fitur limit\n> *- Limit kamu saat ini:* ${db.list().user[m.sender].limit} tersisa ☘️\n> *- Catatan:* Limit akan direset pada pukul 02:00 WIB setiap harinya.`
            );
        }
    }
  } catch (error) {
      console.error(error);
      // Your existing error handling logic
      if (error.name) {
          for (let owner of config.owner) {
              let jid = await sock.onWhatsApp(owner + "@s.whatsapp.net");
              if (!jid || !jid[0] || !jid[0].exists) continue;
              let caption = "*– 乂 *Error Terdeteksi* 📉*\n";
              caption += `> *Nama command:* ${m.command}\n`;
              // Note: 'name' is not available in this context anymore, you might want to find the plugin path differently if needed
              // caption += `> *Lokasi File:* ${name}\n`;
              caption += `\n\n${Func.jsonFormat(error)}`;

              sock.sendMessage(owner + "@s.whatsapp.net", {
                  text: caption
              });
          }
          m.reply(Func.jsonFormat(error));
      } else {
          m.reply(Func.jsonFormat(error));
      }
  } finally {
      if (db.list().settings.online) {
          await sock.readMessages([m.key]);
      }
  }

};
