// What makes a bot good or bad, as sliders the host can move. The difficulty levels are presets.
// Each trait: [lowest, highest, step].
export const TRAITS = {
  reach: [1, 5, 1], //      sets on the table it can take apart at once; the highest means the whole table
  patience: [1, 5, 1], //   how long it keeps looking for more in one turn
  notice: [30, 100, 5], //  chance, in percent, of noticing a useful tile on its rack
  math: [30, 100, 5], //    chance of adding up its tiles correctly for the opening
  habit: [0, 100, 5], //    how often its personality wins over the best move
  pace: [1, 5, 1], //       how quickly it moves; does not change how well it plays, so no level sets it
};
export const PACE = 3; // what a new room starts with
export const PRESETS = {
  1: { reach: 1, patience: 1, notice: 65, math: 60, habit: 40 },
  2: { reach: 1, patience: 2, notice: 75, math: 80, habit: 35 },
  3: { reach: 2, patience: 3, notice: 90, math: 90, habit: 25 },
  4: { reach: 3, patience: 4, notice: 95, math: 100, habit: 10 },
  5: { reach: 5, patience: 5, notice: 100, math: 100, habit: 0 },
};
// The level these traits belong to, or null for a mix of the host's own.
export const levelOf = traits => Number(Object.keys(PRESETS).find(l => Object.keys(PRESETS[l]).every(k => PRESETS[l][k] === traits[k]))) || null;
export const validTrait = (key, value) => {
  if (!Object.hasOwn(TRAITS, key) || !Number.isInteger(value)) return false;
  const [low, high, step] = TRAITS[key];
  return value >= low && value <= high && (value - low) % step === 0;
};
