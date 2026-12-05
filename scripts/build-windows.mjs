import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { need } from '@yao-pkg/pkg-fetch';
import { rcedit } from 'rcedit';

const root = path.resolve(import.meta.dirname, '..');
const manifest = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
if (process.platform !== 'win32') throw new Error('Build the Windows release on Windows to set product metadata');
if (!/^\d+\.\d+\.\d+$/.test(manifest.version)) throw new Error('Use a numeric release version for Windows metadata');
if (process.env.PKG_NODE_PATH) throw new Error('Unset PKG_NODE_PATH so the original runtime can be checksum-verified');
const verifiedRuntime = await need({ nodeRange: 'node22', platform: 'win', arch: 'x64', forceFetch: true });
const runtimeDirectory = path.join(root, 'dist', 'build-runtime');
await fs.mkdir(runtimeDirectory, { recursive: true });
const preparedRuntime = path.join(runtimeDirectory, path.basename(verifiedRuntime));
await fs.copyFile(verifiedRuntime, preparedRuntime);
await rcedit(preparedRuntime, {
  'version-string': {
    ProductName: 'CC Shield',
    FileDescription: 'CC Shield local proxy egress checks',
    CompanyName: 'cenly08-sudo',
    InternalName: 'CC-Shield',
    OriginalFilename: 'CC-Shield.exe'
  },
  'file-version': `${manifest.version}.0`,
  'product-version': manifest.version
});
await new Promise((resolve, reject) => {
  const builder = spawn(process.execPath, [path.join(root, 'node_modules', '@yao-pkg', 'pkg', 'lib-es5', 'bin.js'), '.', '--targets', 'node22-win-x64', '--output', 'dist/CC-Shield.exe'], {
    cwd: root,
    env: { ...process.env, PKG_NODE_PATH: preparedRuntime },
    windowsHide: true,
    stdio: 'inherit'
  });
  builder.once('error', reject);
  builder.once('exit', code => code === 0 ? resolve() : reject(new Error(`EXE build failed with exit code ${code}`)));
});
console.log(`Built CC Shield ${manifest.version} with Windows product metadata (unsigned)`);
