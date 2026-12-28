/* Fit with Science — 06-forms.js
   form, condivisione, esploratore esercizi
   Script classici in ordine: condividono lo scope lessicale globale. */
'use strict';

/* =====================================================================
   FORMS (modali)
   ===================================================================== */
function measurementForm(existing = null) {
  const m = existing || Object.fromEntries(M_FIELDS.map(f => [f.key, f.key === 'height' ? (Store.data.profile.height ?? '') : '']));
  const body = `<div class="form-grid">
    <div class="field full"><label>${t('date')} *</label><input type="date" id="fmDate" data-req value="${existing ? existing.date : todayISO()}" max="${todayISO()}"><div class="err-msg">${t('required')}</div></div>
    ${M_FIELDS.map(f => `<div class="field"><label>${fl(f)} (${f.unit})${f.key === 'weight' ? ' *' : ''}</label>
      <input type="number" step="0.1" min="0" id="fm_${f.key}" ${f.key === 'weight' ? 'data-req data-pos' : ''} value="${m[f.key] ?? ''}" placeholder="0"><div class="err-msg">${t('invalidVal')}</div></div>`).join('')}
  </div>`;

  Modal.open({
    title: existing ? t('editMeas') : t('newMeas'), body, wide: true,
    footer: `<button class="btn" onclick="Modal.close()">${t('cancel')}</button><button class="btn btn-primary" id="fmSave">${t('save')}</button>`,
    onMount(root) {
      $('#fmSave', root).onclick = () => {
        if (!validateForm(root)) { Toast.show(t('reqFields'), 'error'); return; }
        const rec = { id: existing?.id || uid(), date: $('#fmDate', root).value };
        M_FIELDS.forEach(f => { const v = $('#fm_' + f.key, root).value; rec[f.key] = v === '' ? null : Number(v); });
        if (existing) {
          const i = Store.data.measurements.findIndex(x => x.id === existing.id);
          Store.data.measurements[i] = rec;
        } else Store.data.measurements.push(rec);
        Store.save(); Modal.close(); Toast.show(existing ? t('measUpdated') : t('measSaved')); Router.render();
      };
    },
  });
}

/* Gruppi muscolari selezionabili a pill (chiave canonica IT + etichetta EN) */
const MUSCLE_GROUPS = [
  { k: 'Petto', en: 'Chest' }, { k: 'Dorso', en: 'Back' }, { k: 'Spalle', en: 'Shoulders' },
  { k: 'Bicipiti', en: 'Biceps' }, { k: 'Tricipiti', en: 'Triceps' }, { k: 'Gambe', en: 'Legs' },
  { k: 'Femorali', en: 'Hamstrings' }, { k: 'Glutei', en: 'Glutes' }, { k: 'Polpacci', en: 'Calves' },
  { k: 'Core', en: 'Core' }, { k: 'Cardio', en: 'Cardio' }, { k: 'Altro', en: 'Other' },
];
const gLabel = g => Lang.lang === 'en' ? g.en : g.k;
/* Traduzione a display di una CHIAVE gruppo (lo storage resta canonico IT) */
const gDisp = k => {
  if (Lang.lang !== 'en') return k;
  const g = MUSCLE_GROUPS.find(x => x.k === k);
  return g ? g.en : k;
};

/* Database esercizi: statico (exercises-db.js) + personalizzati dell'utente */
function allExercises() { return [...(window.FWS_EXERCISES || []), ...(Store.data.customExercises || [])]; }
function findExercise(name) {
  const q = name.trim().toLowerCase();
  return allExercises().find(x => x.name.toLowerCase() === q) || null;
}

/* ---------------------------------------------------------------------
   Mattoni condivisi da registrazione, modelli e sessione live
   --------------------------------------------------------------------- */
const WORK_TYPES = ['Upper Body', 'Lower Body', 'Full Body', 'Push', 'Pull', 'Legs', 'Altro'];
const typeOptions = sel => WORK_TYPES.map(g => `<option ${sel === g ? 'selected' : ''}>${g}</option>`).join('');

/* Esercizio nuovo: parte dai valori dell'ultima volta, se c'è */
function newExercise(name, group = null) {
  const known = findExercise(name), perf = Stats.lastExercisePerf(name);
  return {
    id: uid(), name: known?.name || name.trim(), group: group || known?.group || perf?.group || 'Altro',
    mode: perf?.mode === 'time' ? 'time' : 'reps', sets: perf?.sets || 3, reps: perf?.reps || 10,
    weight: perf?.weight || 0, rest: perf?.rest ?? 90, rpe: perf?.rpe || 8, notes: '',
  };
}

/* Esercizi non presenti in DB → aggiunti automaticamente ai personalizzati */
function learnExercises(exs) {
  exs.forEach(e => {
    if (e.name && !findExercise(e.name)) Store.data.customExercises.push({ name: e.name, group: e.group || 'Altro' });
  });
}

const exSummary = e => `${e.sets} × ${e.reps}${e.mode === 'time' ? ' s' : ''}${e.weight ? ` · ${nf(e.weight)} kg` : ''}`;

/* "Ultima: 4×6 a 82,5 kg, RPE 8" + pulsante col carico suggerito */
function lastHintHTML(name, currentWeight) {
  const perf = Stats.lastExercisePerf(name);
  if (!perf) return '';
  const reps = perf.reps + (perf.mode === 'time' ? ' s' : '');
  const sug = Stats.suggestNextLoad(perf);
  return `<div class="last-hint"><span>${perf.weight ? t('lastShort', perf.sets, reps, nf(perf.weight), perf.rpe) : t('lastBw', perf.sets, reps, perf.rpe)}</span>
    ${sug && sug.weight !== currentWeight ? `<button type="button" data-usekg="${sug.weight}">${t('useKg', nf(sug.weight))}</button>` : ''}</div>`;
}

/* Campo numerico −/＋. `big` = versione della sessione live, con unità */
function stepperHTML(f, val, step, label, { min = 0, max = null, big = false, unit = '' } = {}) {
  const inp = `<input type="number" inputmode="decimal" step="any" min="${min}" data-f="${f}" value="${val}" aria-label="${label}">`;
  return `<div class="${big ? 'big-step' : 'stepper'}" data-step="${step}" data-min="${min}" ${max != null ? `data-max="${max}"` : ''}>
    <button type="button" data-d="-1" aria-label="${label}: −${step}">${ic('minus')}</button>
    ${big ? `<label>${inp}<span>${unit}</span></label>` : inp}
    <button type="button" data-d="1" aria-label="${label}: +${step}">${ic('plus')}</button>
  </div>`;
}

/* Tocco = un passo, pressione prolungata = scorre. onChange(campo, valore) */
function bindSteppers(root, onChange) {
  $$('.stepper, .big-step', root).forEach(wrap => {
    const inp = $('input', wrap);
    const min = Number(wrap.dataset.min), step = Number(wrap.dataset.step);
    const max = wrap.dataset.max !== undefined ? Number(wrap.dataset.max) : Infinity;
    const clamp = v => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
    const bump = d => { inp.value = clamp((Number(inp.value) || 0) + d * step); onChange(inp.dataset.f, Number(inp.value)); };
    $$('[data-d]', wrap).forEach(b => {
      const d = Number(b.dataset.d);
      let wait = null, rep = null, held = false;
      const stop = () => { clearTimeout(wait); clearInterval(rep); };
      b.onpointerdown = () => {
        held = false; stop();
        wait = setTimeout(() => { held = true; rep = setInterval(() => { if (b.isConnected) bump(d); else stop(); }, 90); }, 400);
      };
      b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
      b.oncontextmenu = e => e.preventDefault();
      b.onclick = () => { if (!held) bump(d); held = false; };
    });
    inp.onfocus = () => inp.select();
    inp.oninput = () => { if (inp.value !== '') onChange(inp.dataset.f, clamp(Number(inp.value))); };
    inp.onblur = () => { inp.value = clamp(Number(inp.value) || 0); onChange(inp.dataset.f, Number(inp.value)); };
    inp.onkeydown = e => { if (e.key === 'Enter') inp.blur(); };
  });
}

/* Scelta esercizio: pannello che copre la modale aperta. Recenti in cima,
   ricerca, filtro per muscolo; un nome sconosciuto si può creare al volo. */
function exercisePicker(onPick) {
  const box = $('#modalRoot .modal');
  const el = document.createElement('div');
  el.className = 'picker';
  el.innerHTML = `
    <div class="picker-head">
      <button type="button" class="icon-btn" data-back aria-label="${t('goBack')}">${ic('chevL')}</button>
      <input type="search" enterkeyhint="search" placeholder="${t('pickEx')}" aria-label="${t('pickEx')}" autocomplete="off">
    </div>
    <div class="picker-groups"><button type="button" class="chip active" data-g="">${t('all')}</button>${MUSCLE_GROUPS.map(g => `<button type="button" class="chip" data-g="${g.k}">${gLabel(g)}</button>`).join('')}</div>
    <div class="picker-list"></div>`;
  box.appendChild(el);
  const inp = $('input', el), list = $('.picker-list', el);
  let group = '';

  const last = new Map(); // nome → ultima esecuzione, dal più recente
  Stats.sortedWorkouts().forEach(w => w.exercises.forEach(e => { const k = e.name.toLowerCase(); if (!last.has(k)) last.set(k, e); }));

  const close = () => { el.remove(); Modal.layer = null; };
  const pick = (name, g) => { close(); onPick(newExercise(name, g)); };
  const row = x => {
    const p = last.get(x.name.toLowerCase());
    return `<button type="button" class="act-row" data-name="${esc(x.name)}"><span><b>${esc(x.name)}</b><small>${esc(gDisp(x.group))}${p ? ' · ' + exSummary(p) : ''}</small></span>${ic('plus')}</button>`;
  };
  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    const all = allExercises().filter(x => (!group || x.group === group) && (!q || x.name.toLowerCase().includes(q)));
    const recent = q ? [] : [...last.keys()].map(k => all.find(x => x.name.toLowerCase() === k)).filter(Boolean).slice(0, 8);
    const rest = all.filter(x => !recent.includes(x));
    const canCreate = q && !findExercise(q);
    list.innerHTML = recent.map(row).join('') + rest.map(row).join('')
      + (canCreate ? `<button type="button" class="act-row" data-new><span><b>${esc(t('createEx', inp.value.trim()))}</b><small>${t('createExSub')}</small></span>${ic('plus')}</button>` : '');
    list.scrollTop = 0;
    $$('[data-name]', list).forEach(b => b.onclick = () => pick(b.dataset.name));
    const nw = $('[data-new]', list);
    if (nw) nw.onclick = () => pick(inp.value, group || 'Altro');
  };
  $$('[data-g]', el).forEach(b => b.onclick = () => {
    group = b.dataset.g;
    $$('[data-g]', el).forEach(x => x.classList.toggle('active', x === b));
    draw();
  });
  inp.oninput = draw;
  $('[data-back]', el).onclick = close;
  Modal.layer = close;
  draw();
  if (matchMedia('(hover: hover)').matches) inp.focus(); // sul telefono la tastiera coprirebbe i recenti
}

/* Elenco esercizi a fisarmonica: una riga per esercizio, un solo editor aperto */
const exListHTML = () => `
  <h4 class="sec-title">${t('exsCol')}</h4>
  <div class="ex-list" id="exList"></div>
  <p class="empty-line" id="exNone">${t('noExYet')}</p>
  <button type="button" class="btn btn-block" id="addEx">${t('addExercise')}</button>`;

function exerciseEditor(root, exs) {
  const mount = $('#exList', root);
  let open = -1;

  const editHTML = e => {
    const time = e.mode === 'time';
    const groups = MUSCLE_GROUPS.some(g => g.k === e.group) ? MUSCLE_GROUPS : [...MUSCLE_GROUPS, { k: e.group, en: e.group }];
    return `<div class="ex-edit">
      ${lastHintHTML(e.name, e.weight)}
      <div class="ex-line"><span class="lbl">${t('sets')}</span>${stepperHTML('sets', e.sets, 1, t('sets'), { min: 1 })}</div>
      <div class="ex-line"><div class="seg">
        <button type="button" data-mode="reps" class="${time ? '' : 'active'}">${t('modeReps')}</button>
        <button type="button" data-mode="time" class="${time ? 'active' : ''}">${t('secS')}</button></div>
        ${stepperHTML('reps', e.reps, time ? 5 : 1, time ? t('secS') : t('reps'), { min: 1 })}</div>
      <div class="ex-line"><span class="lbl">${t('weightKg')}</span>${stepperHTML('weight', e.weight, 2.5, t('weightKg'))}</div>
      <div class="ex-line"><span class="lbl">${t('rest')}</span>${stepperHTML('rest', e.rest, 15, t('rest'))}</div>
      <div class="ex-line"><span class="lbl">${t('rpeLbl')}</span>${stepperHTML('rpe', e.rpe, 1, t('rpeLbl'), { min: 1, max: 10 })}</div>
      <div class="ex-line"><label for="exGroup">${t('muscleS')}</label><select id="exGroup">${groups.map(g => `<option value="${esc(g.k)}" ${g.k === e.group ? 'selected' : ''}>${esc(gLabel(g))}</option>`).join('')}</select></div>
      <div class="ex-foot">
        <button type="button" class="btn btn-ghost" data-change>${t('changeEx')}</button>
        <button type="button" class="btn-icon danger" data-rm title="${t('removeEx')}" aria-label="${t('removeEx')}">${ic('trash')}</button>
      </div>
    </div>`;
  };

  const draw = () => {
    mount.innerHTML = exs.map((e, i) => `<div class="ex-item ${i === open ? 'open' : ''}">
      <button type="button" class="ex-sum" data-i="${i}" aria-expanded="${i === open}"><span><b>${esc(e.name)}</b><small>${exSummary(e)}</small></span>${ic('chevD')}</button>
      ${i === open ? editHTML(e) : ''}</div>`).join('');
    $('#exNone', root).hidden = exs.length > 0;

    $$('.ex-sum', mount).forEach(b => b.onclick = () => {
      const i = Number(b.dataset.i);
      open = open === i ? -1 : i;
      draw();
      if (open >= 0) $('.ex-item.open', mount).scrollIntoView({ block: 'nearest' });
    });
    const e = exs[open];
    if (!e) return;
    const ed = $('.ex-edit', mount);
    bindSteppers(ed, (f, v) => { e[f] = v; $('.ex-item.open small', mount).textContent = exSummary(e); });
    $$('[data-mode]', ed).forEach(b => b.onclick = () => {
      if (e.mode === b.dataset.mode) return;
      e.mode = b.dataset.mode;
      e.reps = e.mode === 'time' ? 60 : 10;
      draw();
    });
    $('#exGroup', ed).onchange = ev => { e.group = ev.target.value; };
    const use = $('[data-usekg]', ed);
    if (use) use.onclick = () => { e.weight = Number(use.dataset.usekg); draw(); };
    $('[data-rm]', ed).onclick = () => { exs.splice(open, 1); open = -1; draw(); };
    $('[data-change]', ed).onclick = () => exercisePicker(x => { exs[open] = { ...x, id: e.id }; draw(); });
  };

  $('#addEx', root).onclick = () => exercisePicker(x => {
    exs.push(x);
    open = exs.length - 1;
    draw();
    $('.ex-item.open', mount).scrollIntoView({ block: 'start' });
  });
  draw();
}

/* Registrazione / modifica di un allenamento già svolto */
function workoutForm(existing = null, fromTemplate = null) {
  const w = existing || fromTemplate || { name: '', group: '', duration: 60, exercises: [] };
  // copia di lavoro: chi arriva dall'esploratore porta solo nome e gruppo
  const exs = w.exercises.filter(e => e.name).map(e => e.sets ? { ...e, id: e.id || uid(), mode: e.mode === 'time' ? 'time' : 'reps' } : newExercise(e.name, e.group));
  let read = null, start = '';

  Modal.open({
    title: existing ? t('editWork') : t('logTitle'), full: true,
    guard: () => JSON.stringify(read()) !== start,
    body: `
      <div class="field"><label for="fwName">${t('workName')}</label><input id="fwName" value="${esc(w.name)}" placeholder="${t('phWorkName')}" autocomplete="off" enterkeyhint="done"></div>
      <div class="wk-meta">
        <div class="field"><label for="fwDate">${t('date')}</label><input type="date" id="fwDate" data-req value="${w.date || todayISO()}" max="${todayISO()}"></div>
        <div class="field"><label for="fwDur">${t('shortDur')}</label><input type="number" inputmode="numeric" min="0" id="fwDur" value="${w.duration}"></div>
        <div class="field"><label for="fwGroup">${t('typeLbl')}</label><select id="fwGroup">${typeOptions(w.group)}</select></div>
      </div>
      ${exListHTML()}
      ${existing ? `<div class="act-list" style="margin-top:20px">
        <button type="button" class="act-row" id="fwDup">${ic('copy')}<span><b>${t('duplicate')}</b></span></button>
        <button type="button" class="act-row" id="fwTpl">${ic('clipboard')}<span><b>${t('saveTemplate')}</b></span></button>
        <button type="button" class="act-row danger" id="fwDel">${ic('trash')}<span><b>${t('del')}</b></span></button>
      </div>` : ''}`,
    footer: `<button type="button" class="btn btn-primary btn-block" id="fwSave">${t('save')}</button>`,
    onMount(root) {
      exerciseEditor(root, exs);
      read = () => ({
        name: $('#fwName', root).value.trim(), date: $('#fwDate', root).value, group: $('#fwGroup', root).value,
        duration: Number($('#fwDur', root).value) || 0, exercises: exs,
      });
      start = JSON.stringify(read());

      const collect = () => {
        if (!validateForm(root)) { Toast.show(t('reqFields'), 'error'); return null; }
        if (!exs.length) { Toast.show(t('minOneEx'), 'error'); return null; }
        const r = read();
        learnExercises(exs);
        return { id: existing?.id || uid(), notes: existing?.notes || '', ...r, name: r.name || r.group, exercises: exs.map(e => ({ ...e })) };
      };
      const done = msg => { Store.save(); Modal.close(); Toast.show(msg); Router.render(); };

      $('#fwSave', root).onclick = () => {
        const rec = collect(); if (!rec) return;
        if (existing) Store.data.workouts[Store.data.workouts.findIndex(x => x.id === existing.id)] = rec;
        else Store.data.workouts.push(rec);
        done(existing ? t('workUpdated') : t('workSaved'));
      };
      if (!existing) return;
      $('#fwDup', root).onclick = () => {
        const rec = collect(); if (!rec) return;
        Store.data.workouts.push({ ...rec, id: uid(), date: todayISO(), exercises: rec.exercises.map(e => ({ ...e, id: uid() })) });
        done(t('workDuplicated'));
      };
      $('#fwTpl', root).onclick = () => {
        const rec = collect(); if (!rec) return;
        Store.data.templates.push({ id: uid(), name: rec.name, group: rec.group, exercises: rec.exercises.map(e => ({ ...e, id: uid() })) });
        Store.save(); Toast.show(t('tplSaved'));
      };
      $('#fwDel', root).onclick = () => Modal.ask(t('delWorkConfirm'), t('del'), () => {
        Store.data.workouts = Store.data.workouts.filter(x => x.id !== existing.id);
        done(t('workDeleted'));
      });
    },
  });
}

/* =====================================================================
   ESPLORATORE ESERCIZI — sezione inline nella pagina Allenamento:
   ricerca + filtro per gruppo muscolare + descrizioni brevi;
   il ＋ apre un nuovo allenamento con l'esercizio già inserito.
   ===================================================================== */
function initExerciseExplorer() {
  const listEl = $('#explList');
  if (!listEl) return;
  let group = null;
  const selected = new Set(); // nomi esercizio: sopravvive a filtri e ricerche

  const syncBar = () => {
    $('#explCount').textContent = selected.size;
    $('#explBar').style.display = selected.size ? 'flex' : 'none';
  };

  const drawList = () => {
    const q = $('#explSearch').value.trim().toLowerCase();
    const items = allExercises().filter(x =>
      (!group || x.group === group) && (!q || x.name.toLowerCase().includes(q)));
    listEl.innerHTML = items.length ? items.map(x => `
      <div class="list-row ${selected.has(x.name) ? 'msel-on' : ''}">
        <button type="button" class="list-main linkish" data-hist="${esc(x.name)}" title="${esc(t('exHist', x.name))}"><b>${esc(x.name)}</b>
          <span>${esc(gDisp(x.group))}${x.d ? '. ' + esc(x.d[Lang.lang] || x.d.it) : ''}</span></button>
        <button type="button" class="btn-icon ${selected.has(x.name) ? 'on' : ''}" data-use="${esc(x.name)}" aria-label="${t('useInWork')}" aria-pressed="${selected.has(x.name)}">${ic(selected.has(x.name) ? 'check' : 'plus')}</button>
      </div>`).join('') : emptyState('dumbbell', t('noResults'), '');

    // ＋ = seleziona/deseleziona (evidenziato); l'allenamento si crea alla fine
    $$('[data-use]', listEl).forEach(b => b.onclick = () => {
      const name = b.dataset.use;
      if (selected.has(name)) selected.delete(name); else selected.add(name);
      syncBar();
      drawList();
    });
    $$('[data-hist]', listEl).forEach(b => b.onclick = () => exerciseHistoryDialog(b.dataset.hist));
  };

  $('#explGroupSel').onchange = () => { group = $('#explGroupSel').value || null; drawList(); };
  $('#explSearch').oninput = drawList;

  $('#explMake').onclick = () => {
    if (!selected.size) return;
    const exercises = [...selected]
      .map(name => allExercises().find(e => e.name === name))
      .filter(Boolean)
      .map(x => ({ name: x.name, group: x.group }));
    selected.clear();
    syncBar();
    drawList();
    workoutForm(null, { name: '', group: '', duration: 60, notes: '', exercises });
  };

  syncBar();
  drawList();
}
/* =====================================================================
   STORICO ESERCIZIO — carico e 1RM stimato nel tempo per un esercizio
   ===================================================================== */
function exerciseHistoryRows(name) {
  const q = name.trim().toLowerCase();
  const rows = [];
  [...Store.data.workouts].sort((a, b) => a.date.localeCompare(b.date)).forEach(w => {
    w.exercises.filter(e => e.name.toLowerCase() === q && e.mode !== 'time' && e.weight)
      .forEach(e => rows.push({ date: w.date, sets: e.sets, reps: e.reps, weight: e.weight, orm: round1(e.weight * (1 + e.reps / 30)) }));
  });
  return rows;
}

function exerciseHistoryDialog(name) {
  const rows = exerciseHistoryRows(name);

  Modal.open({
    title: t('exHist', name), wide: true,
    body: rows.length ? `
      <div class="chart-wrap short"><canvas id="chExHist"></canvas></div>
      <div class="mt">
        ${[...rows].reverse().map(r => `<div class="list-row">
          <div class="list-main"><b>${fmtDate(r.date)}</b><span>${r.sets} × ${r.reps} · ${nf(r.weight)} kg</span></div>
          <div class="list-end"><b>${Math.round(r.orm)} kg</b>${t('est1rm')}</div>
        </div>`).join('')}
      </div>`
      : emptyState('dumbbell', t('noExData'), ''),
    onMount() {
      if (!rows.length) return;
      Charts.make('chExHist', {
        type: 'line',
        data: {
          labels: rows.map(r => fmtDateShort(r.date)),
          datasets: [
            { label: t('bestSet') + ' (kg)', data: rows.map(r => r.weight), borderColor: Charts.colors.blue, tension: .3, pointRadius: 3, borderWidth: 2 },
            { label: t('est1rm') + ' (kg)', data: rows.map(r => r.orm), borderColor: Charts.colors.emerald, borderDash: [6, 5], tension: .3, pointRadius: 2, borderWidth: 2 },
          ],
        },
        options: Charts.baseOpts(),
      });
    },
  });
}

/* =====================================================================
   SESSIONE LIVE — un esercizio alla volta: peso, ripetizioni, "Serie
   completata". Il recupero parte da solo. La sessione si può ridurre a
   barra e sopravvive alla chiusura dell'app (salvata in localStorage).
   ===================================================================== */
/* Fine recupero anche a schermo spento. Il browser qui mette due ostacoli:
   - sospende i timer delle pagine nascoste, tranne quelle che emettono audio:
     durante il recupero suona un tono a 30 Hz e -60 dB, impercettibile;
   - ignora navigator.vibrate() a pagina nascosta: a vibrare è la notifica
     mostrata dal service worker, che richiede il permesso. */
const RestAlarm = {
  TAG: 'fws-rest', PATTERN: [300, 120, 300, 120, 500],
  end: 0, timer: null, ctx: null, tone: null,

  supported: () => 'Notification' in window && 'serviceWorker' in navigator,
  granted() { return this.supported() && Notification.permission === 'granted'; },
  /* va chiamata da un tocco; `then` ridisegna lo stato */
  async ask(then) {
    if (!this.supported() || Notification.permission !== 'default') return;
    try { await Notification.requestPermission(); } catch { /* richiesta ignorata */ }
    then?.();
  },

  /* Allinea la sveglia al recupero in corso (0 = nessuno); chiamata a ogni tick */
  sync(end) {
    if (end !== this.end) {
      clearTimeout(this.timer);
      this.release();
      this.end = end;
      if (end) {
        this.dismiss();
        this.timer = setTimeout(() => LiveCtl.tick(), Math.max(0, end - Date.now()) + 20);
      }
    }
    // l'audio parte solo dopo un tocco: dopo una ricarica aspetta il primo
    if (end && !this.tone && (navigator.userActivation?.hasBeenActive ?? true)) this.keepAwake();
  },
  keepAwake() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // non ferma la musica
      const ctx = this.ctx ||= new AC();
      ctx.resume().catch(() => {});
      const left = Math.max(0, (this.end - Date.now()) / 1000), now = ctx.currentTime;
      const tone = ctx.createOscillator(), vol = ctx.createGain();
      tone.frequency.value = 30;
      vol.gain.value = 0.001;
      tone.connect(vol).connect(ctx.destination);
      tone.start();
      tone.stop(now + left + 6); // qualche secondo in più, per mostrare la notifica
      tone.onended = () => { if (!this.tone || this.tone === tone) { this.tone = null; ctx.suspend().catch(() => {}); } };
      this.tone = tone;
      // l'orologio audio non viene rallentato: seconda sveglia oltre al timer
      const mark = ctx.createConstantSource();
      mark.offset.value = 0;
      mark.connect(ctx.destination);
      mark.start();
      mark.stop(now + left + 0.05);
      mark.onended = () => LiveCtl.tick();
    } catch { /* senza audio resta il timer */ }
  },
  release() {
    const tone = this.tone;
    this.tone = null;
    if (tone) try { tone.stop(this.ctx.currentTime + 5); } catch { /* già fermo */ }
  },

  /* false = nessun modo di avvisare ora: si riprova al risveglio */
  fire() {
    if (!document.hidden) { navigator.vibrate?.(this.PATTERN); return true; }
    if (!this.granted()) return false;
    const e = LIVE.exs[LIVE.cur];
    const body = e && e.done < e.total ? `${e.name}, ${t('liveSetNow', e.done + 1, e.total).toLowerCase()}` : '';
    navigator.serviceWorker.getRegistration()
      .then(r => r?.showNotification(t('liveOver'), { body, tag: this.TAG, renotify: true, vibrate: this.PATTERN, icon: 'assets/icon-192.png' }))
      .catch(() => {});
    return true;
  },
  dismiss() {
    if (!this.granted()) return;
    navigator.serviceWorker.getRegistration()
      .then(r => r?.getNotifications({ tag: this.TAG })).then(l => l?.forEach(n => n.close())).catch(() => {});
  },
};

let LIVE = null; // { startedAt, lastAt, name, group, cur, restEnd, restTotal, exs:[{name,group,reps,weight,rest,rpe,mode,total,done}] }

const LiveCtl = {
  iv: null, open: false, onTick: null, redraw: null, lock: null, lockBusy: false,

  key() { return Store.key + '-live'; },
  persist() {
    if (LIVE) localStorage.setItem(this.key(), JSON.stringify(LIVE));
    else localStorage.removeItem(this.key());
  },
  restore() {
    try { LIVE = JSON.parse(localStorage.getItem(this.key())); } catch { LIVE = null; }
    if (!Array.isArray(LIVE?.exs)) LIVE = null;
    if (LIVE) this.start();
  },
  start() {
    clearInterval(this.iv);
    this.iv = setInterval(() => this.tick(), 500);
    this.tick();
  },
  end() { // terminata o scartata
    clearInterval(this.iv);
    LIVE = null;
    this.persist();
    this.tick();
  },

  /* Tiene acceso lo schermo durante la sessione (ridotta a barra: solo nel
     recupero). Se lo si spegne a mano, ci pensa RestAlarm. */
  async wake(need) {
    if (!need) { this.lock?.release().catch(() => {}); this.lock = null; return; }
    if (!navigator.wakeLock || this.lock || this.lockBusy || document.hidden) return;
    this.lockBusy = true;
    try {
      const l = await navigator.wakeLock.request('screen');
      l.addEventListener('release', () => { if (this.lock === l) this.lock = null; });
      this.lock = l;
      this.lockBusy = false;
    } catch { setTimeout(() => { this.lockBusy = false; }, 15000); } // negato (es. batteria scarica): riprova con calma
  },

  restLeft() { return LIVE?.restEnd ? Math.ceil((LIVE.restEnd - Date.now()) / 1000) : 0; },
  setRest(sec) {
    LIVE.restEnd = sec > 0 ? Date.now() + sec * 1000 : 0;
    LIVE.restTotal = sec;
    this.persist();
    this.tick();
  },

  tick() {
    const bar = $('#liveBar'), show = !!LIVE && !this.open;
    bar.classList.toggle('show', show);
    document.body.classList.toggle('has-live', show);
    if (!LIVE) { this.wake(false); RestAlarm.sync(0); return; }
    const left = this.restLeft();
    // una sola vibrazione per recupero; oltre 10 minuti è un recupero abbandonato
    if (LIVE.restEnd && left <= 0 && LIVE.vibratedFor !== LIVE.restEnd) {
      if (left <= -600 || RestAlarm.fire()) {
        LIVE.vibratedFor = LIVE.restEnd;
        this.persist();
      }
    }
    RestAlarm.sync(left > 0 ? LIVE.restEnd : 0);
    const time = mmss((Date.now() - LIVE.startedAt) / 1000);
    if (show) $('.grow', bar).innerHTML = left > 0 ? `${t('liveRestLbl')} <b>${mmss(left)}</b>` : `${t('liveRunning')} <b>${time}</b>`;
    const el = $('#liveElapsed');
    if (el) el.textContent = time;
    this.onTick?.();
    this.wake(this.open || left > 0);
  },

  init() {
    $('#liveBar').onclick = () => liveDialog();
    // al risveglio: tick immediato, che riacquisisce anche il wake lock
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { this.tick(); RestAlarm.dismiss(); } });
  },
};

function liveStartDialog() {
  if (LIVE) { liveDialog(); return; }
  const next = Stats.nextTemplate()?.tpl;
  const tpls = [...Store.data.templates].sort((a, b) => (b === next) - (a === next));
  Modal.open({
    title: t('liveStart'),
    body: `<div class="act-list">
      ${tpls.map(tp => `<button type="button" class="act-row" data-livetpl="${tp.id}"><span><b>${esc(tp.name)}</b><small>${tp.exercises.length} ${t('exercises')}${tp === next ? ' · ' + t('nextSession').toLowerCase() : ''}</small></span>${ic('play')}</button>`).join('')}
      <button type="button" class="act-row" id="liveEmptyBtn"><span><b>${t('liveEmpty')}</b><small>${t('liveNoEx')}</small></span>${ic('plus')}</button>
      <button type="button" class="act-row" id="liveTplBtn"><span><b>${t('tplManage')}</b></span>${ic('chevR')}</button>
    </div>`,
    onMount(root) {
      $('#liveEmptyBtn', root).onclick = () => liveBegin(null);
      $('#liveTplBtn', root).onclick = () => Modal.closeThen(templatesDialog);
      $$('[data-livetpl]', root).forEach(b => b.onclick = () => liveBegin(tpls.find(x => x.id === b.dataset.livetpl)));
    },
  });
}

const liveExFrom = e => ({
  name: e.name, group: e.group, reps: e.reps, weight: e.weight, rest: e.rest ?? 90, rpe: e.rpe || 8,
  mode: e.mode === 'time' ? 'time' : 'reps', total: e.sets, done: 0,
});

function liveBegin(tpl) {
  LIVE = {
    startedAt: Date.now(), lastAt: Date.now(), name: tpl?.name || '', group: tpl?.group || 'Altro',
    cur: 0, restEnd: 0, restTotal: 0, exs: (tpl?.exercises || []).map(liveExFrom),
  };
  LiveCtl.persist();
  LiveCtl.start();
  Modal.closeThen(liveDialog);
  RestAlarm.ask(() => LiveCtl.redraw?.());
}

/* Bilanciere caricato: un lato, coi colori dei dischi */
function barbellHTML(name, weight) {
  const p = Stats.isBarbell(name) ? Stats.platesPerSide(weight) : null;
  if (!p) return '';
  const cls = { 25: 'p25', 20: 'p20', 15: 'p15', 10: 'p10', 5: 'p5', 2.5: 'p2', 1.25: 'p1' };
  return `<div class="barbell"><div class="bar" aria-hidden="true">${p.plates.map(x => `<i class="${cls[x]}"></i>`).join('')}</div>
    <p>${p.plates.length ? t('perSide', p.plates.map(nf).join(' + ')) : t('barOnly')}<span>${p.missing ? t('barMissing', nf(p.missing)) : t('barNote')}</span></p></div>`;
}

/* Salva la sessione come allenamento; ritorna { duration, prs } */
function liveSave() {
  const done = LIVE.exs.filter(e => e.done > 0);
  const prevBest = {}; // record PRIMA di salvare
  Stats.personalRecords().forEach(p => { prevBest[p.name.toLowerCase()] = p.orm; });
  // ripresa dopo una lunga pausa: la durata si ferma all'ultima serie
  const end = Date.now() - LIVE.lastAt > 30 * 60000 ? LIVE.lastAt : Date.now();
  const duration = Math.max(1, Math.round((end - LIVE.startedAt) / 60000));
  const rec = {
    id: uid(), date: todayISO(), name: LIVE.name || t('liveTitle'), group: LIVE.group || 'Altro', duration, notes: '',
    exercises: done.map(e => ({
      id: uid(), name: e.name, group: e.group, mode: e.mode,
      sets: e.done, reps: e.reps, weight: e.weight, rest: e.rest, rpe: e.rpe, notes: '',
    })),
  };
  learnExercises(rec.exercises);
  Store.data.workouts.push(rec);
  Store.save();
  const prs = rec.exercises.filter(e => e.mode !== 'time' && e.weight > 0 &&
    e.weight * (1 + e.reps / 30) > (prevBest[e.name.toLowerCase()] || 0)).map(e => e.name);
  return { duration, prs };
}

function liveDialog() {
  if (!LIVE) return;
  let auto = null; // passaggio automatico (esercizio dopo / salvataggio), annullato da ogni tocco

  Modal.open({
    title: LIVE.name || t('liveTitle'), full: true, closeIcon: 'chevD', closeLabel: t('liveMin'),
    headExtra: `<span class="live-head-time" id="liveElapsed"></span>`,
    body: `<div id="liveCur"></div><div id="liveQueue"></div>`,
    footer: `<div class="live-foot"><div class="live-rest" id="liveRest" hidden>
        <span class="t" id="liveRestT"></span><span class="lbl">${t('liveRestLbl')}</span>
        <button type="button" class="btn btn-sm" data-rest="15" aria-label="${t('liveRestLbl')} +15 s">+15 s</button>
        <button type="button" class="btn btn-sm" data-rest="0">${t('liveSkip')}</button>
        <div class="track"><i></i></div></div>
      <button type="button" class="btn btn-primary btn-set" id="liveMain"></button></div>`,
    onClose() {
      clearTimeout(auto);
      LiveCtl.open = false;
      LiveCtl.onTick = LiveCtl.redraw = null;
      LiveCtl.tick();
      Router.render();
    },
    onMount(root) {
      const cur = $('#liveCur', root), queue = $('#liveQueue', root), main = $('#liveMain', root), rest = $('#liveRest', root);
      const complete = e => e.done >= e.total;
      const allDone = () => LIVE.exs.length > 0 && LIVE.exs.every(complete);
      const nextIdx = () => { // il prossimo incompleto dopo quello attuale, poi dall'inizio
        const n = LIVE.exs.length;
        for (let k = 1; k <= n; k++) { const i = (LIVE.cur + k) % n; if (!complete(LIVE.exs[i])) return i; }
        return -1;
      };
      const goTo = i => { clearTimeout(auto); LIVE.cur = i; LiveCtl.persist(); draw(); $('.modal-body', root).scrollTop = 0; };

      const finish = () => {
        clearTimeout(auto);
        if (!LIVE.exs.some(e => e.done > 0)) { Toast.show(t('liveNoSets'), 'error'); return; }
        const { duration, prs } = liveSave();
        LiveCtl.end();
        Modal.close(); // onClose ridisegna la pagina
        Toast.show(t('liveDone', duration));
        if (prs.length) setTimeout(() => Toast.show(t('livePr', prs.join(', '))), 800);
      };

      const drawMain = () => {
        const e = LIVE.exs[LIVE.cur];
        main.textContent = !e ? t('addExercise') : allDone() ? t('liveSaveBtn') : complete(e) ? t('liveNextEx') : t('liveSetBtn');
      };

      const drawCur = () => {
        const e = LIVE.exs[LIVE.cur];
        if (!e) { cur.innerHTML = `<div class="empty-state"><p>${t('liveNoEx')}</p></div>`; return; }
        const time = e.mode === 'time';
        cur.innerHTML = `
          <h2 class="live-ex">${esc(e.name)}</h2>
          <div class="live-setline"><span>${complete(e) ? t('liveExDone') : t('liveSetNow', e.done + 1, e.total)}</span>
            ${e.done ? `<button type="button" class="btn btn-ghost btn-sm" data-undo>${t('liveUndo')}</button>` : ''}</div>
          <div class="live-sets" aria-hidden="true">${[...Array(e.total)].map((_, i) => `<i class="${i < e.done ? 'done' : i === e.done ? 'now' : ''}"></i>`).join('')}</div>
          <div class="live-nums">
            ${stepperHTML('weight', e.weight, 2.5, t('weightS'), { big: true, unit: 'kg' })}
            ${stepperHTML('reps', e.reps, time ? 5 : 1, time ? t('secS') : t('reps'), { min: 1, big: true, unit: time ? 'sec' : t('modeReps').toLowerCase() })}
          </div>
          <div id="liveBarbell">${barbellHTML(e.name, e.weight)}</div>
          ${e.done ? '' : `<div style="margin-top:12px">${lastHintHTML(e.name, e.weight)}</div>`}
          <div class="live-opts">
            <div class="ex-line"><span class="lbl">${t('rest')}</span>${stepperHTML('rest', e.rest, 15, t('rest'))}</div>
            <div class="ex-line"><span class="lbl">${t('liveSetsPlan')}</span>${stepperHTML('total', e.total, 1, t('liveSetsPlan'), { min: Math.max(1, e.done) })}</div>
            ${!RestAlarm.supported() || RestAlarm.granted() ? '' : `<div class="ex-line"><span class="lbl">${t('alarmLbl')}${Notification.permission === 'denied' ? `<small>${t('alarmDenied')}</small>` : ''}</span>
              ${Notification.permission === 'denied' ? '' : `<button type="button" class="btn btn-sm" data-alarm>${t('alarmOn')}</button>`}</div>`}
          </div>`;
        bindSteppers(cur, (f, v) => {
          clearTimeout(auto);
          if (e[f] === v) return;
          e[f] = v;
          LiveCtl.persist();
          if (f === 'weight') $('#liveBarbell', cur).innerHTML = barbellHTML(e.name, v);
          if (f === 'total') { // riga delle serie, elenco e pulsante; il focus resta sullo stepper
            $('.live-sets', cur).innerHTML = [...Array(v)].map((_, i) => `<i class="${i < e.done ? 'done' : i === e.done ? 'now' : ''}"></i>`).join('');
            $('.live-setline span', cur).textContent = complete(e) ? t('liveExDone') : t('liveSetNow', e.done + 1, v);
            drawQueue(); drawMain();
          }
        });
        const undo = $('[data-undo]', cur);
        if (undo) undo.onclick = () => { clearTimeout(auto); e.done--; LiveCtl.setRest(0); draw(); };
        const alarm = $('[data-alarm]', cur);
        if (alarm) alarm.onclick = () => RestAlarm.ask(drawCur);
        const use = $('[data-usekg]', cur);
        if (use) use.onclick = () => { e.weight = Number(use.dataset.usekg); LiveCtl.persist(); drawCur(); };
      };

      const addEx = () => {
        clearTimeout(auto);
        exercisePicker(x => { LIVE.exs.push(liveExFrom(x)); goTo(LIVE.exs.length - 1); });
      };

      const drawQueue = () => {
        const missing = LIVE.exs.reduce((a, e) => a + Math.max(0, e.total - e.done), 0);
        queue.innerHTML = `
          ${LIVE.exs.length ? `<h4 class="sec-title">${t('liveQueue')}</h4><div class="live-queue">${LIVE.exs.map((e, i) => `
            <button type="button" class="act-row ${i === LIVE.cur ? 'current' : ''}" data-go="${i}" ${i === LIVE.cur ? 'aria-current="true"' : ''}>
              <span><b>${esc(e.name)}</b><small class="${complete(e) ? 'done' : ''}">${t('setProgress', e.done, e.total)}</small></span>${ic(complete(e) ? 'check' : 'chevR')}</button>`).join('')}
            <button type="button" class="act-row" data-add><span><b>${t('addExercise')}</b></span>${ic('plus')}</button></div>` : ''}
          <div class="live-end">
            <button type="button" class="btn btn-ghost danger" data-discard>${t('liveDiscardBtn')}</button>
            ${missing && LIVE.exs.some(e => e.done) ? `<button type="button" class="btn" data-finish>${t('liveSaveBtn')}</button>` : ''}
          </div>`;
        $$('[data-go]', queue).forEach(b => b.onclick = () => goTo(Number(b.dataset.go)));
        const add = $('[data-add]', queue);
        if (add) add.onclick = addEx;
        $('[data-discard]', queue).onclick = () => { clearTimeout(auto); Modal.ask(t('liveDiscardQ'), t('liveDiscardBtn'), () => { LiveCtl.end(); Modal.close(); }); };
        const fin = $('[data-finish]', queue);
        if (fin) fin.onclick = () => { clearTimeout(auto); Modal.ask(t('liveFinishQ', missing), t('liveSaveBtn'), finish, false); };
      };

      const draw = () => { drawCur(); drawQueue(); drawMain(); };

      main.onclick = () => {
        const e = LIVE.exs[LIVE.cur];
        if (!e) { addEx(); return; }
        if (allDone()) { finish(); return; }
        if (complete(e)) { goTo(nextIdx()); return; }
        document.activeElement?.blur?.(); // conferma un valore ancora in digitazione
        e.done++;
        LIVE.lastAt = Date.now();
        if (navigator.vibrate) navigator.vibrate(30);
        const last = allDone();
        LiveCtl.setRest(last ? 0 : e.rest);
        draw();
        clearTimeout(auto);
        // un attimo per vedere la serie segnata, poi avanti da sola
        if (last) auto = setTimeout(finish, 1500);
        else if (complete(e)) auto = setTimeout(() => goTo(nextIdx()), 900);
      };

      $$('[data-rest]', rest).forEach(b => b.onclick = () => {
        const add = Number(b.dataset.rest);
        if (!add) { LiveCtl.setRest(0); return; }
        LIVE.restTotal += add;
        LIVE.restEnd = Math.max(LIVE.restEnd, Date.now()) + add * 1000;
        LiveCtl.persist();
        LiveCtl.tick();
      });

      LiveCtl.open = true;
      LiveCtl.redraw = drawCur;
      LiveCtl.onTick = () => {
        const left = LiveCtl.restLeft();
        const on = !!LIVE.restEnd && left > -5; // "Recupero finito" resta qualche secondo
        rest.hidden = !on;
        if (!on) return;
        rest.classList.toggle('over', left <= 0);
        $('#liveRestT', rest).textContent = mmss(Math.max(0, left));
        $('.lbl', rest).textContent = left > 0 ? t('liveRestLbl') : t('liveOver');
        $('.track i', rest).style.transform = `scaleX(${Math.max(0, Math.min(1, left / (LIVE.restTotal || 1)))})`;
      };
      draw();
      LiveCtl.start();
      if (!LIVE.exs.length) addEx();
    },
  });
}

/* Editor di un modello di allenamento (nome + tipo + esercizi) */
function templateForm(tpl = null) {
  const tp = tpl || { name: '', group: 'Upper Body', exercises: [] };
  const exs = tp.exercises.map(e => ({ ...e }));
  let read = null, start = '';
  Modal.open({
    title: tpl ? t('tplFromHere') : t('newTpl'), full: true,
    guard: () => JSON.stringify(read()) !== start,
    body: `
      <div class="field"><label for="tfName">${t('name')}</label><input id="tfName" data-req value="${esc(tp.name)}" placeholder="${t('phWorkName')}" autocomplete="off"><div class="err-msg">${t('required')}</div></div>
      <div class="wk-meta two"><div class="field"><label for="tfGroup">${t('typeLbl')}</label><select id="tfGroup">${typeOptions(tp.group)}</select></div></div>
      ${exListHTML()}`,
    footer: `<button type="button" class="btn btn-primary btn-block" id="tfSave">${t('save')}</button>`,
    onMount(root) {
      exerciseEditor(root, exs);
      read = () => ({ name: $('#tfName', root).value.trim(), group: $('#tfGroup', root).value, exercises: exs });
      start = JSON.stringify(read());
      $('#tfSave', root).onclick = () => {
        if (!validateForm(root)) { Toast.show(t('reqFields'), 'error'); return; }
        if (!exs.length) { Toast.show(t('minOneEx'), 'error'); return; }
        const rec = { id: tpl?.id || uid(), ...read() };
        learnExercises(exs);
        const i = Store.data.templates.findIndex(x => x.id === rec.id);
        if (i >= 0) Store.data.templates[i] = rec; else Store.data.templates.push(rec);
        Store.save();
        Modal.close();
        Toast.show(t('tplSaved'));
        Router.render(); // aggiorna il contatore nel pulsante Modelli
      };
    },
  });
}

function templatesDialog() {
  const tpls = Store.data.templates;
  Modal.open({
    title: t('tplTitle'),
    body: tpls.length ? tpls.map(tp => `<div class="list-row">
      <div class="list-main"><b>${esc(tp.name)}</b><span>${tp.exercises.length} ${t('exercises')}</span></div>
      <button type="button" class="btn-icon" data-edittpl="${tp.id}" aria-label="${t('edit')}">${ic('pencil')}</button>
      <button type="button" class="btn-icon danger" data-deltpl="${tp.id}" aria-label="${t('del')}">${ic('trash')}</button>
      <button type="button" class="btn btn-sm" data-usetpl="${tp.id}">${t('use')}</button></div>`).join('')
      : emptyState('clipboard', t('noTpl'), t('noTplP')),
    footer: `<button type="button" class="btn btn-primary" id="tplNew">${t('newTpl')}</button>`,
    onMount(root) {
      const find = id => Store.data.templates.find(x => x.id === id);
      $('#tplNew', root).onclick = () => Modal.closeThen(() => templateForm());
      $$('[data-edittpl]', root).forEach(b => b.onclick = () => Modal.closeThen(() => templateForm(find(b.dataset.edittpl))));
      $$('[data-usetpl]', root).forEach(b => b.onclick = () => {
        const tp = find(b.dataset.usetpl);
        Modal.closeThen(() => workoutForm(null, { name: tp.name, group: tp.group, duration: 60, exercises: tp.exercises.map(e => ({ ...e, id: uid() })) }));
      });
      $$('[data-deltpl]', root).forEach(b => b.onclick = () => Modal.ask(t('delTplQ', find(b.dataset.deltpl).name), t('del'), () => {
        Store.data.templates = Store.data.templates.filter(x => x.id !== b.dataset.deltpl);
        Store.save();
        b.closest('.list-row').remove();
        Toast.show(t('tplDeleted'));
        Router.render();
      }));
    },
  });
}

/* Database alimenti: statico (foods-db.js) + personalizzati dell'utente */
function allFoods() { return [...(window.FWS_FOODS || []), ...(Store.data.customFoods || [])]; }

function findFood(name) {
  const q = name.trim().toLowerCase();
  return allFoods().find(fd => fd.name.toLowerCase() === q) || null;
}

/* Ricerca su Open Food Facts (API pubblica, CORS abilitato) */
async function searchOpenFoodFacts(query) {
  const url = 'https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=6'
    + '&fields=product_name,brands,nutriments&search_terms=' + encodeURIComponent(query);
  const res = await fetch(url);
  if (!res.ok) throw new Error('off ' + res.status);
  const j = await res.json();
  return (j.products || []).map(p => {
    const n = p.nutriments || {};
    return {
      name: (p.product_name || '').trim(),
      brand: (p.brands || '').split(',')[0].trim(),
      kcal: Number(n['energy-kcal_100g']) || 0,
      protein: round1(Number(n.proteins_100g) || 0),
      carbs: round1(Number(n.carbohydrates_100g) || 0),
      fat: round1(Number(n.fat_100g) || 0),
    };
  }).filter(fd => fd.name && fd.kcal > 0);
}

function foodForm(existing = null, mealKey = 'Colazione', forceDate = null) {
  const f = existing || { name: '', qty: '', kcal: '', protein: '', carbs: '', fat: '' };
  // qty può essere "80 g" oppure "10 pz (12 g)" → i grammi sono tra parentesi
  const parseGrams = q => { const m = /\((\d+(?:[.,]\d+)?)\s*g\)/.exec(q || ''); return m ? parseFloat(m[1].replace(',', '.')) : (parseFloat(q) || ''); };
  const gramsInit = existing ? parseGrams(existing.qty) : '';
  let per100 = existing ? findFood(existing.name) : null; // alimento selezionato dal DB

  Modal.open({
    title: existing ? t('editFood') : t('addTo', mealLabel(mealKey)),
    body: `<div class="form-grid">
      <div class="field full fs-wrap"><label>${t('foodName')} *</label>
        <input id="ffName" data-req value="${esc(f.name)}" placeholder="${t('phFood')}" autocomplete="off">
        <div class="fs-list" id="ffList"></div>
        <div class="err-msg">${t('required')}</div></div>
      <div class="field" id="ffCountField" style="display:none"><label>${t('pieces')}</label><input type="number" min="0" step="0.5" id="ffCount" placeholder="1"></div>
      <div class="field"><label>${t('grams')}</label><input type="number" min="0" id="ffGrams" value="${gramsInit}" placeholder="100"></div>
      <div class="field"><label>${t('meal')}</label>
        <select id="ffMeal">${MEAL_KEYS.map(m => `<option value="${m}" ${(existing?.meal || mealKey) === m ? 'selected' : ''}>${mealLabel(m)}</option>`).join('')}</select></div>
      <div class="field"><label>${t('kcalUnit')} *</label><input type="number" min="0" id="ffKcal" data-req data-pos value="${f.kcal}"><div class="err-msg">${t('required')}</div></div>
      <div class="field"><label>${t('protein')}</label><input type="number" min="0" step="0.1" id="ffP" value="${f.protein}"></div>
      <div class="field"><label>${t('carbs')}</label><input type="number" min="0" step="0.1" id="ffC" value="${f.carbs}"></div>
      <div class="field"><label>${t('fat')}</label><input type="number" min="0" step="0.1" id="ffF" value="${f.fat}"></div>
      <div class="full hint">${t('autoCalc')}</div>
    </div>`,
    footer: `<button class="btn" onclick="Modal.close()">${t('cancel')}</button><button class="btn btn-primary" id="ffSave">${t('save')}</button>`,
    onMount(root) {
      const nameInp = $('#ffName', root), gramsInp = $('#ffGrams', root), list = $('#ffList', root);
      const countField = $('#ffCountField', root), countInp = $('#ffCount', root);

      // grammi + alimento selezionato → macro calcolate (per 100 g)
      const recalc = () => {
        const g = Number(gramsInp.value);
        if (!per100 || !g) return;
        $('#ffKcal', root).value = Math.round(per100.kcal * g / 100);
        $('#ffP', root).value = round1(per100.protein * g / 100);
        $('#ffC', root).value = round1(per100.carbs * g / 100);
        $('#ffF', root).value = round1(per100.fat * g / 100);
      };

      // Alimenti numerabili (unitG): mostra il campo pezzi e tienilo in sync coi grammi
      const syncCount = () => {
        if (per100?.unitG) {
          countField.style.display = '';
          const g = Number(gramsInp.value);
          countInp.value = g ? round1(g / per100.unitG) : '';
        } else {
          countField.style.display = 'none';
          countInp.value = '';
        }
      };

      const pick = fd => {
        per100 = fd;
        nameInp.value = fd.name;
        list.classList.remove('open');
        // Grammatura ricordata dall'ultima volta; altrimenti 1 pezzo o 100 g
        const pref = Store.data.foodPrefs[fd.name.toLowerCase()];
        if (!gramsInp.value || !existing) gramsInp.value = pref || (fd.unitG ? fd.unitG : 100);
        syncCount();
        recalc();
      };
      if (per100) syncCount(); // modifica di un alimento numerabile esistente

      let debounceT = null;
      const showSuggestions = () => {
        const q = nameInp.value.trim().toLowerCase();
        clearTimeout(debounceT);
        if (q.length < 2) { list.classList.remove('open'); return; }
        const matches = allFoods().filter(fd => fd.name.toLowerCase().includes(q)).slice(0, 8);

        // Nessun match locale → ricerca online automatica (debounce)
        if (!matches.length && q.length >= 3) {
          list.innerHTML = `<div class="fs-empty">${t('searching')}</div>`;
          list.classList.add('open');
          debounceT = setTimeout(() => onlineSearch(nameInp.value.trim()), 500);
          return;
        }

        list.innerHTML = matches.map((fd, i) =>
          `<button type="button" class="fs-item" data-i="${i}"><span>${esc(fd.name)}</span><small>${fd.kcal} kcal ${t('per100')}${fd.unitG ? ' · ' + t('pieceApprox', fd.unitG) : ''}</small></button>`
        ).join('') + `<button type="button" class="fs-item fs-online" id="ffOnline">${ic('search')} ${t('searchOnline')}: "${esc(nameInp.value.trim())}"</button>`;
        list.classList.add('open');
        $$('.fs-item[data-i]', list).forEach(b => b.onclick = () => pick(matches[Number(b.dataset.i)]));
        $('#ffOnline', list).onclick = () => onlineSearch(nameInp.value.trim());
      };

      // Alimento assente → cerca su Open Food Facts e aggiungilo al DB personale
      const onlineSearch = async q => {
        list.innerHTML = `<div class="fs-empty">${t('searching')}</div>`;
        try {
          const results = await searchOpenFoodFacts(q);
          if (!results.length) { list.innerHTML = `<div class="fs-empty">${t('noOnlineRes')}</div>`; return; }
          list.innerHTML = results.map((fd, i) =>
            `<button type="button" class="fs-item" data-i="${i}"><span>${esc(fd.name)}${fd.brand ? ` <small>(${esc(fd.brand)})</small>` : ''}</span><small>${fd.kcal} kcal ${t('per100')}</small></button>`
          ).join('');
          $$('.fs-item[data-i]', list).forEach(b => b.onclick = () => {
            const fd = results[Number(b.dataset.i)];
            const entry = { name: fd.name, kcal: fd.kcal, protein: fd.protein, carbs: fd.carbs, fat: fd.fat };
            if (!findFood(entry.name)) {
              Store.data.customFoods.push(entry);
              Store.save();
              Toast.show(t('foodDbAdded', entry.name), 'info');
            }
            pick(entry);
          });
        } catch { list.innerHTML = `<div class="fs-empty">${t('onlineErr')}</div>`; }
      };

      nameInp.oninput = () => { per100 = null; syncCount(); showSuggestions(); };
      gramsInp.oninput = () => { syncCount(); recalc(); };
      countInp.oninput = () => {
        if (!per100?.unitG) return;
        const n = Number(countInp.value);
        gramsInp.value = n ? round1(n * per100.unitG) : '';
        recalc();
      };
      root.addEventListener('click', e => { if (!e.target.closest('.fs-wrap')) list.classList.remove('open'); });

      $('#ffSave', root).onclick = async () => {
        // Alimento sconosciuto e kcal vuote → lookup automatico e creazione in DB
        const typedName = nameInp.value.trim();
        if (typedName && !findFood(typedName) && !Number($('#ffKcal', root).value)) {
          Toast.show(t('searching'), 'info');
          try {
            const results = await searchOpenFoodFacts(typedName);
            if (results.length) {
              const fd = results[0];
              const entry = { name: fd.name, kcal: fd.kcal, protein: fd.protein, carbs: fd.carbs, fat: fd.fat };
              if (!findFood(entry.name)) {
                Store.data.customFoods.push(entry);
                Store.save();
                Toast.show(t('foodDbAdded', entry.name), 'info');
              }
              pick(entry); // compila nome + valori dai grammi
            }
          } catch { /* offline o API giù: si prosegue con la validazione normale */ }
        }
        if (!validateForm(root)) { Toast.show(t('reqFields'), 'error'); return; }
        const grams = Number(gramsInp.value) || 0;
        const count = per100?.unitG ? Number(countInp.value) || 0 : 0;
        const rec = {
          id: existing?.id || uid(), date: existing?.date || forceDate || State.foodDate,
          meal: $('#ffMeal', root).value, name: nameInp.value.trim(),
          qty: count ? `${count} pz (${grams} g)` : (grams ? `${grams} g` : '—'),
          kcal: Number($('#ffKcal', root).value), protein: Number($('#ffP', root).value) || 0,
          carbs: Number($('#ffC', root).value) || 0, fat: Number($('#ffF', root).value) || 0,
        };
        // Alimento inserito a mano e non in DB → deduci i valori/100g e salvalo
        if (!findFood(rec.name) && grams > 0 && rec.kcal > 0) {
          Store.data.customFoods.push({
            name: rec.name,
            kcal: Math.round(rec.kcal / grams * 100),
            protein: round1(rec.protein / grams * 100),
            carbs: round1(rec.carbs / grams * 100),
            fat: round1(rec.fat / grams * 100),
          });
          Toast.show(t('foodDbAdded', rec.name), 'info');
        }
        // Memorizza la grammatura: la prossima volta l'alimento parte da qui
        if (rec.name && grams > 0) Store.data.foodPrefs[rec.name.toLowerCase()] = grams;
        if (existing) {
          const i = Store.data.meals.findIndex(x => x.id === existing.id);
          Store.data.meals[i] = rec;
        } else Store.data.meals.push(rec);
        Store.save(); Modal.close(); Toast.show(existing ? t('foodUpdated') : t('foodAdded')); Router.render();
      };
    },
  });
}

/* =====================================================================
   CONDIVISIONE — testo formattato con Copia / WhatsApp / share nativa
   ===================================================================== */
function workoutShareText(w) {
  const vol = Math.round(Stats.workoutVolume(w));
  const lines = [
    `${w.name} — ${fmtDate(w.date)}`,
    `${w.group} · ${w.duration} min · ${t('volumeLbl')}: ${vol.toLocaleString(locale())} kg`,
    '',
  ];
  w.exercises.forEach(e => {
    const load = e.weight ? ` @ ${e.weight} kg` : '';
    const val = e.mode === 'time' ? `${e.sets}×${e.reps}s` : `${e.sets}×${e.reps}`;
    lines.push(`- ${e.name} [${e.group}]: ${val}${load} (${t('restShort')} ${e.rest}s, RPE ${e.rpe})`);
  });
  return lines.join('\n');
}

function foodDayShareText(date) {
  const meals = Stats.mealsFor(date);
  const mac = Stats.dayMacros(date);
  const water = Store.data.water[date] || 0;
  const lines = [`${t('navFood')} — ${fmtDate(date)}`, ''];
  MEAL_KEYS.forEach(mk => {
    const foods = meals.filter(m => m.meal === mk);
    if (!foods.length) return;
    const kcal = Math.round(foods.reduce((tt, f) => tt + f.kcal, 0));
    lines.push(`${mealLabel(mk)} (${kcal} kcal)`);
    foods.forEach(f => lines.push(`- ${f.name} ${f.qty}: ${Math.round(f.kcal)} kcal (P ${round1(f.protein)}g · C ${round1(f.carbs)}g · G ${round1(f.fat)}g)`));
    lines.push('');
  });
  lines.push(`${t('totalLbl')}: ${Math.round(mac.kcal)} kcal · P ${Math.round(mac.protein)}g · C ${Math.round(mac.carbs)}g · G ${Math.round(mac.fat)}g`);
  if (water) lines.push(`${t('waterLbl')}: ${water} ${t('glasses')} (${round1(water * 0.25)} L)`);
  return lines.join('\n');
}

/* Data locale → ISO senza shift di fuso */
const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/* I 7 giorni (lun→dom) della settimana contenente la data */
function weekDays(iso) {
  const d = new Date(iso + 'T00:00');
  const start = new Date(d);
  start.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return [...Array(7)].map((_, i) => { const x = new Date(start); x.setDate(start.getDate() + i); return isoOf(x); });
}

const SHARE_DIV = '\n\n----------\n\n';

/* Testo combinato del giorno (allenamenti + diario); foodOnly per la pagina Alimentazione */
function dayShareText(iso, foodOnly = false) {
  const parts = [];
  if (!foodOnly) Store.data.workouts.filter(w => w.date === iso).forEach(w => parts.push(workoutShareText(w)));
  if (Stats.mealsFor(iso).length) parts.push(foodDayShareText(iso));
  return parts.join(SHARE_DIV);
}

function weekShareText(iso, foodOnly = false) {
  const days = weekDays(iso);
  const parts = days.map(d => dayShareText(d, foodOnly)).filter(Boolean);
  if (!parts.length) return '';
  return `${t('weekOf')} ${fmtDateShort(days[0])} – ${fmtDate(days[6])}${SHARE_DIV}${parts.join(SHARE_DIV)}`;
}

/* Modale di condivisione con testo fisso (es. singolo workout) */
function shareDialog(text) {
  sharePeriodDialog(null, false, text);
}

/* Modale con scelta Giorno/Settimana; fixedText la rende statica */
function sharePeriodDialog(iso, foodOnly = false, fixedText = null) {
  let scope = 'day';
  const build = () => fixedText ?? (scope === 'day' ? dayShareText(iso, foodOnly) : weekShareText(iso, foodOnly));
  const canNative = !!navigator.share;

  Modal.open({
    title: t('shareTitle'),
    body: `
      ${fixedText ? '' : `<div class="seg" style="margin-bottom:12px">
        <button type="button" class="active" data-scope="day">${t('dayLbl')}</button>
        <button type="button" data-scope="week">${t('weekOf')}</button>
      </div>`}
      <div class="share-pre" id="shPre"></div>`,
    footer: `
      <button class="btn" id="shCopy">${t('copy')}</button>
      <button class="btn" id="shWa">WhatsApp</button>
      ${canNative ? `<button class="btn btn-primary" id="shNative">${t('send')}</button>` : ''}`,
    onMount(root) {
      const pre = $('#shPre', root);
      const redraw = () => { const tx = build(); pre.textContent = tx || t('nothingToShare'); };
      redraw();

      $$('[data-scope]', root).forEach(c => c.onclick = () => {
        scope = c.dataset.scope;
        $$('[data-scope]', root).forEach(x => x.classList.toggle('active', x === c));
        redraw();
      });

      $('#shCopy', root).onclick = async () => {
        const text = build();
        if (!text) return;
        try {
          await navigator.clipboard.writeText(text);
          Toast.show(t('copied'), 'info');
        } catch {
          const ta = document.createElement('textarea');
          ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); Toast.show(t('copied'), 'info'); }
          catch { Toast.show(t('copyErr'), 'error'); }
          ta.remove();
        }
      };
      $('#shWa', root).onclick = () => { const text = build(); if (text) window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank'); };
      if (canNative) $('#shNative', root).onclick = () => { const text = build(); if (text) navigator.share({ title: 'Fit with Science', text }).catch(() => {}); };
    },
  });
}

/* Sposta 'YYYY-MM' di n mesi */
function shiftMonth(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/* Dettaglio giorno: allenamenti + pasti */
function calendarDayDialog(iso) {
  const works = Store.data.workouts.filter(w => w.date === iso);
  const meals = Stats.mealsFor(iso);
  const mac = Stats.dayMacros(iso);

  const goWorkout = () => { Modal.closeThen(() => workoutForm(null, { name: '', group: '', duration: 60, exercises: [], date: iso })); };
  const goMeal = () => { Modal.closeThen(() => foodForm(null, 'Colazione', iso)); };

  const workHTML = works.length ? works.map(w => `<div class="list-row">
      <div class="list-main"><b>${esc(w.name)}</b><span>${w.exercises.length} ${t('exercises')} · ${w.duration} min</span></div>
      <div class="list-end"><b>${Math.round(Stats.workoutVolume(w)).toLocaleString(locale())} kg</b></div>
    </div>`).join('')
    : `<div class="list-row"><span class="list-main"><span>${t('noWork')}</span></span>
        ${addBtn('id="cdAddWork"', t('calAddWork'))}
      </div>`;

  const mealHTML = meals.length ? MEAL_KEYS.map(mk => {
    const foods = meals.filter(m => m.meal === mk);
    if (!foods.length) return '';
    const kcal = Math.round(foods.reduce((tt, f) => tt + f.kcal, 0));
    return `<div class="list-row"><div class="list-main"><b>${mealLabel(mk)}</b><span>${foods.map(f => esc(f.name)).join(', ')}</span></div>
      <div class="list-end"><b>${nf(kcal)} kcal</b></div></div>`;
  }).join('')
    : `<div class="list-row"><span class="list-main"><span>${t('noFood')}</span></span>
        ${addBtn('id="cdAddMeal"', t('calAddMeal'))}
      </div>`;

  Modal.open({
    title: fmtDate(iso),
    body: `
      <h4 class="sec-title">${t('navWork')}</h4>
      ${workHTML}
      <h4 class="sec-title">${t('navFood')}</h4>
      ${meals.length ? `<p class="hint">${nf(Math.round(mac.kcal))} kcal, ${t('proteinS').toLowerCase()} ${Math.round(mac.protein)} g</p>` : ''}
      ${mealHTML}`,
    footer: (works.length || meals.length) ? `<button class="btn btn-primary" id="cdShare">${t('share')}</button>` : null,
    onMount(root) {
      const share = $('#cdShare', root);
      if (share) share.onclick = () => sharePeriodDialog(iso, false); // toggle Giorno/Settimana
      const aw = $('#cdAddWork', root); if (aw) aw.onclick = goWorkout;
      const am = $('#cdAddMeal', root); if (am) am.onclick = goMeal;
    },
  });
}


/* =====================================================================
   CREA PIATTO — combina più alimenti con grammature; il risultato viene
   salvato in customFoods con i valori per 100 g (usabile come alimento)
   ===================================================================== */
/* Converte voci del diario in ingredienti {fd, g} per dishForm.
   Se l'alimento non è nel DB, i valori/100g si deducono dalla voce stessa. */
function mealItemsFromIds(ids) {
  return ids.map(id => {
    const m = Store.data.meals.find(x => x.id === id);
    if (!m) return null;
    const gm = /\((\d+(?:[.,]\d+)?)\s*g\)/.exec(m.qty || '');
    const g = gm ? parseFloat(gm[1].replace(',', '.')) : (parseFloat(m.qty) || 0);
    let fd = findFood(m.name);
    if (!fd) {
      const base = g > 0 ? g : 100;
      fd = {
        name: m.name,
        kcal: Math.round(m.kcal / base * 100),
        protein: round1(m.protein / base * 100),
        carbs: round1(m.carbs / base * 100),
        fat: round1(m.fat / base * 100),
      };
    }
    return { fd, g: g > 0 ? g : 100 };
  }).filter(Boolean);
}

function dishForm(prefill = null) {
  const rowFood = new Map(); // riga → alimento selezionato (per 100 g)

  const rowHTML = () => `<div class="dish-row">
    <div class="field fs-wrap"><input class="dr-name" placeholder="${t('ingPh')}" aria-label="${t('ingPh')}" autocomplete="off">
      <div class="fs-list dr-list"></div></div>
    <div class="field"><input type="number" inputmode="decimal" min="0" class="dr-grams" placeholder="g" aria-label="${t('grams')}"></div>
    <button type="button" class="btn-icon danger dr-del" aria-label="${t('del')}">${ic('trash')}</button>
  </div>`;

  Modal.open({
    title: t('createDish'), wide: true,
    body: `
      <div class="field"><label>${t('dishName')} *</label><input id="dishName" data-req placeholder="${t('phFood')}"><div class="err-msg">${t('required')}</div></div>
      <h4 class="sec-title">${t('ingredients')}</h4>
      <div id="dishRows">${(prefill?.length ? prefill : [null]).map(() => rowHTML()).join('')}</div>
      <button type="button" class="btn btn-block" id="dishAdd">${t('addIngredient')}</button>
      <div id="dishTotals" class="hint mt"></div>`,
    footer: `<button class="btn" onclick="Modal.close()">${t('cancel')}</button><button class="btn btn-primary" id="dishSave">${t('save')}</button>`,
    onMount(root) {
      const totalsEl = $('#dishTotals', root);

      const collect = () => {
        const items = [];
        $$('.dish-row', root).forEach(row => {
          const fd = rowFood.get(row);
          const g = Number($('.dr-grams', row).value);
          if (fd && g > 0) items.push({ fd, g });
        });
        return items;
      };

      const recalc = () => {
        const items = collect();
        if (!items.length) { totalsEl.innerHTML = ''; return; }
        const tot = items.reduce((a, x) => ({
          g: a.g + x.g,
          kcal: a.kcal + x.fd.kcal * x.g / 100,
          p: a.p + x.fd.protein * x.g / 100,
          c: a.c + x.fd.carbs * x.g / 100,
          f: a.f + x.fd.fat * x.g / 100,
        }), { g: 0, kcal: 0, p: 0, c: 0, f: 0 });
        const per = k => round1(k / tot.g * 100);
        totalsEl.innerHTML = `
          <b>${t('dishTotal')}:</b> ${Math.round(tot.g)} g · ${Math.round(tot.kcal)} kcal ·
          P ${round1(tot.p)}g · C ${round1(tot.c)}g · G ${round1(tot.f)}g<br>
          <span style="color:var(--text-soft)"><b>${t('per100Vals')}:</b>
          ${per(tot.kcal)} kcal · P ${per(tot.p)}g · C ${per(tot.c)}g · G ${per(tot.f)}g</span>`;
      };

      const bindRow = row => {
        const inp = $('.dr-name', row), list = $('.dr-list', row), grams = $('.dr-grams', row);
        inp.oninput = () => {
          rowFood.delete(row); recalc();
          const q = inp.value.trim().toLowerCase();
          if (q.length < 2) { list.classList.remove('open'); return; }
          const matches = allFoods().filter(fd => fd.name.toLowerCase().includes(q)).slice(0, 8);
          if (!matches.length) { list.classList.remove('open'); return; }
          list.innerHTML = matches.map((fd, i) =>
            `<button type="button" class="fs-item" data-i="${i}"><span>${esc(fd.name)}</span><small>${fd.kcal} kcal ${t('per100')}</small></button>`).join('');
          list.classList.add('open');
          $$('.fs-item', list).forEach(b => b.onclick = () => {
            const fd = matches[Number(b.dataset.i)];
            rowFood.set(row, fd);
            inp.value = fd.name;
            list.classList.remove('open');
            if (!grams.value) grams.value = Store.data.foodPrefs[fd.name.toLowerCase()] || 100;
            recalc();
          });
        };
        inp.onblur = () => setTimeout(() => list.classList.remove('open'), 200);
        grams.oninput = recalc;
        $('.dr-del', row).onclick = () => {
          if ($$('.dish-row', root).length === 1) return;
          rowFood.delete(row);
          row.remove();
          recalc();
        };
      };

      $$('.dish-row', root).forEach(bindRow);
      if (prefill?.length) {
        $$('.dish-row', root).forEach((row, i) => {
          const it = prefill[i];
          if (!it) return;
          rowFood.set(row, it.fd);
          $('.dr-name', row).value = it.fd.name;
          $('.dr-grams', row).value = it.g;
        });
        recalc();
      }
      $('#dishAdd', root).onclick = () => {
        $('#dishRows', root).insertAdjacentHTML('beforeend', rowHTML());
        bindRow($('#dishRows', root).lastElementChild);
      };

      $('#dishSave', root).onclick = () => {
        if (!validateForm(root)) { Toast.show(t('reqFields'), 'error'); return; }
        const items = collect();
        if (!items.length) { Toast.show(t('minOneIng'), 'error'); return; }
        const name = $('#dishName', root).value.trim();
        const totG = items.reduce((a, x) => a + x.g, 0);
        const sum = f => items.reduce((a, x) => a + x.fd[f] * x.g / 100, 0);
        const entry = {
          name,
          kcal: Math.round(sum('kcal') / totG * 100),
          protein: round1(sum('protein') / totG * 100),
          carbs: round1(sum('carbs') / totG * 100),
          fat: round1(sum('fat') / totG * 100),
          isDish: true,
          recipe: items.map(x => ({ name: x.fd.name, g: x.g })),
        };
        // upsert: se esiste già un alimento con lo stesso nome lo aggiorna
        const i = Store.data.customFoods.findIndex(fd => fd.name.toLowerCase() === name.toLowerCase());
        if (i >= 0) Store.data.customFoods[i] = entry; else Store.data.customFoods.push(entry);
        Store.data.foodPrefs[name.toLowerCase()] = totG; // grammatura tipica = il piatto intero
        Store.save();
        Modal.close();
        Toast.show(t('dishSaved', name));
      };
    },
  });
}

function compareDialog() {
  const ms = Stats.sortedMeasurements();
  if (ms.length < 2) { Toast.show(t('need2'), 'error'); return; }
  const opts = ms.map(m => `<option value="${m.id}">${fmtDate(m.date)}</option>`).join('');

  Modal.open({
    title: t('cmpTitle'), wide: true,
    body: `<div class="form-grid">
        <div class="field"><label>${t('from')}</label><select id="cmpA">${opts}</select></div>
        <div class="field"><label>${t('to')}</label><select id="cmpB">${opts}</select></div>
      </div><div id="cmpOut" class="mt"></div>`,
    onMount(root) {
      $('#cmpB', root).value = ms[ms.length - 1].id;
      const draw = () => {
        const a = ms.find(m => m.id === $('#cmpA', root).value);
        const b = ms.find(m => m.id === $('#cmpB', root).value);
        $('#cmpOut', root).innerHTML = `<div class="cmp-grid">
          <span class="cmp-h">${t('measureCol')}</span><span class="cmp-h">${fmtDateShort(a.date)}</span><span class="cmp-h">${fmtDateShort(b.date)}</span><span class="cmp-h" style="text-align:right">Δ</span>
          ${M_FIELDS.filter(f => a[f.key] != null && b[f.key] != null).map(f => {
            const d = round1(b[f.key] - a[f.key]);
            const pct = a[f.key] ? round1(d / a[f.key] * 100) : 0;
            const good = ['waist', 'abdomen', 'hips', 'weight', 'bodyFat', 'neck'].includes(f.key) ? d <= 0 : d >= 0;
            return `<span class="cmp-label">${fl(f)}</span><span>${nf(a[f.key])} ${f.unit}</span><span>${nf(b[f.key])} ${f.unit}</span>
              <span class="cmp-delta" style="color:${d === 0 ? 'var(--text-faint)' : good ? 'var(--emerald)' : 'var(--red)'}">${d > 0 ? '+' : ''}${nf(d)} (${pct > 0 ? '+' : ''}${nf(pct)}%)</span>`;
          }).join('')}
        </div>`;
      };
      $('#cmpA', root).onchange = draw;
      $('#cmpB', root).onchange = draw;
      draw();
    },
  });
}

/* =====================================================================
   PROFILO — modifica dati personali + foto
   ===================================================================== */
function avatarHTML(p) {
  if (p.avatar) return `<img src="${p.avatar}" alt="">`;
  return ((p.firstName?.[0] || '?') + (p.lastName?.[0] || '')).toUpperCase();
}

/* Ridimensiona l'immagine a 160px (crop quadrato) e restituisce dataURL JPEG */
function resizeImage(file, size = 160) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      const s = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      resolve(c.toDataURL('image/jpeg', 0.85));
      URL.revokeObjectURL(img.src);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function profileForm(user) {
  const p = Store.data.profile;
  let newAvatar = p.avatar;

  Modal.open({
    title: t('pfTitle'), wide: true,
    body: `
      <div class="photo-row">
        <div class="avatar-lg" id="pfAvatar">${avatarHTML(p)}</div>
        <div>
          <b>${t('pfPhoto')}</b>
          <div class="photo-actions">
            <button class="btn btn-sm" id="pfUpload">${t('pfUpload')}</button>
            <button class="btn btn-sm" id="pfRemovePhoto">${t('pfRemove')}</button>
            <input type="file" id="pfFile" accept="image/*" hidden>
          </div>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label>${t('firstName')} *</label><input id="pfFirst" data-req value="${esc(p.firstName)}"><div class="err-msg">${t('required')}</div></div>
        <div class="field"><label>${t('lastName')} *</label><input id="pfLast" data-req value="${esc(p.lastName)}"><div class="err-msg">${t('required')}</div></div>
        <div class="field"><label>${t('age')}</label><input type="number" min="10" max="100" id="pfAge" value="${p.age ?? ''}"></div>
        <div class="field"><label>${t('heightLbl')}</label><input type="number" min="0" id="pfHeight" value="${p.height ?? ''}"></div>
        <div class="field"><label>${t('sex')}</label>
          <select id="pfSex">
            <option value="m" ${p.sex === 'm' ? 'selected' : ''}>${t('sexM')}</option>
            <option value="f" ${p.sex === 'f' ? 'selected' : ''}>${t('sexF')}</option>
            <option value="na" ${p.sex === 'na' || !p.sex ? 'selected' : ''}>${t('sexNA')}</option>
          </select></div>
        <div class="field"><label>${t('goalLbl')}</label>
          <select id="pfGoal">${GOAL_KEYS.map(g => `<option value="${g}" ${p.goal === g ? 'selected' : ''}>${t('goal_' + g)}</option>`).join('')}</select></div>
        <div class="field full"><label>${t('pfBio')}</label><textarea id="pfBio" placeholder="${t('optional')}">${esc(p.bio || '')}</textarea></div>
      </div>`,
    footer: `<button class="btn" onclick="Modal.close()">${t('cancel')}</button><button class="btn btn-primary" id="pfSave">${t('save')}</button>`,
    onMount(root) {
      $('#pfUpload', root).onclick = () => $('#pfFile', root).click();
      $('#pfFile', root).onchange = async e => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          newAvatar = await resizeImage(file);
          $('#pfAvatar', root).innerHTML = `<img src="${newAvatar}" alt="">`;
        } catch { Toast.show(t('invalidFile'), 'error'); }
      };
      $('#pfRemovePhoto', root).onclick = () => {
        newAvatar = null;
        $('#pfAvatar', root).innerHTML = avatarHTML({ ...p, avatar: null });
      };

      $('#pfSave', root).onclick = () => {
        if (!validateForm(root)) { Toast.show(t('reqFields'), 'error'); return; }
        p.firstName = $('#pfFirst', root).value.trim();
        p.lastName = $('#pfLast', root).value.trim();
        p.age = $('#pfAge', root).value ? Number($('#pfAge', root).value) : null;
        p.height = $('#pfHeight', root).value ? Number($('#pfHeight', root).value) : null;
        p.sex = $('#pfSex', root).value;
        p.goal = $('#pfGoal', root).value;
        p.bio = $('#pfBio', root).value.trim();
        p.avatar = newAvatar;
        Store.save();
        Modal.close();
        applyUserToUI(user);
        Toast.show(t('pfSaved'));
        Router.render();
      };
    },
  });
}
