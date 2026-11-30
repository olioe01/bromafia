import { GameRegistry } from '../core/GameRegistry';
import { fakeArtistModule } from './fake-artist';
import { fakinItModule } from './fakin-it';
import { spyfallModule } from './spyfall';

/** Itt regisztrálható új játékmód – a core-t nem kell módosítani. */
export function createGameRegistry(): GameRegistry {
  return new GameRegistry().register(spyfallModule).register(fakeArtistModule).register(fakinItModule);
}
