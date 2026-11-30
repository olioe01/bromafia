# Cloudflare Tunnel útmutató

A BRO MAFIA egyetlen porton (alap: `3000`) szolgálja ki a frontendet, az API-t és a WebSocketet,
ezért a tunnelnek csak egyetlen szolgáltatást kell továbbítania: `http://localhost:3000`.
A Cloudflare Tunnel natívan támogatja a WebSocketet – külön beállítás nem kell.

A tunnel **opcionális**: ha nincs `cloudflared`, vagy elindulni sem tud, a helyi hálózatos
(LAN) játék ugyanúgy működik.

## 1. `cloudflared` telepítése

| Rendszer | Parancs |
|---|---|
| Windows | `winget install --id Cloudflare.cloudflared` |
| macOS | `brew install cloudflared` |
| Debian/Ubuntu | lásd https://pkg.cloudflare.com/ (apt repó), vagy: `wget https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb && sudo dpkg -i cloudflared-linux-amd64.deb` |
| Egyéb Linux | bináris: https://github.com/cloudflare/cloudflared/releases → tedd a `PATH`-ba |

Ellenőrzés: `cloudflared --version`

## 2. LOCAL MODE (internet nélkül)

```bash
npm run build
npm run start
```

- A szerver kiírja a gép helyi IP-címét (pl. `http://192.168.1.23:3000`).
- A lobby QR-kódja automatikusan a LAN címre mutat, ha a hostot a `localhost`-on nyitottad meg.
- A telefonok ugyanarra a WiFi-re legyenek csatlakozva.
- Windows tűzfal első indításkor rákérdezhet: engedélyezd a **privát hálózaton**.
- Ha a telefon nem éri el: vendég WiFi-k gyakran tiltják az eszközök közti forgalmat
  („client isolation”) – ilyenkor használd a Quick Tunnelt vagy a telefon hotspotját.

## 3. QUICK TUNNEL MODE (ideiglenes publikus URL, fiók nélkül)

```bash
npm run tunnel
```

Mit csinál:
1. Ha még nincs production build, elkészíti.
2. Elindítja a szervert `TUNNEL_MODE=quick` módban.
3. A szerver elindítja: `cloudflared tunnel --no-autoupdate --url http://localhost:3000`.
4. A kimenetből kiolvassa a `https://<véletlen>.trycloudflare.com` címet, és ettől kezdve
   **ez kerül a QR-kódba** (`/api/info` → `publicUrl`). A lobby automatikusan frissül.

Tudnivalók:
- Az URL minden indításkor más.
- A Quick Tunnel tesztelésre / alkalmi játékra való, garantált rendelkezésre állás nélkül.
- Aki ismeri az URL-t és a szobakódot, be tud lépni → induláskor **zárd le a szobát** (🔒) a lobbyban.

## 4. NAMED TUNNEL MODE (állandó saját domain)

Kell hozzá: Cloudflare fiók és egy Cloudflare-nél kezelt domain.

### a) Dashboardos (token alapú) – ajánlott

1. Cloudflare Dashboard → **Zero Trust → Networks → Tunnels → Create a tunnel** → *Cloudflared*.
2. Nevezd el (pl. `bromafia`), és másold ki a **tokent** (a `cloudflared tunnel run --token …` parancsból).
3. **Public Hostname** hozzáadása: pl. `mafia.example.com` → Service: `HTTP` · `localhost:3000`.
4. `.env` (a repó gyökerében, **nem kerül commitba**):
   ```env
   PUBLIC_URL=https://mafia.example.com
   CLOUDFLARE_TUNNEL_TOKEN=eyJhIjoi...
   ```
5. Indítás:
   ```bash
   npm run tunnel:named
   ```

### b) CLI-s (névvel)

```bash
cloudflared tunnel login                      # böngészőben engedélyezés
cloudflared tunnel create bromafia            # credentials: ~/.cloudflared/<UUID>.json
cloudflared tunnel route dns bromafia mafia.example.com
```

`~/.cloudflared/config.yml`:

```yaml
tunnel: bromafia
credentials-file: /home/<felhasznalo>/.cloudflared/<UUID>.json
ingress:
  - hostname: mafia.example.com
    service: http://localhost:3000
  - service: http_status:404
```

`.env`:

```env
PUBLIC_URL=https://mafia.example.com
CLOUDFLARE_TUNNEL_NAME=bromafia
```

Indítás: `npm run tunnel:named`

## 5. Hitelesítő adatok

- **Soha ne commitold** a tunnel tokent vagy a `credentials-file`-t.
- A `.gitignore` kizárja: `.env`, `.env.*`, `.cloudflared/`, `*.pem`, `cloudflared-credentials*.json`.
- A token csak környezeti változóként jut el a `cloudflared` folyamathoz.

## 6. Hibaelhárítás

| Tünet | Megoldás |
|---|---|
| `cloudflared nem indítható` a logban | Nincs telepítve / nincs a `PATH`-ban. A LAN mód közben is működik. |
| A QR még a LAN címet mutatja | Quick módban a URL pár másodperc múlva érkezik; a lobby magától frissül. |
| Telefonon „Megszakadt a kapcsolat” | A tunnel újraindult; a kliens automatikusan újracsatlakozik és visszakapja a szerepét. |
| Named tunnel online, de 502 | Ellenőrizd, hogy a Public Hostname service `http://localhost:<PORT>` és a `PORT` egyezik. |
| Más porton futna | `PORT=4000 npm run tunnel` – a tunnel automatikusan ezt a portot használja. |

## 7. Ellenőrzött működés

A Quick Tunnel módot éles `cloudflared`-del teszteltük: a Socket.IO kliens **tisztán WebSocket
transporttal** csatlakozott a `*.trycloudflare.com` címen keresztül, szobát hozott létre és
megkapta a valós idejű állapotfrissítéseket; az SPA is betöltött (HTTP 200).
