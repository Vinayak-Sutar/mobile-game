// ONE RUN: NINE CHAMBERS, THREE GUARDIANS, FIVE TO EIGHT MINUTES.
//
// This file used to describe a journey in three acts - 36 chambers, twelve
// guardians, about half an hour, with a save between acts so it could be put
// down. That is a good shape for a game someone has decided to play. It is the
// wrong shape for this one.
//
// Ember is for a portal where a stranger arrives from a grid of tiles and
// gives the game about a minute to earn the next ten. The platform ranks on
// three measured numbers - how many are still playing after one minute, how
// long the average session is, and how many come back the next day - and a
// thirty-minute commitment serves none of them. A five-minute run served all
// three: it can be finished in the first sitting, several fit inside a ten
// minute session, and finishing one is a reason to start another.
//
// So a run is nine chambers with a guardian every third:
//
//   chambers 1-2    then a guardian from the EASY group   at chamber 3
//   chambers 4-5    then a guardian from the MIDDLE group at chamber 6
//   chambers 7-8    then a guardian from the HARD group   at chamber 9
//
// ONE GUARDIAN FROM EACH GROUP, which is what makes the run rise: the three
// fights are drawn from three different difficulty tiers, so they do not feel
// like the same fight three times. And because it is one of four, then one of
// five, then one of five, there are 100 distinct guardian line-ups. You meet
// three of the fourteen, so the second run is a different game from the first.
// That is the replay value a short run has to buy somewhere, and drawing it
// from a cast that already exists costs nothing to build.
//
// WHAT WENT WITH THE ACTS. The act-end screen, the mid-run save and the
// "retry this act" path are all gone. They existed to make a long run
// survivable; a five-minute run does not need to be survived, it needs to be
// repeatable. Death goes straight back to the weapon select.

import { BOSS_POOL } from './boss-pool.js';

/** Chambers in a run. The last one is the last guardian. */
export const CHAMBERS_PER_RUN = 9;

/** Guardians in a run: one drawn from each group. */
export const GUARDIAN_COUNT = 3;

/**
 * Each guardian's own weight, as base hp x base damage, read out of
 * bosses.js and enemies.js. Thousands, rounded.
 *
 * Measured, not guessed, and the measurement is worth redoing whenever a
 * guardian's numbers change. It is what the groups below are sorted on, and
 * what tools/check-run.mjs uses to prove the three fights of a run rise.
 *
 * WHAT IT DOES NOT MEASURE, written down because it has now cost something.
 * hp x damage is how much punishment a guardian absorbs and deals. It says
 * nothing about the SHAPE of the fight. Solenne scores 18.0 - the lowest in
 * the game, 1000 hp and the softest hit - and plays as one of the hardest,
 * because she is a bullet-hell pattern: she spawns eyeorb turrets that spin
 * slow spirals to fill the arena, and dodging a pattern does not get easier
 * because the thing throwing it is made of paper.
 *
 * So a low THREAT means a short fight, not a forgiving one. Where the two
 * disagree, the fight wins, and the guardian goes on the bench below until
 * it is reworked.
 */
export const THREAT = {
  peacock: 18.0, croc: 22.0, turtle: 22.5, gorilla: 26.4,
  aldric: 22.1, warden: 22.5, bride: 22.5, monkey: 23.4, vesper: 23.8,
  naga: 25.5, maestro: 28.0, anansi: 28.5,
  // THE TWIN WARDENS ARE TWO BOSSES. Solaris alone is 780 hp and the gentlest
  // thing in the game, which is how they once ended up leading the easy group
  // - the first scoring counted Solaris and forgot Grumm's 1050 entirely.
  // Together they are 32.4, second only to Mau, and they transform in phase 2
  // on top of that.
  solaris: 32.4,
  mau: 34.2,
};

/**
 * The three groups, easiest first. One guardian comes out of each, in order.
 *
 * GROUPED ON EVIDENCE, NOT FEEL, because nothing in the code had an opinion
 * about which guardian is hard. Two measurable signals agreed:
 *
 *   where it lives   The four in `easy` are the original guardians, defined
 *                    inline in bosses.js with no file of their own. The ten
 *                    in `middle` and `hard` each have a dedicated file with
 *                    10 to 17 named moves. That is a real complexity gap.
 *   threat           base hp x base damage, the table above.
 *
 * This is MEANT to be edited. Moving a guardian between groups is one line
 * here and changes nothing else, which is the point: the 24-level ladder died
 * because a balance assumption was buried in code nobody reread.
 */
/**
 * Guardians withheld from the draw, with the reason.
 *
 * They stay in BOSS_POOL and in their group above, so the Boss Trials screen
 * can still reach them - which is the whole point, because a benched fight is
 * one that is going to be reworked and the rework has to be testable. They
 * are simply never dealt into a run.
 *
 * Taking one off the bench is deleting its line. Nothing else needs to move.
 */
export const BENCHED = {
  peacock:
    'Solenne is the first guardian a run can meet, at chamber 3, on about two '
    + 'boons - and she is a bullet-hell fight whose eyeorb turrets fill the '
    + 'arena with spirals. The owner found her the hardest fight in the build '
    + 'while THREAT ranked her the gentlest. Benched until the boss rework.',
};

/** Is this guardian currently dealt into runs? */
export const isBenched = (b) => b in BENCHED;

/** A group's guardians that a run can actually draw. */
export const drawable = (g) => g.bosses.filter((b) => !isBenched(b));

export const GROUPS = [
  {
    id: 'easy',
    name: 'The Outer Ash',
    // The simple ones: no dedicated boss file, one creature, no phase change.
    bosses: ['peacock', 'croc', 'turtle', 'gorilla'],
  },
  {
    id: 'middle',
    name: 'The Deep Ash',
    // The Warden has two phase breaks; the other three run 11-17 moves each.
    bosses: ['warden', 'aldric', 'bride', 'monkey', 'vesper'],
  },
  {
    id: 'hard',
    name: 'The Last Ash',
    // The heaviest, including the Twin Wardens - a duo with two phase-two
    // transformations, which is not a first fight whatever Solaris weighs
    // on his own.
    bosses: ['naga', 'maestro', 'anansi', 'mau', 'solaris'],
  },
];

/** Chambers 1-9. The last chamber is the last guardian. */
export const FINAL_CHAMBER = CHAMBERS_PER_RUN;

/** Is this the chamber that ends the run? */
export const isRunEnd = (depth) => depth >= FINAL_CHAMBER;

/**
 * The three guardians of one run, in the order they will be met.
 *
 * One from each group, in group order, so the run climbs from the simplest
 * cast to the heaviest. The result slots straight into `world.bossOrder`,
 * which rooms.js indexes by guardian number.
 *
 * Note that raw THREAT does not have to rise across the three - a gorilla
 * (26.4) can be followed by an aldric (22.1). It rises anyway, because
 * rooms.js scales a guardian by its slot and the slot multiplier runs
 * 1.0 / 1.45 / 1.9 across a three-guardian run. check-run.mjs proves the
 * EFFECTIVE climb rather than assuming the raw one.
 */
export function drawRun() {
  return GROUPS.map((g) => {
    const pool = drawable(g);
    return pool[Math.floor(Math.random() * pool.length)];
  });
}

/** How many distinct line-ups a run can deal. For the checker, and for copy. */
export const LINEUPS = GROUPS.reduce((n, g) => n * drawable(g).length, 1);

/** Every guardian that can be drawn - for the checker, and for a bestiary. */
export const ALL_GROUPED = GROUPS.flatMap((g) => g.bosses);

/** Guardians in the pool that no group claims. Should always be empty. */
export const UNGROUPED = BOSS_POOL.filter((b) => !ALL_GROUPED.includes(b));
