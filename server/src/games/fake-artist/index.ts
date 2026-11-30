import type { GameModule } from '../../core/GameModule';
import { FakeArtistRound } from './FakeArtistRound';

export const fakeArtistModule: GameModule = {
  id: 'fake-artist',
  minPlayers: 3,
  maxPlayers: 12,
  maxImpostors: (n) => (n >= 9 ? 2 : 1),
  validate: (_s, content) => (content.drawWords().length >= 1 ? null : 'CONTENT_INVALID'),
  createRound: (ctx) => new FakeArtistRound(ctx),
};
