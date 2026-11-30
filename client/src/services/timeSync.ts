/** Szerveróra-eltolás becslése (RTT/2 korrekcióval), hogy minden telefon egyszerre számoljon vissza. */
let offset = 0;
let bestRtt = Number.POSITIVE_INFINITY;

export function recordSample(clientSent: number, serverTime: number, clientReceived: number): void {
  const rtt = clientReceived - clientSent;
  if (rtt < 0 || rtt > bestRtt * 1.5 + 50) return;
  if (rtt <= bestRtt) bestRtt = rtt;
  offset = serverTime + rtt / 2 - clientReceived;
}

export function resetTimeSync(): void {
  bestRtt = Number.POSITIVE_INFINITY;
}

export function serverNow(): number {
  return Date.now() + offset;
}
