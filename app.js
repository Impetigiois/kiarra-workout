(() => {
  const KEY = 'stagelegs.v1';
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iso = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const monday = (d = new Date()) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
  const fresh = () => ({ unit: 'lb', start: iso(monday()), sessions: {}, swaps: {}, inc: {} });
  let S = fresh();
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { alert('Could not save on this device.'); } };

  let tab = 'train';
  let dayId = (L.DAYS.find(d => d.dow === new Date().getDay()) || {}).id || null;

  // The coach moves the week with a button. Older saves start from the week the calendar showed.
  const weekNow = () => {
    if (!S.week) {
      const [y, m, d] = S.start.split('-').map(Number);
      const n = Math.floor(Math.round((monday() - new Date(y, m - 1, d)) / 864e5) / 7);
      S.week = ((n % 6) + 6) % 6 + 1;
      save();
    }
    return S.week;
  };
  const sessionKey = () => iso() + '|' + dayId + '|3';
  const entries = i => ((S.sessions[sessionKey()] || {})[i]) || [];
  const current = i => entries(i).slice(-1)[0];
  const slotName = i => (current(i) || {}).ex || S.swaps['3' + dayId + i] || L.DAYS.find(d => d.id === dayId).slots[i][0];

  function history(ex, skipKey) {
    return Object.keys(S.sessions).filter(k => k !== skipKey).sort().flatMap(k =>
      Object.values(S.sessions[k]).flat().filter(e => e.ex === ex && e.sets.length).map(e => Object.assign({ date: k.split('|')[0] }, e)));
  }
  function incFor(ex, base) {
    if (S.inc[ex] != null) return S.inc[ex];
    return S.unit === 'kg' ? base / 2 : base;
  }
  function plan(i, ex, check) {
    const [, sets, repLow, repHigh, inc, slotType, priority] = L.DAYS.find(d => d.id === dayId).slots[i];
    const type = L.BODYWEIGHT.includes(ex) ? 'b' : (slotType === 'b' ? 'i' : slotType);
    // core slots use their own rep ranges; swapped-in exercises inherit the slot's
    return Object.assign(L.prescribe({ history: history(ex, sessionKey()), week: weekNow(), type, repLow, repHigh,
      inc: incFor(ex, inc || 5), sets, priority, recovery: check.recovery, back: check.back }), { type });
  }

  // rest timer: uses an end time so it stays right if the phone locks
  let restEnd = 0, tick, audio;
  function startRest(secs) {
    restEnd = Date.now() + secs * 1000;
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {}
    clearInterval(tick); tick = setInterval(showRest, 250); showRest();
  }
  function stopRest() { clearInterval(tick); $('#rest').hidden = true; }
  function beep() {
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    try { const o = audio.createOscillator(); o.frequency.value = 880; o.connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.4); } catch (e) {}
  }
  function showRest() {
    const left = Math.ceil((restEnd - Date.now()) / 1000);
    $('#rest').hidden = false;
    $('#restTime').textContent = left > 0 ? 'Rest ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : 'Go! Next set';
    if (left <= 0) { clearInterval(tick); beep(); }
  }

  // Change the step size and recalculate today's target for this exercise.
  function editJump(i) {
    const ex = slotName(i), base = L.DAYS.find(d => d.id === dayId).slots[i][4] || 5;
    const v = prompt(`How much should ${ex} go up each time (${S.unit})?`, incFor(ex, base));
    if (v === null) return;
    const n = Number(v);
    if (!(n > 0 && n <= 100)) return alert('Enter a number above 0, up to 100.');
    S.inc[ex] = n;
    const e = current(i);
    if (e && e.ex === ex && e.plan) e.plan = plan(i, ex, e.check);
    save(); render();
  }

  const drafts = {}; // half-answered check-ins

  const restFor = (i, type) => type === 'b' ? 60 : type === 'i' ? 75 : (i === 0 ? 180 : 120);
  const clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  const chips = () => '<div class="chips">' + L.DAYS.map(d => `<button class="${d.id === dayId ? 'on' : ''}" data-day="${d.id}">${d.id[0].toUpperCase() + d.id.slice(1)}</button>`).join('') + '</div>';
  const list = items => `<ol>${items.map(([n, r, cue]) => `<li><b>${n}</b>: ${r}<br><span class="mute">${cue}</span></li>`).join('')}</ol>`;
  const restCard = '<div class="card"><h3>Rest day</h3><p>Wednesday and Sunday are off. Tap a day above to look ahead.</p></div>';

  function rounds(id, options) {
    const key = iso() + id, done = (S.circuit || {})[key] || 0;
    return `<div class="row">Rounds done: ${options.map(n => `<button class="${done === n ? 'on' : ''}" data-round="${key}|${n}">${n}</button>`).join('')}</div>`;
  }

  function activate() {
    const day = L.DAYS.find(d => d.id === dayId);
    if (!day) return chips() + restCard;
    if (!day.lower) return chips() + '<div class="card"><h3>Upper body day</h3><p>Activation is for Monday, Thursday and Saturday. Use the Stretch tab to warm up today.</p></div>';
    return chips() + `<div class="card"><h3>Glute activation circuit</h3>
        <p class="mute">2-3 rounds, light to medium mini-band above the knees, minimal rest, slow and controlled.</p>${list(L.CIRCUIT)}${rounds('g', [1, 2, 3])}</div>
      <div class="card"><h3>Hamstring activation</h3>
        <p class="mute">2 rounds, right after the glute circuit. Go for feeling the muscle work, not fatigue.</p>${list(L.HAM)}${rounds('h', [1, 2])}</div>`;
  }

  function stretch() {
    const day = L.DAYS.find(d => d.id === dayId);
    if (!day) return chips() + restCard;
    const set = L.STRETCH[day.lower ? 'lower' : 'upper'];
    return chips() + `<h2>${day.name}</h2>
      <div class="card"><h3>Before: dynamic warm-up</h3><p class="mute">Keep moving. Save long holds for after.</p>${list(set.before)}</div>
      <div class="card"><h3>After: static stretches</h3><p class="mute">Mild stretch, never pain. Stop any move that sends pain or tingling down a leg. This helps mobility; don't count on it to reduce soreness.</p>${list(set.after)}</div>`;
  }

  function card(slot, i) {
    const ex = slotName(i), e = current(i), draft = drafts[sessionKey() + i] || {};
    const head = `<div class="row between"><h3>${esc(ex)}</h3><button class="link" data-swap="${i}">Swap</button></div>
      <div class="row"><a class="link" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent('how to ' + ex.replace(/ \(.*\)/, '') + ' proper form')}">▶ How-to videos</a>
      ${L.BODYWEIGHT.includes(ex) ? '' : `<button class="link" data-jump="${i}">Weight jump: ${incFor(ex, slot[4] || 5)} ${S.unit} ✎</button>`}</div>`;
    const earlier = entries(i).slice(0, -1).filter(x => x.sets.length)
      .map(x => `<p class="mute">Also done: ${esc(x.ex)}, ${x.sets.length} sets</p>`).join('');
    if (!e || !e.plan) {
      const ask = (q, key, opts) => `<p class="q">${q}</p><div class="row">` + opts.map(([v, t]) =>
        `<button class="${draft[key] === v ? 'on' : ''}" data-check="${i}|${key}|${v}">${t}</button>`).join('') + '</div>';
      return `<div class="card">${head}${earlier}${ask('How is recovery going?', 'recovery', [['great', 'Great'], ['good', 'Good'], ['sore', 'Sore / tired'], ['rough', 'Still beat up']])}
        ${ask('How is your lower back?', 'back', [['fine', 'Fine'], ['tight', 'Tight / achy'], ['pain', 'Pain or leg symptoms']])}</div>`;
    }
    const p = e.plan, done = p.sets > 0 && e.sets.length >= p.sets;
    const prev = e.sets.slice(-1)[0];
    const w = prev ? prev.w : (p.weight != null ? p.weight : (p.type === 'b' ? 0 : ''));
    const last = history(ex, sessionKey()).slice(-1)[0];
    const target = p.stop ? '' : `<div class="target"><b>${p.type === 'b' ? 'Bodyweight' : p.weight != null ? p.weight + ' ' + S.unit : 'Find your weight'}</b><br>
      ${p.sets} sets of ${p.goal ? p.goal + (p.goal < +p.reps.split('-')[1] ? '+' : '') : p.reps} reps, leave ${p.rir} in the tank<br><span class="mute">Rest ${clock(restFor(i, p.type))} between sets</span>${p.adds && p.adds.length ? `<br><b>Overload today: ${p.adds.join(', ').replace('weight', S.unit)}</b>` : ''}</div>`;
    const oldNote = !last && slot[7] && ex === slot[0] ? `<p class="mute">Old log: ${esc(slot[7])}. Check it against today's reps.</p>` : '';
    const log = e.sets.map((s, n) => `<div class="set"><span>Set ${n + 1}</span><span>${s.w} ${S.unit} × ${s.r} (${s.rir} left)</span></div>`).join('');
    const form = p.stop ? '' : `<form class="inputs" data-i="${i}">
      <div><label>Weight (${S.unit})</label><input name="w" type="number" inputmode="decimal" step="any" min="0" value="${w}" required></div>
      <div><label>${ex.includes('seconds') ? 'Seconds' : 'Reps'}</label><input name="r" type="number" inputmode="numeric" min="1" max="200" required></div>
      <div><label>Reps left</label><select name="rir">${[0, 1, 2, 3, 4, 5].map(n => `<option ${n === p.rir ? 'selected' : ''} value="${n}">${n === 5 ? '5+' : n}</option>`).join('')}</select></div>
      <button class="primary">Log</button></form>`;
    const next = done ? nextLine(i, ex, e) : '';
    return `<div class="card ${done ? 'done' : ''}">${head}${earlier}
      ${p.stop ? '<div class="warn">' + esc(p.why[0]) + '</div>' : target + '<p class="mute">' + p.why.map(esc).join(' ') + '</p>' + oldNote}
      ${last ? `<p class="mute">Last time: ${last.sets.map(s => s.w + '×' + s.r).join(', ')}</p>` : ''}
      ${log}${form}${next}
      <div class="row">${e.sets.length ? `<button class="link" data-undo="${i}">Undo set</button>` : ''}<button class="link" data-redo="${i}">Redo check-in</button></div></div>`;
  }

  function nextLine(i, ex, e) {
    const [, sets, repLow, repHigh, inc, , priority] = L.DAYS.find(d => d.id === dayId).slots[i];
    if (e.plan.type === 'b') return '<div class="target">Done. Next time, beat it by a rep or a few seconds.</div>';
    const n = L.prescribe({ history: history(ex), week: weekNow(), type: e.plan.type, repLow, repHigh,
      inc: incFor(ex, inc || 5), sets, priority, recovery: 'good', back: 'fine' });
    return `<div class="target">Done. Next time plan on <b>${n.weight} ${S.unit}</b>${n.goal ? ' for ' + n.goal + ' reps' : ''}<br><span class="mute">Your check-in that day can adjust it.</span></div>`;
  }

  function weekButton() {
    const w = weekNow(), next = w % 6 + 1;
    return `<div class="card"><h3>Week ${w}: ${L.WEEKS[w - 1].label}</h3><p class="mute">Tap after her last workout of the week.</p>
      <button class="wide primary" id="nextWeek">${w === 6 ? 'Start a new block (week 1)' : 'Start week ' + next + ': ' + L.WEEKS[next - 1].label}</button></div>`;
  }

  function train() {
    if (!dayId) return chips() + restCard;
    const day = L.DAYS.find(d => d.id === dayId);
    return chips() + `<h2>${day.name}</h2>
      <p class="mute">Warm up first: 5 minutes easy cardio, dead bug and bird dog, then 2 light sets of your first lift. Brace your core and keep your back neutral on every rep.</p>`
      + day.slots.map(card).join('') + weekButton();
  }

  function progress() {
    const names = [...new Set(Object.values(S.sessions).flatMap(s => Object.values(s).flat()).filter(e => e.sets.length).map(e => e.ex))].sort();
    if (!names.length) return '<div class="card"><p>Log your first set and your progress shows up here.</p></div>';
    return names.map(n => {
      const h = history(n), best = h.map(x => Math.max(...x.sets.map(s => s.w)));
      const lo = Math.min(...best), span = Math.max(...best) - lo || 1;
      const pts = best.map((v, i) => `${best.length === 1 ? 150 : 5 + i * 290 / (best.length - 1)},${55 - (v - lo) / span * 45}`);
      return `<div class="card"><h3>${esc(n)}</h3><p class="mute">Top weight: ${Math.max(...best)} ${S.unit} · ${h.length} session${h.length > 1 ? 's' : ''}</p>
        <svg viewBox="0 0 300 60"><polyline fill="none" stroke="#1c7c54" stroke-width="3" points="${pts.join(' ')}"/>${pts.map(p => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="3.5" fill="#c9a24b"/>`).join('')}</svg>
        ${h.slice(-5).reverse().map(x => `<div class="set"><span>${x.date}</span><span>${x.sets.map(s => s.w + '×' + s.r).join(', ')}</span></div>`).join('')}</div>`;
    }).join('');
  }

  const settings = () => `
    <div class="card"><label>Training week (1-6)</label><select id="week">${L.WEEKS.map((w, i) => `<option value="${i + 1}" ${weekNow() === i + 1 ? 'selected' : ''}>Week ${i + 1}: ${w.label}</option>`).join('')}</select>
      <label style="margin-top:10px">Units (pick before you log; saved numbers are not converted)</label><select id="unit"><option ${S.unit === 'lb' ? 'selected' : ''}>lb</option><option ${S.unit === 'kg' ? 'selected' : ''}>kg</option></select></div>
    <div class="card"><h3>Backup</h3><p class="mute">Your log is saved only in this browser. Export it now and then.</p>
      <button class="wide" id="export">Export backup</button><label style="margin-top:10px">Restore from a backup file</label><input type="file" id="import" accept=".json"></div>
    <div class="card"><button class="wide" id="reset">Erase all data</button></div>`;

  function render() {
    const w = weekNow();
    $('#sub').textContent = `Week ${w} of 6 · ${L.WEEKS[w - 1].label}`;
    $('#view').innerHTML = { train, activate, stretch, progress, settings }[tab]();
    document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  }

  function push(i, entry) {
    const s = S.sessions[sessionKey()] = S.sessions[sessionKey()] || {};
    const list = s[i] = (s[i] || []).filter(e => e.sets.length);
    list.push(entry); save();
  }

  function openSwap(i) {
    const ex = slotName(i);
    const groups = Object.values(L.SWAPS).filter(g => g.includes(L.DAYS.find(d => d.id === dayId).slots[i][0]) || g.includes(ex));
    const options = [...new Set(groups.flat())].filter(n => n !== ex);
    const dlg = $('#dlg');
    dlg.innerHTML = `<h3>Swap ${esc(ex)}</h3><label class="row"><input type="checkbox" id="keep" style="width:auto"> Keep this swap for future weeks</label>
      ${options.map(n => `<button data-pick="${esc(n)}">${esc(n)}</button>`).join('')}
      <label>Or type your own (make sure it is back friendly)</label><input id="own" maxlength="60"><button class="primary" id="useOwn">Use my exercise</button><button data-close>Cancel</button>`;
    const pick = name => {
      if (!name) return;
      if ($('#keep').checked) S.swaps['3' + dayId + i] = name;
      push(i, { ex: name, sets: [] }); save(); delete drafts[sessionKey() + i]; dlg.close(); render();
    };
    dlg.onclick = ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.pick) pick(b.dataset.pick); else if (b.id === 'useOwn') pick($('#own').value.trim()); else dlg.close();
    };
    dlg.showModal();
  }

  document.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b || b.closest('dialog')) return;
    const d = b.dataset;
    if (d.tab) { tab = d.tab; window.scrollTo(0, 0); }
    else if (d.day) dayId = d.day;
    else if (d.swap) return openSwap(+d.swap);
    else if (d.jump) return editJump(+d.jump);
    else if (d.round) { const [k, n] = d.round.split('|'); S.circuit = S.circuit || {}; S.circuit[k] = S.circuit[k] === +n ? 0 : +n; save(); }
    else if (b.id === 'restSkip') return stopRest();
    else if (b.id === 'restAdd') { startRest(Math.max(0, Math.ceil((restEnd - Date.now()) / 1000)) + 30); return; }
    else if (d.check) {
      const [i, key, val] = d.check.split('|'), k = sessionKey() + i;
      const c = drafts[k] = Object.assign({}, drafts[k], { [key]: val });
      if (c.recovery && c.back) {
        const ex = slotName(+i), p = plan(+i, ex, c);
        // keep sets already logged when only the check-in is being redone
        const old = current(+i), sets = old && old.ex === ex ? old.sets : [];
        const s = S.sessions[sessionKey()] = S.sessions[sessionKey()] || {};
        s[i] = (s[i] || []).filter(e => e.sets.length && e !== old);
        s[i].push({ ex, sets, plan: p, check: c, rir: p.rir, reduced: p.reduced, deload: L.WEEKS[weekNow() - 1].deload || false });
        delete drafts[k]; save();
      }
    }
    else if (d.undo) { current(+d.undo).sets.pop(); save(); }
    else if (d.redo) { const e = current(+d.redo); drafts[sessionKey() + d.redo] = {}; delete e.plan; save(); }
    else if (b.id === 'export') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
      a.download = 'kiarra-workout-backup-' + iso() + '.json'; a.click(); return;
    }
    else if (b.id === 'nextWeek') {
      const next = weekNow() % 6 + 1;
      if (!confirm(`Move to week ${next}? You can change it back in Settings.`)) return;
      S.week = next; save(); window.scrollTo(0, 0);
    }
    else if (b.id === 'reset') { if (!confirm('Erase every logged workout? This cannot be undone.')) return; S = fresh(); save(); }
    else return;
    render();
  });

  document.addEventListener('submit', ev => {
    ev.preventDefault();
    const f = ev.target, e = current(+f.dataset.i);
    e.sets.push({ w: +f.w.value, r: +f.r.value, rir: +f.rir.value }); save(); render();
    if (e.sets.length < e.plan.sets) startRest(restFor(+f.dataset.i, e.plan.type)); else stopRest();
  });

  document.addEventListener('change', ev => {
    const t = ev.target;
    if (t.id === 'unit') { S.unit = t.value; save(); }
    else if (t.id === 'week') { S.week = +t.value; save(); render(); }
    else if (t.id === 'import' && t.files[0]) {
      t.files[0].text().then(x => {
        const d = JSON.parse(x); if (!d || typeof d.sessions !== 'object') throw 0;
        S = Object.assign(fresh(), d); save(); render(); alert('Backup restored.');
      }).catch(() => alert('That file is not a Kiarra Workout backup.'));
    }
  });

  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
