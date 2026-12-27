// Everything private in this repo is encrypted with one password (AES-256-GCM, PBKDF2).
//   ALPHA_PASS='…' node tools/vault.mjs unlock   restores src/ from vault/source.enc
//   ALPHA_PASS='…' node tools/vault.mjs build    writes game.enc, models.enc and vault/source.enc from src/
import fs from 'fs'; import path from 'path'; import { webcrypto as wc } from 'crypto'; import { gzipSync, gunzipSync } from 'zlib';
const root = path.resolve(import.meta.dirname, '..'), at = (...p) => path.join(root, ...p), ITER = 1000000;
const pass = process.env.ALPHA_PASS; if (!pass) { console.error('Set ALPHA_PASS. Ask the owner for the password.'); process.exit(1); }
const norm = p => p.trim().toLowerCase().replace(/[\s-]+/g, '-');
const keyOf = async salt => wc.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, await wc.subtle.importKey('raw', new TextEncoder().encode(norm(pass)), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const open = async buf => Buffer.from(await wc.subtle.decrypt({ name: 'AES-GCM', iv: buf.subarray(16, 28) }, await keyOf(buf.subarray(0, 16)), buf.subarray(28)));
const files = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)]);
const cmd = process.argv[2];
if (cmd === 'unlock') {
  if (fs.existsSync(at('src')) && !process.argv.includes('--force')) { console.error('src/ already exists. Use --force to overwrite it.'); process.exit(1); }
  const all = JSON.parse(gunzipSync(await open(fs.readFileSync(at('vault/source.enc'))).catch(() => { console.error('Wrong password.'); process.exit(1); })));
  for (const [f, b] of Object.entries(all)) { const p = path.resolve(at('src'), f); if (!p.startsWith(at('src') + path.sep)) throw new Error('bad path ' + f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(b, 'base64')); }
  console.log('Restored', Object.keys(all).length, 'files to src/');
} else if (cmd === 'build') {
  const s = f => fs.readFileSync(at('src', f), 'utf8'), b64 = f => fs.readFileSync(at('src', f)).toString('base64');
  const face = (n, f) => `@font-face{font-family:"${n}";src:url(data:font/woff2;base64,${b64(f)}) format("woff2");font-weight:100 900;font-display:block}`;
  // esbuild and three are build-time tools only: npm i --no-save three esbuild
  const { build } = await import('esbuild');
  // The version goes up by one with every publish.
  const { execSync } = await import('child_process'), ver = { n: +execSync('git rev-list --count HEAD', { cwd: at('.') }) + 1, d: new Date().toISOString().slice(0, 10) };
  fs.writeFileSync(at('index.html'), fs.readFileSync(at('index.html'), 'utf8').replace(/<meta name="version"[^>]*>/, '').replace('<title>', `<meta name="version" content="${ver.n}"><title>`));
  const out = await build({ entryPoints: [at('src/main.js')], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', logLevel: 'error', charset: 'utf8', legalComments: 'none', define: { __VER__: JSON.stringify(ver) }, nodePaths: [at('node_modules')] });
  // The 3D models go in a file of their own, with a key made from their contents. It only changes when they do, so devices can keep it.
  const raw = fs.readFileSync(at('src/models.bin')), { createHash } = await import('crypto'), h = t => createHash('sha256').update(t).update(raw).digest(), mk = h('key'), miv = h('iv').subarray(0, 12);
  const box = Buffer.from(await wc.subtle.encrypt({ name: 'AES-GCM', iv: miv }, await wc.subtle.importKey('raw', mk, 'AES-GCM', false, ['encrypt']), gzipSync(raw, { level: 9 }))), mod = { k: mk.toString('base64'), i: miv.toString('base64'), n: box.length, v: createHash('sha256').update(box).digest('hex').slice(0, 12) };
  fs.writeFileSync(at('models.enc'), box);
  const js = `window.__bin="${gzipSync(fs.readFileSync(at('src/bodies.bin')), { level: 9 }).toString('base64')}";window.__models=${JSON.stringify(mod)};${out.outputFiles[0].text}`;
  const css = face('Big Shoulders Display Variable', 'fonts/disp.woff2') + face('Libre Franklin Variable', 'fonts/body.woff2') + s('style.css');
  // The salt stays the same between builds, so devices that remember the key keep working.
  const old = fs.existsSync(at('game.enc')) ? fs.readFileSync(at('game.enc')) : null; let salt = wc.getRandomValues(new Uint8Array(16));
  if (old && !process.argv.includes('--new-password')) { await open(old).catch(() => { console.error('This password does not match the current one. Add --new-password to change it.'); process.exit(1); }); salt = old.subarray(0, 16); }
  const key = await keyOf(salt), seal = async data => { const iv = wc.getRandomValues(new Uint8Array(12)); return Buffer.concat([salt, iv, Buffer.from(await wc.subtle.encrypt({ name: 'AES-GCM', iv }, key, data))]); };
  fs.mkdirSync(at('vault'), { recursive: true });
  fs.writeFileSync(at('game.enc'), await seal(Buffer.from(JSON.stringify({ js, css }))));
  fs.writeFileSync(at('vault/source.enc'), await seal(gzipSync(JSON.stringify(Object.fromEntries(files(at('src')).map(f => [path.relative(at('src'), f), fs.readFileSync(f).toString('base64')]))))));
  console.log('Built game.enc', (fs.statSync(at('game.enc')).size / 1024 | 0) + ' KB, models.enc', (fs.statSync(at('models.enc')).size / 1024 | 0) + ' KB');
} else console.log('Use: unlock | build');
