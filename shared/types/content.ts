import type { ContentLevel, GameId } from '../constants/index';
import type { FakinItTaskType } from './room';

export interface SpyfallLocation {
  id: string;
  name: string;
  roles: string[];
  enabled: boolean;
}

export interface SpyfallContent {
  locations: SpyfallLocation[];
  /** Kérdésötletek, ha a kérdezőnek nem jut eszébe semmi. */
  questions: string[];
}

export interface DrawWord {
  id: string;
  word: string;
  category: string;
  /** Elfogadható alternatív alakok az impostor tippjéhez. */
  aliases: string[];
  difficulty: 1 | 2 | 3;
  enabled: boolean;
}

export interface FakeArtistContent {
  words: DrawWord[];
}

export interface FakinItQuestion {
  id: string;
  type: FakinItTaskType;
  /** A normál játékosok utasítása / kérdése. */
  prompt: string;
  /** Amit az impostor lát (TEXT típusnál egy hasonló, de eltérő kérdés). */
  impostorPrompt: string;
  category: string;
  difficulty: 1 | 2 | 3;
  level: ContentLevel;
  enabled: boolean;
}

export interface FakinItPack {
  id: string;
  name: string;
  level: ContentLevel;
  custom: boolean;
  questions: FakinItQuestion[];
}

export interface DrinkingContent {
  challenges: string[];
}

export interface GamesConfig {
  enabled: Record<GameId, boolean>;
}

export type ContentKind = 'spyfall' | 'fake-artist' | 'fakin-it' | 'drinking' | 'games';

export interface ContentBundle {
  spyfall: SpyfallContent;
  fakeArtist: FakeArtistContent;
  fakinIt: FakinItPack[];
  drinking: DrinkingContent;
  games: GamesConfig;
}
