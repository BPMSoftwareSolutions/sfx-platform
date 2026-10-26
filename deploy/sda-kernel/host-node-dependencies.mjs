// Merge already integrity-verified npm closures without replacing SDA files.
import fs from 'node:fs';
import path from 'node:path';
export function mergeHostNodeDependencies(source, destination) {
  const files = [], directories = [];
  function inspect(relative = '') {
    for (const item of fs.readdirSync(path.join(source, relative), { withFileTypes: true })) {
      if (!relative && item.name.startsWith('.')) continue;
      const name = path.join(relative, item.name), from = path.join(source, name), to = path.join(destination, name);
      if (item.isDirectory()) {
        if (fs.existsSync(to) && !fs.statSync(to).isDirectory()) throw new Error('HOST_DEPENDENCY_COLLISION: ' + name);
        directories.push(to); inspect(name);
      } else if (item.isFile()) {
        if (fs.existsSync(to) && (!fs.statSync(to).isFile() || !fs.readFileSync(from).equals(fs.readFileSync(to))))
          throw new Error('HOST_DEPENDENCY_COLLISION: ' + name);
        files.push({ from, to });
      } else throw new Error('HOST_DEPENDENCY_LINK_UNSUPPORTED: ' + name);
    }
  }
  inspect(); // Validate every overlap before copying any host file.
  for (const directory of directories) fs.mkdirSync(directory, { recursive: true });
  for (const { from, to } of files) if (!fs.existsSync(to)) fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL);
}
