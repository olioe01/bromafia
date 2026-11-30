import { existsSync } from 'node:fs';
import { loadConfig } from './config/env';
import { createBroMafiaServer } from './app';
import { lanAddresses } from './services/network';

// .env betöltése, ha van (Node beépített támogatással, külső csomag nélkül).
if (existsSync('.env')) process.loadEnvFile('.env');

const config = loadConfig();
const server = createBroMafiaServer(config);

const port = await server.listen();
const lan = lanAddresses();
console.log('');
console.log('  ♠  BRO MAFIA szerver fut');
console.log(`     Helyben:      http://localhost:${port}`);
for (const ip of lan) console.log(`     Helyi hálózat: http://${ip}:${port}`);
if (config.publicUrl) console.log(`     Publikus URL: ${config.publicUrl}`);
if (config.devMode) console.log(`     Fejlesztői tesztmód: http://localhost:${port}/dev  (DEV_MODE=true)`);
console.log('');

const shutdown = async () => {
  console.log('Leállítás…');
  await server.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
