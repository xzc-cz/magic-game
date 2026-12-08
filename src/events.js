// Moments of play, for the game's numbers on Patch: `patch.track(name, props)`, which only Patch's play page sends
// on (anywhere else it is not there, or does nothing). Each is a total, said once a fight, a match or a choice: never
// once a cast or a frame. What is said is how the game went, and nothing about who is playing.
//   mode_chosen      { mode }                          a way in is chosen on the title (sandbox, boss, practise, friend, quick)
//   quick_match      { result, seconds }               a quick match's looking ends: found, or gave_up
//   duel_ended       { result, seconds, top_spells }   a duel with another player ends, as this side saw it: won, lost or left
//   quality_picked   { quality, auto }                 the measure of quality is chosen: by the player, or found by the game
//   boss_started     { boss, level, practice }         a boss fight begins (level: easy, normal or hard)
//   boss_ended       { boss, level, practice, result, ... }   it ends: won, fell or left (main.js, `bout`)
//   hands_started    { result, seconds, gpu }          Hand casting asks for the camera: on, or why not (refused, none,
//                                                      busy, tracker, failed); gpu: whether its tracker runs on the card
//   hands_ended      { seconds, cleave, smite, explosion, zenith, vermilion, gaze, put_away, top_spells, why }
//                                                      how many of each were cast by hand, and how many begun were put
//                                                      away instead, since the last one. Said as it goes (why: still)
//                                                      after each minute of the hands on with something cast or put away
//                                                      in it, or two minutes with nothing, at most 120 a page; when the
//                                                      page goes out of sight (hidden); when the game is left (left).
//                                                      A minute apart at least, but for the last; never empty; they add
//                                                      up to the whole of it
// Patch takes strings, numbers and true or false, and drops an event with anything else in it: a prop with no value
// (null) is left out here instead, and a list is said as one string (`topOf`).

/** Says it, if Patch is here to hear it. Never throws, never waits. */
export function track(name, props = {}) {
  try {
    const kept = {};
    for (const k of Object.keys(props)) { const v = props[k]; if (v !== null && v !== undefined) kept[k] = v; }
    globalThis.patch?.track?.(name, kept);
  } catch { /* the game's numbers are never in the game's way */ }
}

/** The three that did the most, the most first, as one string ('zolt,blast,sun'): from { kind: how much }. */
export const topOf = (by) => Object.entries(by).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k).join(',');

/** Seconds, to a tenth. */
export const secs = (s) => Math.round(Math.max(0, s) * 10) / 10;
