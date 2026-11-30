import { networkInterfaces } from 'node:os';

/** Helyi hálózati IPv4 címek (pl. 192.168.1.23) – a LAN-os csatlakozáshoz. */
export function lanAddresses(): string[] {
  const result: string[] = [];
  for (const list of Object.values(networkInterfaces())) {
    for (const iface of list ?? []) {
      if (iface.family === 'IPv4' && !iface.internal) result.push(iface.address);
    }
  }
  // Tipikus otthoni tartományok előre.
  const score = (ip: string) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2);
  return result.sort((a, b) => score(a) - score(b));
}
