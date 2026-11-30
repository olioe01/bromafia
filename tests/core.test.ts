import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '@shared/constants/index';
import { PhaseManager } from '../server/src/core/PhaseManager';
import { ScoreManager } from '../server/src/core/ScoreManager';
import { SuspectVote } from '../server/src/core/SuspectVote';
import { TimerManager } from '../server/src/core/TimerManager';
import { VotingManager } from '../server/src/core/VotingManager';
import { GameError } from '../server/src/utils/errors';
import { guessMatches } from '../server/src/utils/text';
import { flush, makeRoomManager, roomWithPlayers } from './helpers';

describe('Szobák létrehozása', () => {
  it('biztonságos ábécéből álló, egyedi szobakódot generál', () => {
    const { manager } = makeRoomManager();
    const codes = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const { room } = manager.create(`H${i}`, '🎩');
      expect(room.code).toHaveLength(ROOM_CODE_LENGTH);
      for (const ch of room.code) expect(ROOM_CODE_ALPHABET).toContain(ch);
      codes.add(room.code);
    }
    expect(codes.size).toBe(200);
    expect(manager.size).toBe(200);
  });

  it('a létrehozó lesz a host', () => {
    const { manager } = makeRoomManager();
    const { room, player } = manager.create('Don', '🎩');
    expect(room.players.hostId).toBe(player.id);
    expect(room.view().players[0]?.isHost).toBe(true);
  });

  it('ismeretlen szobakód → ROOM_NOT_FOUND', () => {
    const { manager } = makeRoomManager();
    expect(() => manager.require('ZZZZZ')).toThrowError(GameError);
  });
});

describe('Játékosok csatlakozása', () => {
  it('csatlakozik, foglalt nevet elutasít (kis-nagybetű független)', () => {
    const { room } = roomWithPlayers(2);
    expect(room.players.count).toBe(2);
    expect(() => room.join('player1', '🐺')).toThrow('NAME_TAKEN');
  });

  it('max. 12 játékos', () => {
    const { room } = roomWithPlayers(12);
    expect(() => room.join('Tizenharmadik', '🐺')).toThrow('ROOM_FULL');
  });

  it('lezárt szobába nem lehet belépni', () => {
    const { room, host } = roomWithPlayers(3);
    room.setLocked(host.id, true);
    expect(() => room.join('Új', '🐺')).toThrow('ROOM_LOCKED');
  });

  it('futó meccs közben nem lehet csatlakozni', () => {
    const { room, host } = roomWithPlayers(4);
    room.startMatch(host.id);
    expect(() => room.join('Késő', '🐺')).toThrow('MATCH_IN_PROGRESS');
    room.endMatch(host.id);
  });

  it('a host nem kezdhet 3 főnél kevesebbel', () => {
    const { room, host } = roomWithPlayers(2);
    expect(() => room.startMatch(host.id)).toThrow('NOT_ENOUGH_PLAYERS');
  });
});

describe('Újracsatlakozás', () => {
  it('helyes tokennel visszakapja a játékost, rossz tokennel nem', () => {
    const { room, players } = roomWithPlayers(3);
    const p = players[1]!;
    room.disconnect(p.id, 'sock-1');
    expect(room.players.isConnected(p.id)).toBe(false);
    expect(() => room.resume(p.id, 'x'.repeat(43))).toThrow('INVALID_TOKEN');
    expect(() => room.resume(p.id, p.token.slice(0, -1))).toThrow('INVALID_TOKEN');
    const again = room.resume(p.id, p.token);
    room.connect(again.id, 'sock-new');
    expect(room.players.get(p.id)?.socketId).toBe('sock-new');
  });

  it('új socket esetén a régi kapcsolatot bontja', () => {
    const { room, players, disconnected } = roomWithPlayers(3);
    room.connect(players[1]!.id, 'sock-other');
    expect(disconnected).toContain('sock-1');
  });

  it('a régi socket lecsatlakozása nem dobja ki az új kapcsolatot', () => {
    const { room, players } = roomWithPlayers(3);
    room.connect(players[1]!.id, 'sock-new');
    room.disconnect(players[1]!.id, 'sock-1');
    expect(room.players.isConnected(players[1]!.id)).toBe(true);
  });
});

describe('Hostváltás', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('a lecsatlakozott host jogát türelmi idő után a következő aktív játékos kapja', () => {
    const { room, host, players } = roomWithPlayers(3);
    room.disconnect(host.id, 'sock-0');
    expect(room.players.hostId).toBe(host.id);
    vi.advanceTimersByTime(10_001);
    expect(room.players.hostId).toBe(players[1]!.id);
  });

  it('ha a host időben visszajön, megtartja a jogot', () => {
    const { room, host } = roomWithPlayers(3);
    room.disconnect(host.id, 'sock-0');
    vi.advanceTimersByTime(5_000);
    room.connect(host.id, 'sock-0b');
    vi.advanceTimersByTime(10_000);
    expect(room.players.hostId).toBe(host.id);
  });

  it('a türelmi idő alatt más játékos csatlakozása nem veszi el a host jogát', () => {
    const { room, host, players } = roomWithPlayers(3);
    room.disconnect(host.id, 'sock-0');
    room.disconnect(players[2]!.id, 'sock-2');
    room.connect(players[2]!.id, 'sock-2b');
    room.leave(players[1]!.id);
    expect(room.players.hostId).toBe(host.id);
    vi.advanceTimersByTime(10_001);
    expect(room.players.hostId).toBe(players[2]!.id);
  });

  it('kilépéskor azonnal átszáll', () => {
    const { room, host, players } = roomWithPlayers(3);
    room.leave(host.id);
    expect(room.players.hostId).toBe(players[1]!.id);
  });

  it('kézi átadás, és csak a host adhat át', () => {
    const { room, host, players } = roomWithPlayers(3);
    expect(() => room.transferHost(players[1]!.id, players[2]!.id)).toThrow('NOT_HOST');
    room.transferHost(host.id, players[2]!.id);
    expect(room.players.hostId).toBe(players[2]!.id);
  });

  it('lobbyban a sokáig lecsatlakozott játékos kikerül', () => {
    const { room, players } = roomWithPlayers(3);
    room.disconnect(players[2]!.id, 'sock-2');
    vi.advanceTimersByTime(3 * 60_000 + 1);
    expect(room.players.get(players[2]!.id)).toBeUndefined();
  });
});

describe('Host jogosultságok', () => {
  it('csak a host rúghat ki, módosíthat beállítást, indíthat játékot', () => {
    const { room, players, host } = roomWithPlayers(4);
    const guest = players[1]!;
    expect(() => room.kick(guest.id, players[2]!.id)).toThrow('NOT_HOST');
    expect(() => room.updateSettings(guest.id, room.settings)).toThrow('NOT_HOST');
    expect(() => room.startMatch(guest.id)).toThrow('NOT_HOST');
    expect(() => room.kick(host.id, host.id)).toThrow('NOT_ALLOWED');
    room.kick(host.id, players[3]!.id);
    expect(room.players.count).toBe(3);
  });

  it('a kirúgott játékos értesítést kap', async () => {
    const { room, host, players, sent } = roomWithPlayers(3);
    room.kick(host.id, players[2]!.id);
    await flush();
    expect(sent.some((s) => s.target === 'socket:sock-2' && s.event === 'room:kicked')).toBe(true);
  });
});

describe('Állapotgép és időzítők', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const table = { a: ['b'], b: ['c'], c: [] } as const;

  it('érvénytelen átmenetet elutasít', () => {
    const pm = new PhaseManager<'a' | 'b' | 'c'>(table, 'a', new TimerManager());
    expect(() => pm.transition('c')).toThrow(/Érvénytelen/);
    pm.transition('b');
    expect(pm.phase).toBe('b');
  });

  it('a fázis időkorlát lejártakor fut a timeout, és endsAt beállul', () => {
    const onTimeout = vi.fn();
    const pm = new PhaseManager<'a' | 'b' | 'c'>(table, 'a', new TimerManager());
    pm.transition('b', { durationMs: 5000, onTimeout });
    expect(pm.endsAt).toBeGreaterThan(Date.now());
    vi.advanceTimersByTime(4999);
    expect(onTimeout).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onTimeout).toHaveBeenCalledOnce();
  });

  it('fázisváltáskor a régi időzítő törlődik', () => {
    const onTimeout = vi.fn();
    const pm = new PhaseManager<'a' | 'b' | 'c'>(table, 'a', new TimerManager());
    pm.transition('b', { durationMs: 1000, onTimeout });
    pm.transition('c');
    vi.advanceTimersByTime(5000);
    expect(onTimeout).not.toHaveBeenCalled();
    expect(pm.endsAt).toBeNull();
  });

  it('TimerManager.dispose után nem indul új időzítő', () => {
    const tm = new TimerManager();
    const fn = vi.fn();
    tm.dispose();
    tm.set('x', 10, fn);
    vi.advanceTimersByTime(100);
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('Szavazás', () => {
  it('egy szavazó csak egyszer, csak érvényes jelöltre, önmagára nem', () => {
    const vm = new VotingManager(['a', 'b', 'c'], ['a', 'b', 'c']);
    expect(vm.cast('a', 'a')).toEqual({ ok: false, error: 'INVALID_TARGET' });
    expect(vm.cast('a', 'x')).toEqual({ ok: false, error: 'INVALID_TARGET' });
    expect(vm.cast('x', 'a')).toEqual({ ok: false, error: 'NOT_ALLOWED' });
    expect(vm.cast('a', 'b')).toEqual({ ok: true });
    expect(vm.cast('a', 'c')).toEqual({ ok: false, error: 'ALREADY_VOTED' });
  });

  it('egyértelmű győztes', () => {
    const vm = new VotingManager(['a', 'b', 'c'], ['a', 'b', 'c']);
    vm.cast('a', 'c');
    vm.cast('b', 'c');
    vm.cast('c', 'a');
    expect(vm.tally()).toMatchObject({ winner: 'c', isTie: false });
  });

  it('döntetlen → egyszeri újraszavazás a holtversenyben lévők között', () => {
    const onComplete = vi.fn();
    const onRevote = vi.fn();
    const sv = new SuspectVote({ voters: ['a', 'b', 'c', 'd'], candidates: ['a', 'b', 'c', 'd'], onComplete, onRevote });
    sv.cast('a', 'b');
    sv.cast('b', 'a');
    sv.cast('c', 'a');
    sv.cast('d', 'b');
    expect(onRevote).toHaveBeenCalledOnce();
    expect(sv.isRevote).toBe(true);
    expect(sv.view().candidates.sort()).toEqual(['a', 'b']);
    expect(sv.cast('a', 'c')).toEqual({ ok: false, error: 'INVALID_TARGET' });
    sv.cast('a', 'b');
    sv.cast('b', 'a');
    sv.cast('c', 'b');
    sv.cast('d', 'b');
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ accusedId: 'b', wasRevote: true }));
  });

  it('ismételt döntetlen → nincs vádlott', () => {
    const onComplete = vi.fn();
    const sv = new SuspectVote({ voters: ['a', 'b'], candidates: ['a', 'b'], onComplete, onRevote: () => {} });
    sv.cast('a', 'b');
    sv.cast('b', 'a');
    sv.cast('a', 'b');
    sv.cast('b', 'a');
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ accusedId: null }));
  });

  it('időtúllépéskor senki szavazata nélkül → nincs vádlott', () => {
    const onComplete = vi.fn();
    const sv = new SuspectVote({ voters: ['a', 'b'], candidates: ['a', 'b'], onComplete, onRevote: () => {} });
    sv.resolve();
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ accusedId: null }));
  });
});

describe('Pontozás és díjak', () => {
  const scoring = { impostorSurvive: 2, impostorSpecialWin: 3, correctVote: 1, crewWin: 1 };

  it('csapatgyőzelem + helyes szavazat', () => {
    const sm = new ScoreManager(scoring);
    const d = sm.applyRound(
      { winner: 'crew', impostorIds: ['i'], caughtIds: ['i'], votes: { a: 'i', b: 'i', i: 'a' }, impostorSpecialWin: false, headline: '', details: [] },
      ['a', 'b', 'i'],
    );
    expect(d).toEqual({ a: 2, b: 2, i: 0 });
  });

  it('impostor megússza + speciális győzelem', () => {
    const sm = new ScoreManager(scoring);
    const d = sm.applyRound(
      { winner: 'impostor', impostorIds: ['i'], caughtIds: [], votes: { a: 'b' }, impostorSpecialWin: true, headline: '', details: [] },
      ['a', 'b', 'i'],
    );
    expect(d).toEqual({ a: 0, b: 0, i: 5 });
  });

  it('noScore fordulóban nincs pont', () => {
    const sm = new ScoreManager(scoring);
    const d = sm.applyRound(
      { winner: 'crew', impostorIds: ['i'], caughtIds: [], votes: {}, impostorSpecialWin: false, headline: '', details: [], noScore: true },
      ['a', 'i'],
    );
    expect(d).toEqual({ a: 0, i: 0 });
  });

  it('díjak: bajnok, legjobb impostor, legtöbbször megvádolt', () => {
    const sm = new ScoreManager(scoring);
    sm.applyRound(
      { winner: 'impostor', impostorIds: ['i'], caughtIds: [], votes: { a: 'b', i: 'b' }, impostorSpecialWin: false, headline: '', details: [] },
      ['a', 'b', 'i'],
    );
    const awards = Object.fromEntries(sm.awards().map((a) => [a.id, a.playerId]));
    expect(awards.champion).toBe('i');
    expect(awards.bestImpostor).toBe('i');
    expect(awards.mostAccused).toBe('b');
  });
});

describe('Tippek egyeztetése', () => {
  it('ékezet- és kisbetű-független, 1 elütés belefér', () => {
    expect(guessMatches('elefant', ['Elefánt'])).toBe(true);
    expect(guessMatches('Elefánd', ['Elefánt'])).toBe(true);
    expect(guessMatches('zsiráf', ['Elefánt'])).toBe(false);
    expect(guessMatches('kocsi', ['Autó', 'Kocsi'])).toBe(true);
  });
});
