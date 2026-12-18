// Every guardian in the game. A run fights THREE of them, one drawn from each
// difficulty group in run.js, so adding a boss here lengthens no run - it adds
// a face a run might show instead. The Boss Trials screen offers all of them.
// No imports: rooms.js reads this while loading.
//
// Benching one (too hard, awaiting a rework) is run.js's BENCHED, not this
// list: a benched guardian stays here so the Trials can still reach it.
export const BOSS_POOL = ['turtle', 'croc', 'gorilla', 'peacock', 'vesper', 'naga', 'solaris', 'aldric', 'bride', 'warden', 'monkey', 'maestro', 'mau', 'anansi'];
// On hold (owner, design and balance to be reworked): 'grandmaster' (boss-chess.js).
