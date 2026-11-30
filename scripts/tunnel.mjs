#!/usr/bin/env node
/**
 * BRO MAFIA indítása Cloudflare Tunnellel.
 *   npm run tunnel        → Quick Tunnel (ideiglenes *.trycloudflare.com URL, fiók nélkül)
 *   npm run tunnel:named  → Named Tunnel (saját domain; CLOUDFLARE_TUNNEL_TOKEN vagy CLOUDFLARE_TUNNEL_NAME + PUBLIC_URL)
 * A szerver maga indítja a cloudflared-et, és a kapott URL-ből generálja a QR-kódot.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const mode = process.argv[2] === 'named' ? 'named' : 'quick';

// .env betöltése (egyszerű KEY=VALUE formátum), ha létezik.
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

const check = spawnSync('cloudflared', ['--version'], { encoding: 'utf8' });
if (check.error) {
  console.warn('\n⚠  A cloudflared nincs telepítve – a játék csak a helyi hálózaton lesz elérhető.');
  console.warn('   Telepítés: lásd docs/CLOUDFLARE_TUNNEL.md\n');
} else {
  console.log(`✓ ${check.stdout.trim().split('\n')[0]}`);
}

if (mode === 'named' && !process.env.CLOUDFLARE_TUNNEL_TOKEN && !process.env.CLOUDFLARE_TUNNEL_NAME) {
  console.error('✗ Named Tunnelhez állítsd be a CLOUDFLARE_TUNNEL_TOKEN vagy a CLOUDFLARE_TUNNEL_NAME változót (.env).');
  process.exit(1);
}
if (mode === 'named' && !process.env.PUBLIC_URL) {
  console.warn('⚠  PUBLIC_URL nincs beállítva – a QR-kód a helyi címet fogja mutatni.');
}

if (!existsSync('dist/server/index.js') || !existsSync('dist/client/index.html')) {
  console.log('Production build készítése…');
  const build = spawnSync('npm', ['run', 'build'], { stdio: 'inherit', shell: process.platform === 'win32' });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

const child = spawn(process.execPath, ['dist/server/index.js'], {
  stdio: 'inherit',
  env: { ...process.env, TUNNEL_MODE: mode },
});
const stop = () => child.kill('SIGINT');
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('exit', (code) => process.exit(code ?? 0));
