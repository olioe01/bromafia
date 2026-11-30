import { FAKIN_IT_TASK_TYPES, type RoomSettings } from '@shared/types/index';

export function defaultSettings(packIds: string[]): RoomSettings {
  return {
    mode: 'quick',
    quickGame: 'spyfall',
    rounds: 3,
    championshipGames: ['spyfall', 'fake-artist', 'fakin-it'],
    impostorCount: 1,
    adultContent: false,
    maxContentLevel: 'spicy',
    drinkingMode: false,
    rotateImpostors: true,
    scoring: { impostorSurvive: 2, impostorSpecialWin: 2, correctVote: 1, crewWin: 1 },
    games: {
      spyfall: { showRoles: true, questioningSec: 420 },
      'fake-artist': { turnsPerPlayer: 2, turnTimeSec: 25, discussionSec: 60 },
      'fakin-it': {
        tasksPerRound: 3,
        taskTypes: [...FAKIN_IT_TASK_TYPES],
        packs: packIds.length ? packIds : ['normal'],
        explainSec: 45,
        textAnswerSec: 45,
      },
    },
  };
}
