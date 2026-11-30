import type { ClientGameModule } from '../types';
import { FakeArtistDisplay, FakeArtistResultExtra } from './FakeArtistDisplay';
import { FakeArtistPlayer } from './FakeArtistPlayer';

export const fakeArtistClient: ClientGameModule = {
  id: 'fake-artist',
  Player: FakeArtistPlayer,
  Display: FakeArtistDisplay,
  ResultExtra: FakeArtistResultExtra,
};
