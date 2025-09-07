const fs = require("node:fs").promises;
const path = require("node:path");

class Database {
  #data;
  constructor(filename) {
    this.databaseFile = path.join(".", filename);
    this.#data = {};
    this.isSaving = false;
  }

  default = () => {
    return {
      user: {},
      group: {},
      changelog: {},
      settings: {
        self: false,
        online: true,
        anticall: false,
        blockcmd: [],
        max_upload: "50MB",
        resetlimit: "02:00",
      },
    };
  };

  init = async () => {
    try {
        const data = await this.read();
        this.#data = { ...this.default(), ...data };
    } catch (e) {
        console.error("Failed to initialize database, starting with default.", e);
        this.#data = this.default();
    }
    await this.save(); // Initial save to create file if it doesn't exist
  };

  read = async () => {
    try {
        const data = await fs.readFile(this.databaseFile, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        if (error.code === 'ENOENT') {
            console.log("Database file not found, creating a new one.");
            return this.default();
        }
        throw error;
    }
  };

  save = async () => {
    if (this.isSaving) return;
    this.isSaving = true;
    try {
        const jsonData = JSON.stringify(this.#data, null, 2);
        await fs.writeFile(this.databaseFile, jsonData);
    } catch (e) {
        console.error("Failed to save database:", e);
    } finally {
        this.isSaving = false;
    }
  };

  // Modified to not save automatically
  add = (type, id, newData) => {
    if (!this.#data[type]) return `- Tipe data ${type} tidak ditemukan!`;
    if (!this.#data[type][id]) {
      this.#data[type][id] = newData;
    }
    // await this.save(); // REMOVED
    return this.#data[type][id];
  };

  // Modified to not save automatically
  delete = (type, id) => {
    if (this.#data[type] && this.#data[type][id]) {
      delete this.#data[type][id];
      // await this.save(); // REMOVED
      return `- ${type} dengan ID ${id} telah dihapus.`;
    } else {
      return `- ${type} dengan ID ${id} tidak ditemukan!`;
    }
  };

  get = (type, id) => {
    if (this.#data[type] && this.#data[type][id]) {
      return this.#data[type][id];
    } else {
      return `- ${type} dengan ID ${id} tidak ditemukan!`;
    }
  };

  // Optimized to only modify in-memory data
  main = async (m) => {
    // await this.read(); // REMOVED - data is already in memory
    const userDefaults = {
      name: "Gak punya nama",
      limit: 100,
      register: false,
      rpg: {
         money: 0,
         exp: 0,
         lastGajian: 0,
         sampah: 0,
         botol: 0,
         kardus: 0,
         iron: 0,
         kayu: 0,
         kaleng: 0,
         gelas: 0,
         plastik: 0,
         lastMulung: 0,
         lastTaxy: 0,
      },
      level: 1,
      bank: 0,
      coin: 0,
      premium: {
        status: false,
        expired: 0,
      },
      banned: {
        status: false,
        expired: 0,
      },
    };

    // Ensure user and group objects exist with default values
    if (m.isGroup) {
        this.add("group", m.cht, {
            mute: false,
            sewa: {
              status: false,
              expired: 0,
            },
            message: 0,
            status: "not_announcement",
        });
    }
    this.add("user", m.sender, userDefaults);

    // Deep merge to ensure new properties from updates are added to existing users
    if (this.#data.user[m.sender]) {
        this.#data.user[m.sender] = { ...userDefaults, ...this.#data.user[m.sender] };
        this.#data.user[m.sender].rpg = { ...userDefaults.rpg, ...this.#data.user[m.sender].rpg };
    }


    // await this.save(); // REMOVED
    return this.list();
  };

  list = () => {
    return this.#data;
  };
}

module.exports = Database;
