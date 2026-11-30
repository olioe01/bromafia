import type { GameModule } from '../../core/GameModule';
import { FakeArtistRound } from './FakeArtistRound';

export const fakeArtistModule: GameModule = {
  id: 'fake-artist',
  minPlayers: 3,
  maxPlayers: 12,
  maxImpostors: (n) => (n >= 9 ? 2 : 1),
  createRound: (ctx) => new FakeArtistRound(ctx),
};
