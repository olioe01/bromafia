import type { GameId } from '@shared/constants/index';
import { fakeArtistClient } from './fake-artist';
import { fakinItClient } from './fakin-it';
import { spyfallClient } from './spyfall';
import type { ClientGameModule } from './types';

/** Új játékmód kliens oldala: egy sor itt. */
export const clientGames: Record<GameId, ClientGameModule> = {
  spyfall: spyfallClient,
  'fake-artist': fakeArtistClient,
  'fakin-it': fakinItClient,
};
