const path = require("node:path");
const fs = require("node:fs");
const { promisify } = require("node:util");
const chokidar = require("chokidar");
const chalk = require("chalk");

const readdir = promisify(fs.readdir);
const stat = promisify(fs.stat);

class PluginLoader {
  constructor(directory) {
    this.directory = directory;
    this.plugins = {};
    this.commands = new Map();
  }

  async scandir(dir) {
    const subdirs = await readdir(dir);
    const files = await Promise.all(
      subdirs.map(async (subdir) => {
        const res = path.resolve(dir, subdir);
        return (await stat(res)).isDirectory() ? this.scandir(res) : res;
      }),
    );
    return files.reduce((a, f) => a.concat(f), []);
  }

  _registerPlugin(plugin, filepath) {
    if (!plugin || typeof plugin.command === 'undefined') return;

    // Unregister old commands if file is being reloaded
    this._unregisterPlugin(filepath);

    this.plugins[filepath] = plugin;

    const command = plugin.command;
    if (this.commands.has(command)) {
      console.warn(chalk.yellowBright(`Command ${command} from ${filepath} is already registered. Overwriting.`));
    }
    this.commands.set(command, plugin);

    if (plugin.alias && Array.isArray(plugin.alias)) {
      for (const alias of plugin.alias) {
        if (this.commands.has(alias)) {
           console.warn(chalk.yellowBright(`Alias ${alias} from ${filepath} is already registered. Overwriting.`));
        }
        this.commands.set(alias, plugin);
      }
    }
  }

  _unregisterPlugin(filepath) {
    const oldPlugin = this.plugins[filepath];
    if (oldPlugin) {
      if (oldPlugin.command) {
        this.commands.delete(oldPlugin.command);
      }
      if (oldPlugin.alias && Array.isArray(oldPlugin.alias)) {
        for (const alias of oldPlugin.alias) {
          this.commands.delete(alias);
        }
      }
    }
    delete this.plugins[filepath];
  }


  load = async () => {
    this.commands.clear();
    this.plugins = {};
    const files = await this.scandir(this.directory);
    for (const filename of files) {
      const relativePath = path.relative(process.cwd(), filename);
      try {
        const plugin = require(filename);
        this._registerPlugin(plugin, relativePath);
      } catch (e) {
        console.log(chalk.redBright(`❌ Gagal memuat [ ${relativePath} ]: `) + e);
        delete this.plugins[relativePath];
      }
    }
  };

  watch = async () => {
    const watcher = chokidar.watch(path.resolve(this.directory), {
      persistent: true,
      ignoreInitial: true,
    });

    watcher
      .on("add", async (filename) => {
        const relativePath = path.relative(process.cwd(), filename);
        try {
            if (require.cache[filename]) delete require.cache[filename];
            const plugin = require(filename);
            this._registerPlugin(plugin, relativePath);
            console.log(chalk.cyanBright(`📥 Plugin baru terdeteksi: ${relativePath}`));
        } catch (e) {
            console.log(chalk.redBright(`❌ Gagal memuat [ ${relativePath} ]: `) + e);
        }
      })
      .on("change", async (filename) => {
        if (!filename.endsWith(".js")) return;
        const relativePath = path.relative(process.cwd(), filename);
        try {
            if (require.cache[filename]) delete require.cache[filename];
            const plugin = require(filename);
            this._registerPlugin(plugin, relativePath);
            console.log(chalk.yellowBright(`✏️ File diubah: ${relativePath}`));
        } catch(e) {
             console.log(chalk.redBright(`❌ Gagal memuat ulang [ ${relativePath} ]: `) + e);
             this._unregisterPlugin(relativePath);
        }
      })
      .on("unlink", (filename) => {
        const relativePath = path.relative(process.cwd(), filename);
        this._unregisterPlugin(relativePath);
        console.log(chalk.redBright(`🗑️ File dihapus: ${relativePath}`));
      });
  };
}

module.exports = PluginLoader;
