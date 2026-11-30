# BRO MAFIA – Roadmap

## ✅ v0.1 – első játszható verzió (cél: december 18.)

- [x] Architektúra, közös típusok, Socket.IO szerződés, zod sémák
- [x] Játékmotor: szobák, játékosok, host-jogok, explicit állapotgép, időzítők, titkos szavazás,
      döntetlenkezelés, pontozás, díjak, impostor-rotáció
- [x] Lobby: QR-kód, szobakód, készenlét, kirúgás, hostátadás, automatikus hostváltás, lezárás,
      újracsatlakozás tokennel
- [x] Spyfall (66 helyszín szerepekkel, kérdésötletek, impostor-tipp, szavazáskérés)
- [x] Fake Artist (valós idejű közös vászon, 1 vonal/kör, normalizált koordináták, 170 szó, utolsó tipp)
- [x] Fakin' It (5 feladattípus, 60/80/80 kérdés + saját csomag, szinkron visszaszámlálás, átugrás)
- [x] Quick Play és Party Championship, ivós mód (helyettesíthető), végeredmény és díjak
- [x] TV / kivetítő nézet
- [x] Tartalomszerkesztő (CRUD, ki/bekapcsolás, saját csomag, JSON import/export, játékmódok)
- [x] Cloudflare Tunnel: Quick és Named mód, dokumentáció
- [x] Fejlesztői tesztmód (több játékos egy gépről)
- [x] Vitest tesztek (egység + Socket.IO integráció)

## 🔜 v0.2 – finomhangolás a tesztbuli után

- [ ] Játékosok visszajelzése alapján időkorlátok és pontértékek hangolása
- [ ] Több Fakin' It kérdés (cél: 150+/csomag), társaságra szabott CUSTOM csomag feltöltése
- [ ] „Kérdés jelentése” gomb (rossz / túl durva kérdés megjelölése a szerkesztő számára)
- [ ] Spyfall: opcionális „második helyszínkészlet” (csak kiválasztott helyszínekkel játszani)
- [ ] Fake Artist: rajz mentése PNG-be a forduló végén (emlék a buliból)
- [ ] Hangerő-szabályzó és külön rezgés kapcsoló a felületen
- [ ] PWA manifest („Hozzáadás a kezdőképernyőhöz”)

## 🧪 v0.3 – új játékmódok (a GameModule interfészre építve)

A motor úgy készült, hogy új mód hozzáadásához a core-t ne kelljen módosítani
(lásd ARCHITECTURE.md 3.1):

- [ ] **Insider** – mindenki segít kitalálni egy szót, de egy bennfentes tudja a választ
- [ ] **Kvíz** – gyors, pontozott kvíz a csapatról
- [ ] **Reakciójáték** – ki nyomja meg leggyorsabban (szerveroldali időbélyeggel)
- [ ] **Memóriajáték** – rövid ideig látható minta felidézése

## 🌍 Később

- [ ] Angol nyelv (`client/src/i18n/en.ts`, `content/**/*.en.json`, `CONTENT_LANG=en`)
- [ ] Opcionális SQLite tárolás (statisztikák meccsek között, „all-time” ranglista) –
      a `ContentService` mögé cserélhető tárolóval
- [ ] Szoba-jelszó nyilvános (tunneles) játékhoz a lezárás mellett
- [ ] Docker image egyparancsos indításhoz

## Ismert korlátok / döntések

| Téma | Döntés |
|---|---|
| Állapot tárolása | Memóriában – szerver-újraindításkor a futó szobák elvesznek (partijátéknál elfogadható). |
| Rezgés iOS-en | A Safari nem támogatja a Vibration API-t → csak hang és vizuális jelzés. |
| Kamerás felismerés | Szándékosan nincs (spec). |
| Hang | Szintetizált WebAudio effektek; mobilon az első érintés után szólalnak meg (böngészőszabály). |
| Emoji avatarok | A rendszer emoji-betűtípusát használják – minden modern telefonon megjelennek. |
