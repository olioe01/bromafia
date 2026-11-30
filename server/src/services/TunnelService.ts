import { type ChildProcess, spawn } from 'node:child_process';
import type { TunnelMode } from '../config/env';

export type TunnelStatus = 'off' | 'starting' | 'online' | 'error';

export interface TunnelOptions {
  mode: TunnelMode;
  port: number;
  token: string | null;
  name: string | null;
  publicUrl: string | null;
  binary?: string;
  log?: (msg: string) => void;
}

const QUICK_URL_RE = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;

/**
 * Opcionális Cloudflare Tunnel: a szerver maga indítja a `cloudflared`-et.
 * Ha nincs telepítve vagy hibázik, a helyi hálózatos játék továbbra is működik.
 */
export class TunnelService {
  status: TunnelStatus = 'off';
  url: string | null;
  private child: ChildProcess | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly opts: TunnelOptions) {
    this.url = opts.mode === 'named' ? opts.publicUrl : null;
  }

  onChange(fn: () => void): void {
    this.listeners.add(fn);
  }

  private set(status: TunnelStatus, url: string | null = this.url): void {
    this.status = status;
    this.url = url;
    for (const fn of this.listeners) fn();
  }

  start(): void {
    const { mode, port, token, name } = this.opts;
    if (mode === 'off') return;
    const log = this.opts.log ?? ((m: string) => console.log(`[tunnel] ${m}`));
    let args: string[];
    if (mode === 'quick') {
      args = ['tunnel', '--no-autoupdate', '--url', `http://localhost:${port}`];
    } else if (token) {
      args = ['tunnel', '--no-autoupdate', 'run', '--token', token];
    } else if (name) {
      args = ['tunnel', '--no-autoupdate', 'run', name];
    } else {
      log('Named tunnelhez CLOUDFLARE_TUNNEL_TOKEN vagy CLOUDFLARE_TUNNEL_NAME szükséges.');
      this.set('error');
      return;
    }

    this.set('starting');
    log(mode === 'quick' ? 'Quick Tunnel indítása…' : 'Named Tunnel indítása…');
    const child = spawn(this.opts.binary ?? 'cloudflared', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    this.child = child;

    const onData = (buf: Buffer) => {
      const text = buf.toString();
      if (mode === 'quick') {
        const match = QUICK_URL_RE.exec(text);
        if (match && this.url !== match[0]) {
          log(`Publikus URL: ${match[0]}`);
          this.set('online', match[0]);
        }
      } else if (/Registered tunnel connection/i.test(text) && this.status !== 'online') {
        log(`Named Tunnel online: ${this.url ?? '(PUBLIC_URL nincs beállítva)'}`);
        this.set('online');
      }
    };
    child.stdout?.on('data', onData);
    child.stderr?.on('data', onData);
    child.on('error', (err) => {
      log(`cloudflared nem indítható (${err.message}). Telepítés: docs/CLOUDFLARE_TUNNEL.md – a LAN mód továbbra is működik.`);
      this.set('error', mode === 'quick' ? null : this.url);
    });
    child.on('exit', (code) => {
      if (this.child === child) {
        this.child = null;
        if (code !== 0 && code !== null) log(`cloudflared kilépett (${code}).`);
        this.set('error', mode === 'quick' ? null : this.url);
      }
    });
  }

  stop(): void {
    const child = this.child;
    this.child = null;
    child?.kill();
  }
}
