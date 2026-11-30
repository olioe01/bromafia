/**
 * Szerver oldalon generált, játékosoknak szóló szövegek (forduló-összegzők).
 * Új nyelv: azonos szerkezetű szótár + CONTENT_LANG alapján kiválasztás.
 */
export const hu = {
  crewWins: 'A banda nyert!',
  impostorWins: 'Az impostor nyert!',
  impostorsWin: 'Az impostorok nyertek!',
  aborted: 'A forduló megszakadt',
  abortedImpostorLeft: 'Az impostor elhagyta a játékot – a forduló pontozás nélkül véget ért.',
  caught: (name: string) => `${name} lebukott – ő volt az impostor.`,
  wrongAccusation: (name: string) => `${name} ártatlan volt! Az impostor megúszta.`,
  tie: 'Döntetlen szavazás – senkit sem vádoltatok meg, az impostor megúszta.',
  noVotes: 'Senki nem szavazott – az impostor megúszta.',
  impostorWas: (names: string) => `Impostor: ${names}`,
  spyfall: {
    location: (name: string) => `A helyszín: ${name}`,
    guessCorrect: (name: string, loc: string) => `${name} kitalálta a helyszínt (${loc})!`,
    guessWrong: (name: string, loc: string) => `${name} rosszul tippelt (${loc}) – lebukott.`,
  },
  fakeArtist: {
    word: (category: string, word: string) => `A titkos szó: ${word} (${category})`,
    guessCorrect: (name: string, guess: string) => `${name} lebukott, de kitalálta a szót: „${guess}” – így nyert!`,
    guessWrong: (name: string, guess: string) => `${name} lebukott, és a tippje („${guess}”) nem talált.`,
    noGuess: (name: string) => `${name} lebukott, és nem tippelt.`,
  },
  fakinIt: {
    prompts: (n: number) => `${n} feladatot játszottatok le.`,
  },
};

export type Messages = typeof hu;
export const messages: Messages = hu;
