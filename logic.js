// Program + progression rules. No DOM here, so it can be tested with Node.
(function (root) {
  // ex: [name, sets, repLow, repHigh, increment(lb), type, priority, old log note]
  // type: c = compound (never below 1 RIR), i = isolation, b = bodyweight/core
  // priority = may earn extra sets late in the block
  const DAYS = [
    { id: 'mon', dow: 1, name: 'Glutes & Hamstrings (Heavy)', lower: true, slots: [
      ['Barbell Hip Thrust', 4, 6, 10, 10, 'c', true, '2x45 and 25'],
      ['Seated Leg Curl', 3, 10, 15, 5, 'i', true, '80'],
      ['Cable Pull-Through', 3, 10, 15, 5, 'c', false, '80'],
      ['Dumbbell Reverse Lunge (long stride)', 3, 8, 12, 5, 'c', false, '45 and 10s'],
      ['Straight-Leg Cable Kickback', 3, 12, 15, 2.5, 'i', false, '30'] ] },
    { id: 'tue', dow: 2, name: 'Shoulders & Back (Delts)', slots: [
      ['Seated Dumbbell Shoulder Press (back supported)', 4, 8, 10, 5, 'c', false, '30'],
      ['Wide-Grip Lat Pulldown', 4, 8, 12, 5, 'c', false, '90'],
      ['Single-Arm Cable Row', 3, 10, 12, 5, 'c', false, '40'],
      ['Cable Lateral Raise', 4, 15, 20, 2.5, 'i', false, '12s with dumbbells'],
      ['Reverse Pec Deck', 3, 12, 15, 5, 'i', false, '20'],
      ['Face Pull', 3, 15, 20, 5, 'i', false, '70'] ] },
    { id: 'thu', dow: 4, name: 'Glutes & Quads (Volume)', lower: true, slots: [
      ['Leg Press (feet high and wide)', 4, 10, 12, 10, 'c', true, '3 45s'],
      ['Bulgarian Split Squat', 3, 10, 12, 5, 'c', false, '45, go up'],
      ['Belt Squat', 3, 8, 12, 10, 'c', false],
      ['Leg Extension', 3, 12, 15, 5, 'i', false, '165, start 105'],
      ['Seated Leg Curl', 2, 10, 15, 5, 'i', false, '80'],
      ['Machine Hip Abduction', 4, 15, 25, 5, 'i', true, '30'] ] },
    { id: 'fri', dow: 5, name: 'Chest, Shoulders & Arms', slots: [
      ['Incline Dumbbell Press', 4, 8, 10, 5, 'c', false, '30'],
      ['Cable Chest Fly (slight incline)', 3, 12, 15, 5, 'i', false, '20'],
      ['Dumbbell Lateral Raise', 4, 15, 20, 2.5, 'i', false, '10'],
      ['EZ-Bar Preacher Curl', 3, 10, 12, 2.5, 'i', false, '17.5'],
      ['Overhead Rope Triceps Extension (seated)', 3, 12, 15, 5, 'i', false, '60'],
      ['Hammer Curl (superset with pushdown)', 2, 12, 15, 5, 'i', false, '50'],
      ['Cable Triceps Pushdown', 2, 12, 15, 5, 'i', false, '50'],
      ['Pallof Press', 3, 8, 12, 5, 'i', false] ] },
    { id: 'sat', dow: 6, name: 'Glutes & Posterior Chain (Stretch)', lower: true, slots: [
      ['Dumbbell Step-Up', 3, 10, 12, 5, 'c', true, '50'],
      ['Single-Leg Press', 3, 10, 15, 10, 'c', false],
      ['Machine Hip Thrust (feet narrow, squeeze)', 3, 15, 20, 10, 'c', true, '60'],
      ['Seated Leg Curl', 3, 10, 15, 5, 'i', false, '80'],
      ['45-Degree Cable Hip Abduction', 3, 15, 20, 2.5, 'i', false],
      ['Banded Frog Pumps', 2, 25, 30, 0, 'b', false] ] }
  ];

  const CIRCUIT = [
    ['Banded Glute Bridges', '20 reps', 'Pause 1-2 seconds at the top, drive knees out.'],
    ['Quadruped Kickbacks', '15 each leg', 'Core braced, foot flexed, heel to ceiling. Stop before the lower back arches.'],
    ['Banded Lateral Walks', '15 steps each way', 'Stay low, lead with the knee.'],
    ['Frog Pumps', '30 reps', 'Feet together, knees out. Add a band if advanced.'],
    ['Standing Cable or Band Kickbacks (optional)', '12 each leg', 'Light weight.']
  ];

  const SWAPS = {
    thrust: ['Machine Hip Thrust (feet narrow, squeeze)', 'Banded Frog Pumps', 'Machine Hip Thrust', 'Smith Machine Hip Thrust', 'Barbell Hip Thrust', 'Dumbbell Glute Bridge', 'Single-Leg Hip Thrust', 'Cable Pull-Through'],
    ham: ['Assisted Nordic Curl', 'Seated Leg Curl', 'Lying Leg Curl', 'Standing Single-Leg Curl', 'Stability Ball Leg Curl', 'Cable Pull-Through'],
    abd: ['Straight-Leg Cable Kickback', 'Machine Hip Abduction', '45-Degree Cable Hip Abduction', 'Side-Lying Hip Abduction', 'Banded Seated Abduction', 'Cable Glute Kickback'],
    squat: ['Leg Press (feet high and wide)', 'Leg Press (feet mid-platform)', 'Belt Squat', 'Pendulum Squat', 'Single-Leg Press', 'Goblet Box Squat', 'Leg Extension'],
    single: ['Dumbbell Reverse Lunge (long stride)', 'Walking Dumbbell Lunge', 'Bulgarian Split Squat', 'Supported Reverse Lunge', 'Dumbbell Step-Up', 'Smith Machine Split Squat', 'Single-Leg Press'],
    press: ['Seated Dumbbell Shoulder Press (back supported)', 'Cable Chest Fly (slight incline)', 'Machine Shoulder Press (back supported)', 'Incline Dumbbell Press', 'Machine Chest Press', 'Seated Dumbbell Press (back supported)'],
    row: ['Single-Arm Cable Row', 'Wide-Grip Lat Pulldown', 'Chest-Supported Row', 'Seated Cable Row (chest pad)', 'Lat Pulldown', 'Assisted Pull-Up Machine', 'Machine Row'],
    delt: ['Dumbbell Lateral Raise', 'Face Pull', 'Cable Lateral Raise', 'Seated Dumbbell Lateral Raise', 'Machine Lateral Raise', 'Reverse Pec Deck', 'Rear Delt Cable Fly'],
    arm: ['EZ-Bar Preacher Curl', 'Overhead Rope Triceps Extension (seated)', 'Hammer Curl (superset with pushdown)', 'Cable Triceps Pushdown', 'Cable Curl', 'Machine Preacher Curl', 'Machine Triceps Extension'],
    core: ['Dead Bug', 'Bird Dog', 'Side Plank (reps = seconds)', 'Pallof Press', 'McGill Curl-Up'],
    calf: ['Seated Calf Raise', 'Leg Press Calf Raise']
  };
  const BODYWEIGHT = ['Assisted Nordic Curl', 'Banded Frog Pumps', 'Dead Bug', 'Bird Dog', 'Side Plank (reps = seconds)', 'McGill Curl-Up', 'Side-Lying Hip Abduction', 'Stability Ball Leg Curl'];

  // Six week block: reps in reserve target, then a deload.
  const WEEKS = [
    { rir: 3, label: 'Build the base' }, { rir: 3, label: 'Add a little' }, { rir: 2, label: 'Push' },
    { rir: 2, label: 'Push harder' }, { rir: 1, label: 'Peak week' }, { rir: 4, label: 'Deload', deload: true }
  ];

  // Change a weight in whole machine/dumbbell steps, counted from what was actually lifted.
  function fromTop(target, top, step) {
    if (target >= top) return Math.round(target * 100) / 100;
    const n = Math.max(1, Math.ceil((top - target) / step - 0.5));
    return Math.round(Math.max(Math.min(step, top), top - n * step) * 100) / 100;
  }
  const baseRir = (week, type) => type === 'i' && week === 5 ? 0 : WEEKS[week - 1].rir;

  // history: [{sets:[{w,r,rir}], rir, reduced, deload}] oldest first
  function prescribe(opt) {
    const { history, week, type, repLow, repHigh, inc, sets, priority, recovery, back } = opt;
    const wk = WEEKS[week - 1];
    const out = { weight: null, sets, rir: baseRir(week, type), reps: repLow + '-' + repHigh, why: [], reduced: false, stop: false };

    if (back === 'pain') {
      return Object.assign(out, { stop: true, sets: 0, reduced: true,
        why: ['Do not load through pain or leg symptoms. Skip this one, or swap and only continue if the new move is completely pain free.'] });
    }
    // Extra set on leg/glute work late in the block, only when recovered.
    if (priority && !wk.deload && week >= 3 && (recovery === 'great' || recovery === 'good') && back === 'fine') {
      const add = week >= 5 && recovery === 'great' ? 2 : 1;
      out.sets += add;
      out.why.push('Recovered, so +' + add + ' set' + (add > 1 ? 's' : '') + ' on this leg/glute move.');
    }

    const usable = history.filter(h => h.sets.length);
    const normal = usable.filter(h => !h.reduced && !h.deload);
    const last = (normal.length ? normal : usable).slice(-1)[0];
    const bodyweight = type === 'b';

    if (last) {
      const top = Math.max(...last.sets.map(s => s.w));
      const work = last.sets.filter(s => s.w === top);
      const minReps = Math.min(...work.map(s => s.r));
      const avgRir = work.reduce((a, s) => a + s.rir, 0) / work.length;
      const target = last.rir;
      let w = top;
      if (bodyweight) {
        out.why.push(minReps >= repHigh ? 'You topped the range. Make it harder: slower tempo or a longer pause.' : 'Beat last time by a rep (or a few seconds).');
      } else if (minReps >= repHigh && avgRir >= target - 0.5) {
        const jumps = avgRir >= target + 3 ? 2 : 1;
        w = top + inc * jumps;
        out.why.push('You hit ' + repHigh + ' reps on every set, so the weight goes up.');
      } else if (minReps >= repLow && avgRir >= target + 2) {
        w = top + inc;
        out.why.push('That was easier than planned, so the weight goes up.');
      } else if (work[0].r < repLow || (avgRir <= target - 2 && minReps < repHigh)) {
        w = Math.max(0, top - Math.max(inc, top * 0.05));
        out.why.push('Last time was too heavy for the target, so it comes down a step.');
      } else {
        out.why.push('Same weight. Add a rep until every set reaches ' + repHigh + '.');
      }
      out.weight = fromTop(w, top, inc);

      // Today's check-in overrides the math.
      if (!bodyweight) {
        if (wk.deload) {
          out.weight = fromTop(top * 0.85, top, inc);
          out.why = ['Deload week: about 15% lighter so you recover.'];
        } else if (back === 'tight') {
          out.weight = fromTop(Math.min(top, w) * 0.85, top, inc);
          out.why = ['Back is tight: about 15% lighter, controlled reps, pain-free range only.'];
        } else if (recovery === 'rough') {
          out.weight = fromTop(Math.min(top, w) * 0.9, top, inc);
          out.why = ['Not recovered: about 10% lighter today.'];
        } else if (recovery === 'sore' && w > top) {
          out.weight = top;
          out.why = ['You earned an increase, but you are still sore, so hold this weight today.'];
        }
      }
    } else {
      out.why.push(bodyweight ? 'Slow and braced. Quality over reps.' :
        'First time: pick a weight you could do for ' + repHigh + ' reps with about 3 left over.');
    }

    if (wk.deload) { out.sets = Math.max(2, Math.ceil(sets * 0.6)); out.reduced = true; }
    if (recovery === 'sore') { out.sets = Math.max(2, sets - 1); out.rir = Math.max(out.rir, 2); out.reduced = true; }
    if (recovery === 'rough') { out.sets = Math.max(2, sets - 1); out.rir = Math.max(out.rir, 3); out.reduced = true; }
    if (back === 'tight') { out.sets = Math.min(out.sets, sets); out.rir = Math.max(out.rir, 3); out.reduced = true; }

    // Say exactly what goes up today: weight, reps and/or sets.
    const adds = [];
    if (out.sets > sets) adds.push('+' + (out.sets - sets) + ' set' + (out.sets - sets > 1 ? 's' : ''));
    if (last && !out.reduced && !wk.deload) {
      const top = Math.max(...last.sets.map(s => s.w));
      const done = Math.min(...last.sets.filter(s => s.w === top).map(s => s.r));
      if (!bodyweight && out.weight > top) {
        out.goal = repLow;
        adds.unshift('+' + Math.round((out.weight - top) * 100) / 100 + ' weight');
      } else if (bodyweight || out.weight === top) {
        out.goal = Math.max(repLow, Math.min(repHigh, done + 1));
        if (out.goal > done) adds.unshift('+' + (out.goal - done) + ' rep' + (out.goal - done > 1 ? 's' : ''));
      }
    }
    out.adds = adds;
    return out;
  }

  const HAM = [
    ['Heel-Dig Hold', '5 holds of 10 seconds', 'Lie on your back, knees bent. Dig heels down and toward you without moving. Feel the back of the thigh.'],
    ['Heels-Far Glute Bridge', '12 reps', 'Feet a bit farther from hips, toes up, push through heels. Ribs down.'],
    ['Slider or Towel Leg Curl (lowering only)', '6 slow reps', 'Lift hips, slide heels out over 3-4 seconds, reset. No arching.'],
    ['Light Band Leg Curl', '15 each leg', 'Squeeze 1 second at the top.']
  ];

  // [name, dose, cue]
  const STRETCH = {
    lower: {
      before: [
        ['Easy walk or bike', '5 minutes', 'Warm up first.'],
        ['Front-to-back leg swings', '10 each leg', 'Hold a support. Small, controlled swing; the back stays still.'],
        ['Side-to-side leg swings', '10 each leg', 'Move from the hip only.'],
        ['Half-kneeling hip flexor rocks', '8 each side', 'Squeeze the back-side glute and rock forward gently.'],
        ['Lying active knee extensions', '8 each leg', 'On your back, thigh held upright, straighten the knee partway and return.'],
        ['Ankle rocks to wall', '10 each side', 'Heel stays down.']],
      after: [
        ['Lying strap hamstring stretch', '2 x 30 seconds each', 'Other knee bent, back flat. Raise only to a mild stretch.'],
        ['Half-kneeling hip flexor stretch', '2 x 30 seconds each', 'Glute tight, ribs down, no arching.'],
        ['Side-lying quad stretch', '2 x 30 seconds each', 'Knees together, do not arch.'],
        ['Lying figure-4 glute stretch', '2 x 30 seconds each', 'Head down, gentle pull. Stop if it travels down the leg.'],
        ['Wall calf stretch', '2 x 30 seconds each', 'Straight back leg, heel down.']]
    },
    upper: {
      before: [
        ['Easy walk or bike', '5 minutes', 'Warm up first.'],
        ['Arm circles', '10 each direction', 'Small to large.'],
        ['Band pull-aparts', '15 reps', 'Ribs down.'],
        ['Wall slides', '10 reps', 'Lower back stays neutral.'],
        ['Band external rotations', '12 each side', 'Elbow at your side.'],
        ['Bird dog', '6 each side', 'Slow and braced.']],
      after: [
        ['Doorway chest stretch', '2 x 30 seconds each', 'Step through gently.'],
        ['Cross-body shoulder stretch', '2 x 30 seconds each', 'Shoulder stays down.'],
        ['Overhead triceps stretch', '2 x 30 seconds each', 'Ribs down, do not lean back.'],
        ['Wrist and forearm stretch', '2 x 30 seconds each', 'Straight elbow, light pull.']]
    }
  };

  const api = { HAM, STRETCH, CIRCUIT, DAYS, SWAPS, BODYWEIGHT, WEEKS, prescribe };
  if (typeof module !== 'undefined') module.exports = api; else root.L = api;
})(this);
