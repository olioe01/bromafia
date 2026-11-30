import { resolve } from 'node:path';

export type TunnelMode = 'off' | 'quick' | 'named';

export interface AppConfig {
  port: number;
  host: string;
  devMode: boolean;
  contentDir: string;
  contentLang: string;
  staticDir: string;
  publicUrl: string | null;
  tunnelMode: TunnelMode;
  tunnelToken: string | null;
  tunnelName: string | null;
}

function bool(v: string | undefined, fallback: boolean): boolean {
  if (v === undefined || v === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const tunnel = (env.TUNNEL_MODE ?? 'off').toLowerCase();
  return {
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? '0.0.0.0',
    // Productionben alapértelmezetten KI.
    devMode: bool(env.DEV_MODE, false),
    contentDir: resolve(env.CONTENT_DIR ?? 'content'),
    contentLang: env.CONTENT_LANG ?? 'hu',
    staticDir: resolve(env.STATIC_DIR ?? 'dist/client'),
    publicUrl: env.PUBLIC_URL?.replace(/\/+$/, '') || null,
    tunnelMode: tunnel === 'quick' || tunnel === 'named' ? tunnel : 'off',
    tunnelToken: env.CLOUDFLARE_TUNNEL_TOKEN || null,
    tunnelName: env.CLOUDFLARE_TUNNEL_NAME || null,
  };
}
