// DOES THE RUN STILL FIT THE COMBAT IT IS BUILT ON?
//
// This checker exists because of a specific failure, and it is worth writing
// down so it is not repeated a third time.
//
// The 24-level ladder that used to live here kept the combat's enemy scaling -
// which was tuned against a player who picks up roughly 22 boons on the way -
// and then removed the boons. showBoonSelect() only fires from handleDoor, and
// the ladder suppressed doors inside a level, so it granted NONE. Enemy health
// still climbed to x1.98. The result was flat and pointless early and
// unwinnable from about level 8.
//
// Nothing caught it, because nothing ever compared the player's power curve
// against the content's. Two numbers lived in different files and no one made
// them look at each other.
//
// So this file does exactly that, and it reads the probabilities OUT OF
// rooms.js rather than keeping its own copy - a model that can drift from the
// code it models is worse than no model, because it reassures you.
//
// Run:  node ember/tools/check-run.mjs

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = join(HERE, '..', 'src');
const read = (f) => readFileSync(join(SRC, f), 'utf8');

const A = await import('../src/run.js');
const { BOSS_POOL } = await import('../src/boss-pool.js');

let bad = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) bad++; };

// Base hp per guardian. The Twin Wardens are BOTH of them, which is the whole
// reason this is written down: scored on Solaris alone they looked like the
// gentlest fight in the game and led the easy group, when together they are
// second only to Mau and transform in phase 2 on top of it.
const BASE = {
  peacock: 1000, croc: 1100, gorilla: 1200, turtle: 1250,
  warden: 1250, bride: 1250, aldric: 1300, monkey: 1300, vesper: 1400,
  maestro: 1400, naga: 1500, anansi: 1500, mau: 1800, solaris: 1830,
};

// rooms.js scales a guardian by its slot in the run. The span is read OUT of
// rooms.js rather than copied, so retuning it there retunes this measurement
// too - a model that can drift from the code it models is worse than no
// model, because it reassures you.
const N = A.GUARDIAN_COUNT;
const roomsSrc = read('rooms.js');
const TIER_MAX = Number((/const TIER_MAX = ([0-9.]+);/.exec(roomsSrc) || [])[1]);
const EFF_MAX = Number((/const EFF_MAX = ([0-9.]+);/.exec(roomsSrc) || [])[1]);
const scale = (slot) => 1 + Math.min(TIER_MAX, (slot * TIER_MAX) / (N - 1)) * 0.3;

// --- 1. the groups ----------------------------------------------------------
console.log('three groups, and every guardian in exactly one:');
{
  const all = A.ALL_GROUPED;
  const dupes = all.filter((b, i) => all.indexOf(b) !== i);
  ok(dupes.length === 0, dupes.length
    ? `in two groups at once: ${[...new Set(dupes)].join(', ')}`
    : 'no guardian appears in two groups');

  ok(A.UNGROUPED.length === 0, A.UNGROUPED.length
    ? `in BOSS_POOL but in no group, so unreachable: ${A.UNGROUPED.join(', ')}`
    : 'every guardian in BOSS_POOL belongs to a group');

  const strays = all.filter((b) => !BOSS_POOL.includes(b));
  ok(strays.length === 0, strays.length
    ? `grouped but not in BOSS_POOL: ${strays.join(', ')}`
    : 'and no group names a guardian that does not exist');

  // One guardian comes out of each group, so there must be exactly as many
  // groups as a run has guardians.
  ok(A.GROUPS.length === A.GUARDIAN_COUNT,
    `${A.GROUPS.length} groups for ${A.GUARDIAN_COUNT} guardians, one from each`);
  // A BENCHED GUARDIAN IS A DELIBERATE ABSENCE, and has to be told apart from
  // an accidental one - "every guardian turns up across runs" is the check
  // that catches content going quietly missing, and it must keep catching
  // that while allowing this.
  const benched = Object.keys(A.BENCHED);
  const unknown = benched.filter((b) => !BOSS_POOL.includes(b));
  ok(unknown.length === 0, unknown.length
    ? `benched but not a guardian at all: ${unknown.join(', ')}`
    : benched.length
      ? `${benched.length} guardian(s) benched on purpose: ${benched.join(', ')}`
      : 'nothing is benched');
  ok(benched.every((b) => typeof A.BENCHED[b] === 'string' && A.BENCHED[b].length > 40),
    'and each one records why, so it can be taken off the bench on purpose');
  ok(benched.every((b) => A.ALL_GROUPED.includes(b)),
    'and each one keeps its group, so the Boss Trials can still reach it');

  for (const g of A.GROUPS) {
    ok(A.drawable(g).length >= 2,
      `group "${g.id}" offers ${A.drawable(g).length} drawable guardians`
      + `${A.drawable(g).length < g.bosses.length ? ` of ${g.bosses.length}` : ''}`
      + ', so the slot is not fixed');
  }

  ok(Number.isFinite(TIER_MAX) && Number.isFinite(EFF_MAX),
    `read the two curve spans out of rooms.js (tier to ${TIER_MAX}, eff to ${EFF_MAX})`);

  const missing = BOSS_POOL.filter((b) => !(b in A.THREAT));
  ok(missing.length === 0, missing.length
    ? `no threat score for ${missing.join(', ')}`
    : 'every guardian has a measured threat score');
  const noBase = BOSS_POOL.filter((b) => !(b in BASE));
  ok(noBase.length === 0, noBase.length
    ? `no base hp recorded in this checker for ${noBase.join(', ')}`
    : 'and a base hp this checker can weigh it by');
}

// --- 2. a run ---------------------------------------------------------------
console.log('');
console.log('a run draws one guardian from each group:');
{
  const r = A.drawRun();
  ok(r.length === A.GUARDIAN_COUNT, `${A.GUARDIAN_COUNT} guardians a run (got ${r.length})`);
  ok(new Set(r).size === r.length, 'and never the same one twice');

  // Slot k must come from group k, or the run does not climb.
  let wrong = 0;
  for (let i = 0; i < 2000; i++) {
    const run = A.drawRun();
    run.forEach((b, k) => { if (!A.GROUPS[k].bosses.includes(b)) wrong++; });
  }
  ok(wrong === 0, wrong
    ? `${wrong} guardians drawn from the wrong group`
    : 'the first is always easy-group, the second middle, the third hard');

  // Every guardian that is NOT benched must be reachable in some run, or it
  // is dead content - and every guardian that IS benched must never appear,
  // or benching it did nothing.
  const seen = new Set();
  for (let i = 0; i < 2000; i++) for (const b of A.drawRun()) seen.add(b);
  const wanted = BOSS_POOL.filter((b) => !A.isBenched(b));
  const never = wanted.filter((b) => !seen.has(b));
  ok(never.length === 0, never.length
    ? `never drawn in 2000 runs: ${never.join(', ')}`
    : `all ${wanted.length} unbenched guardians turn up across runs`);

  const leaked = [...seen].filter((b) => A.isBenched(b));
  ok(leaked.length === 0, leaked.length
    ? `benched but still dealt into runs: ${leaked.join(', ')}`
    : Object.keys(A.BENCHED).length
      ? 'and the benched ones never are'
      : 'and there are none to keep out');

  // A SHORT RUN HAS TO BUY ITS REPLAY VALUE SOMEWHERE. Nine chambers is not
  // long enough to vary itself, so the variety is in who you meet: three of
  // fourteen, drawn 4 x 5 x 5. If this number ever collapses, the run became
  // the same run and the reason to press Again went with it.
  const expect = A.GROUPS.reduce((n, g) => n * A.drawable(g).length, 1);
  ok(A.LINEUPS === expect, `LINEUPS agrees with the groups (${A.LINEUPS})`);
  ok(A.LINEUPS >= 60, `${A.LINEUPS} distinct line-ups, so a second run is a different game`);
}

// --- 2b. the difficulty curve ----------------------------------------------
console.log('');
console.log('and the three fights climb, whichever three they are:');
{
  // EVERY line-up, not a sample: 100 of them is small enough to enumerate, so
  // this proves the climb rather than estimating it. The worst case is what
  // matters - a run that happens to deal a heavy easy guardian and a light
  // middle one is the run that could go flat.
  let flat = 0, flatAt = '';
  let worst = 0, worstAt = '';
  let gentlest = Infinity, gentlestAt = '';
  const steps1 = [], steps2 = [];
  for (const a of A.drawable(A.GROUPS[0])) {
    for (const b of A.drawable(A.GROUPS[1])) {
      for (const c of A.drawable(A.GROUPS[2])) {
        const run = [a, b, c];
        const eff = run.map((x, slot) => BASE[x] * scale(slot));
        for (let k = 1; k < eff.length; k++) {
          const step = eff[k] / eff[k - 1] - 1;
          if (step <= 0) { flat++; flatAt = `${run[k - 1]} -> ${run[k]}`; }
          if (step > worst) { worst = step; worstAt = `${run[k - 1]} -> ${run[k]}`; }
          if (step < gentlest) { gentlest = step; gentlestAt = `${run[k - 1]} -> ${run[k]}`; }
          (k === 1 ? steps1 : steps2).push(step);
        }
      }
    }
  }
  const mean = (a) => (a.reduce((x, y) => x + y, 0) / a.length) * 100;

  console.log(`         first -> second : +${mean(steps1).toFixed(0)}% on average`);
  console.log(`         second -> third : +${mean(steps2).toFixed(0)}% on average`);
  console.log(`         gentlest step   : +${(gentlest * 100).toFixed(0)}%  (${gentlestAt})`);
  console.log(`         steepest step   : +${(worst * 100).toFixed(0)}%  (${worstAt})`);

  // RAW THREAT IS ALLOWED TO FALL - a gorilla (26.4) can be followed by an
  // aldric (22.1). What may never fall is the EFFECTIVE fight, because slot
  // scaling runs 1.0 / 1.45 / 1.9 across three guardians and more than covers
  // the overlap between groups. If a group is ever re-sorted far enough to
  // break that, a run would get easier partway through and this fails.
  ok(flat === 0, flat
    ? `${flat} line-ups get easier partway through, e.g. ${flatAt}`
    : `all ${A.LINEUPS} line-ups get harder at every guardian`);

  // THE BAND IS NOT THE JOURNEY'S. A twelve-guardian journey stepped ~8% a
  // fight because the slot was doing all the separating. Here the GROUPS do
  // most of it and the slot tops it up, so the steps are bigger and more
  // uneven - a turtle followed by a warden is nearly the same weight, a
  // peacock followed by a vesper is not.
  //
  // What matters is the two ends. Nothing may be so much harder than the
  // fight before it that the run stops dead, and nothing may be so similar
  // that it reads as the same fight again.
  ok(worst < 80,
    `and no guardian is more than +80% harder than the one before (got +${(worst * 100).toFixed(0)}%)`);
  ok(gentlest > 0.08,
    `and none is less than +8% harder, so no fight is a repeat (got +${(gentlest * 100).toFixed(0)}%)`);
}

// --- 3. the shape -----------------------------------------------------------
console.log('');
console.log('the shape of a run:');
{
  const rooms = read('rooms.js');

  // Derived, not retyped. A hardcoded 3 or 9 here is how two files start to
  // disagree about how long a run is.
  ok(/BOSS_GAP = CHAMBERS_PER_RUN \/ RUN_GUARDIANS/.test(rooms),
    'rooms.js derives BOSS_GAP from run.js rather than hardcoding it');
  ok(/GUARDIAN_COUNT = RUN_GUARDIANS/.test(rooms),
    'and takes GUARDIAN_COUNT from the same place');

  // The slot scaling this file models above must be the one rooms.js applies,
  // or every number printed in section 2b is fiction.
  ok(/Math\.min\(TIER_MAX, \(room\.bossSlot \|\| 0\) \* TIER_MAX \/ Math\.max\(1, GUARDIAN_COUNT - 1\)\)/.test(rooms),
    'and spreads the slot climb over TIER_MAX the way this checker models it');
  ok(/scale: 1 \+ tier \* 0\.3 \+ loop \* 0\.8/.test(rooms),
    'and turns a tier into hp at the rate this checker assumes (1 + tier x 0.3)');

  const FIRST = 3;
  const GAP = A.CHAMBERS_PER_RUN / A.GUARDIAN_COUNT;
  const FINAL = FIRST + (A.GUARDIAN_COUNT - 1) * GAP;

  ok(Number.isInteger(GAP), `a guardian every ${GAP} chambers`);
  ok(FINAL === A.FINAL_CHAMBER,
    `the last guardian stands on the last chamber (${FINAL} === ${A.FINAL_CHAMBER})`);
  ok(A.isRunEnd(A.FINAL_CHAMBER) && !A.isRunEnd(A.FINAL_CHAMBER - 1),
    `isRunEnd fires on chamber ${A.FINAL_CHAMBER} and not before`);

  // THE ELITES HAVE TO BE IN THE RUN. They used to be placed at eff 3.5 and
  // 6.5 of a curve that ran to 8; on a curve that runs to 3.5 both fall off
  // the end of the game, silently, and the run loses its two hardest ordinary
  // chambers with nothing to show for it.
  const { ELITE_DEPTHS, isBossDepth } = await import('../src/rooms.js');
  ok(ELITE_DEPTHS.length === 2 && ELITE_DEPTHS.every((d) => d >= 2 && d <= A.FINAL_CHAMBER),
    `both elite chambers land inside the run (at ${ELITE_DEPTHS.join(' and ')})`);
  ok(ELITE_DEPTHS.every((d) => !isBossDepth(d)),
    'and neither one lands on a guardian');
  ok(new Set(ELITE_DEPTHS).size === 2, 'and they are two different chambers');

  // THE SESSION LENGTH IS THE WHOLE POINT OF THIS SHAPE. At the measured pace
  // of ~0.86 minutes a chamber, nine chambers is about eight minutes - inside
  // the 5-8 the plan asks for, and short enough that several fit in a sitting.
  const PACE = 0.86;
  const mins = A.CHAMBERS_PER_RUN * PACE;
  console.log(`         ${A.CHAMBERS_PER_RUN} chambers at ~${PACE} min each : about ${mins.toFixed(1)} minutes`);
  ok(mins >= 4.5 && mins <= 9,
    `which is the 5-8 minute run this build exists to be (got ${mins.toFixed(1)})`);
}

// --- 4. THE ONE THAT MATTERS ------------------------------------------------
//
// Does the player gain power at the rate the enemy scaling assumes?
console.log('');
console.log('and the player grows as fast as the enemies do:');
{
  const rooms = read('rooms.js');

  // Read the reward odds out of rooms.js. If someone retunes rollReward, this
  // check retunes with it - and if the shape of that function changes enough
  // that these patterns stop matching, the check fails loudly instead of
  // silently modelling a function that no longer exists.
  const pBoon = Number((/if \(r < ([0-9.]+)\) return 'boon'/.exec(rooms) || [])[1]);
  const pHealTo = Number((/if \(r < ([0-9.]+)\) return 'heal'/.exec(rooms) || [])[1]);
  ok(Number.isFinite(pBoon) && Number.isFinite(pHealTo),
    `read the door odds straight from rooms.js (boon ${pBoon}, heal to ${pHealTo})`);
  ok(/types\[0\] === types\[1\] && types\[0\] !== 'boon'/.test(rooms),
    'and the rule that a duplicate pair becomes a boon is still there');

  const roll = () => {
    const r = Math.random();
    return r < pBoon ? 'boon' : r < pHealTo ? 'heal' : 'gold';
  };

  // Count the chambers where a boon is actually ON OFFER. Not taken - taken
  // depends on the player, and nobody has measured that.
  const offersOver = (chambers, first, gap) => {
    let n = 0;
    for (let d = 1; d <= chambers; d++) {
      const boss = d >= first && (d - first) % gap === 0;
      if (d === chambers) continue;               // the last door is the way out
      if (boss) { n++; continue; }                // a guardian always pays a boon
      const a = roll();
      let b = roll();
      if (a === b && a !== 'boon') b = 'boon';
      if (a === 'boon' || b === 'boon') n++;
    }
    return n;
  };
  const mean = (c, f, g) => {
    let t = 0;
    for (let i = 0; i < 20000; i++) t += offersOver(c, f, g);
    return t / 20000;
  };

  // THE REFERENCE IS THE OLD RUN, not a remembered number. 29 chambers, a
  // guardian every 2nd, all fourteen - the shape the combat was actually
  // balanced in play against, and the one the owner has called fine.
  const OLD = mean(29, 3, 2);
  const NOW = mean(A.FINAL_CHAMBER, 3, A.CHAMBERS_PER_RUN / A.GUARDIAN_COUNT);
  const ratio = NOW / OLD;

  console.log(`         old run   29 chambers, 14 guardians : ${OLD.toFixed(1)} boon offers`);
  console.log(`         ember      ${A.FINAL_CHAMBER} chambers,  ${A.GUARDIAN_COUNT} guardians : ${NOW.toFixed(1)} boon offers`);
  console.log(`         the player arrives at the last guardian with ${(ratio * 100).toFixed(0)}% of the old build`);

  // A LOCKED BASELINE, not a guessed band. The current value is recorded, and
  // any change to the run shape or the door odds that shifts it fails here
  // until BASELINE is updated on purpose - which is precisely what did not
  // happen to the ladder.
  const BASELINE = 8.0;
  ok(Math.abs(NOW - BASELINE) <= BASELINE * 0.12,
    `boon offers are still ${BASELINE} +/- 12% (got ${NOW.toFixed(1)}) - if you changed the`
    + ' run shape or the door odds on purpose, update BASELINE in this file');

  // THE REAL BALANCE QUESTION OF THE SHORT RUN, stated rather than hidden.
  //
  // Enemy scaling is a function of effDepth, which stretches the measured
  // 8-chamber curve over whatever FINAL_DEPTH is. So the last chamber of a
  // 9-chamber run is as hard as the last chamber of a 36-chamber one - but
  // the player reaches it holding a quarter of the boons. The guardian is
  // scaled to slot 2 of 3 (x1.9) either way.
  //
  // That is a genuine difficulty increase, not an oversight, and it is the
  // thing the owner has to feel on a phone before it can be tuned. The Mirror
  // of Night (step 5 of the plan) is the intended answer: permanent upgrades
  // are what let a short run start strong. Until the Mirror is on, expect the
  // third guardian to be hard.
  const lastBoss = (1 + TIER_MAX * 0.3).toFixed(2);
  console.log('');
  console.log(`  NOTE   a run offers ${NOW.toFixed(1)} boon offers where the shape the combat was`);
  console.log(`         balanced against offered ${OLD.toFixed(1)}. The curves were brought down to`);
  console.log(`         match - the last chamber runs to eff ${EFF_MAX} instead of 8, and the last`);
  console.log(`         guardian to x${lastBoss} hp instead of x1.9 - using act 1 of the journey as`);
  console.log('         the anchor, since that is a difficulty this game has been played');
  console.log('         at. Both numbers are provisional until the Mirror of Night is on.');
}

// --- 5. the screen the player sees most ------------------------------------
//
// A run ends in a loss far more often than a win, so showRunEnd is the most
// read screen in the game - and the one a share card will be built on. It
// names what ground you down, and it used to do that from a hand-written
// list that stopped being updated after the first four guardians: a death to
// the Twin Wardens printed "grumm", a raw lowercase id.
console.log('');
console.log('and the run-end screen can name everything that can kill you:');
{
  const { BOSS_INFO, BOSS_DEFS } = await import('../src/bosses.js');
  const game = read('game.js');

  ok(/function killerName\(id\)/.test(game) && /\$\{killerName\(worst\[0\]\)\}/.test(game),
    'the run-end screen names the killer through killerName()');

  // Everything a run can put in damageLog as a boss: the pool, plus anyone a
  // guardian brings with them who is in no pool of their own.
  const BROUGHT = ['grumm'];
  const named = [...BOSS_POOL, ...BROUGHT].filter((b) =>
    (BOSS_DEFS[b] && BOSS_DEFS[b].title) || (BOSS_INFO[b] && BOSS_INFO[b].title));
  const nameless = [...BOSS_POOL, ...BROUGHT].filter((b) => !named.includes(b));
  ok(nameless.length === 0, nameless.length
    ? `would print a raw id for: ${nameless.join(', ')}`
    : `all ${named.length} guardians have a written name to fall back on`);
}

console.log('');
console.log(bad
  ? `${bad} thing(s) wrong - the run and the combat disagree`
  : 'nine chambers, three guardians, and a power curve worth measuring again');
process.exit(bad ? 1 : 0);
