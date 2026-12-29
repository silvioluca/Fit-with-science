/* Fit with Science — 05-pages.js
   pagine dell’app
   Script classici in ordine: condividono lo scope lessicale globale. */
'use strict';

const Pages = {

  /* ------------------------------------------------ DASHBOARD */
  dashboard() {
    const m = Stats.latestM(), prev = Stats.prevM();
    const dWeight = m && prev ? round1(m.weight - prev.weight) : 0;
    const goals = Store.data.goals;
    const week = Stats.weekWorkouts();
    const weekMin = week.reduce((tt, w) => tt + w.duration, 0);
    const recent = Stats.sortedWorkouts().slice(0, 4);
    const recentM = [...Stats.sortedMeasurements()].reverse().slice(0, 4);
    const prs = Stats.personalRecords().slice(0, 5);
    const next = Stats.nextTemplate();
    const today = new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });

    return `
    <div class="page">
      <div class="page-head">
        <div class="page-title"><h1>${today}</h1><p>${t('dashWeek', week.length, goals.weeklyWorkouts)}</p></div>
        <div class="actions">
          ${actBtn('btnLog', 'plus', t('logWorkout'), true)}
        </div>
      </div>

      <div class="card next-card">
        <h2>${LIVE ? esc(LIVE.name || t('liveTitle')) : next ? esc(next.tpl.name) : t('nextNoTpl')}</h2>
        <p>${LIVE ? t('liveRunning') + ', ' + t('setProgress', LIVE.exs.reduce((a, e) => a + e.done, 0), LIVE.exs.reduce((a, e) => a + e.total, 0))
          : next ? `${t('nextSession')}: ${next.tpl.exercises.length} ${t('exercises')}, ${next.last ? t('nextLast', fmtDateShort(next.last)) : t('nextNever')}` : t('nextNoTplP')}</p>
        <button class="btn btn-primary" data-quick="live">${LIVE ? t('liveResume') : t('liveStart')}</button>
      </div>

      <div class="grid grid-stats">
        ${statCard(t('curWeight'), m ? `${nf(m.weight)}<small> kg</small>` : '—', m && prev ? (dWeight <= 0 ? `−${nf(Math.abs(dWeight))} kg ${t('vsPrev')}` : `+${nf(dWeight)} kg ${t('vsPrev')}`) : '', dWeight <= 0 ? 'delta-down' : 'delta-up')}
        ${statCard('BMI', nf(Stats.bmi(m)), m ? t('bmiSub') : '', 'delta-neutral')}
        ${statCard(t('bodyFat'), m?.bodyFat ? `${nf(m.bodyFat)}<small> %</small>` : '—', prev?.bodyFat && m?.bodyFat ? `${nfs(round1(m.bodyFat - prev.bodyFat))} % ${t('vsPrev')}` : '', 'delta-down')}
        ${statCard(t('streak'), `${Stats.streak()}<small> ${t('days')}</small>`, t('streakSub'), 'delta-neutral')}
        ${statCard(t('workouts7'), `${week.length}<small> / ${goals.weeklyWorkouts}</small>`, `${weekMin} ${t('minTotal')}`, 'delta-neutral')}
        ${(() => {
          const wp = Stats.weightPaceClass();
          if (!wp) return statCard(t('weightPace'), '—', '', 'delta-neutral');
          const label = wp.level === 'stable' ? t('wpStable') : wp.level === 'moderate' ? t('wpModerate') : t('wpFast');
          const cls = wp.level === 'fast' ? 'delta-up' : 'delta-good';
          return statCard(t('weightPace'), `${nfs(wp.pctWeek)}<small> ${t('perWeek')}</small>`, label, cls);
        })()}
      </div>

      <div class="card mt">
        <div class="card-title">${t('insTitle')}</div><div class="card-sub">${t('insSub')}</div>
        ${buildInsights().map(n => `<div class="list-row insight ${n.warn ? 'warn' : ''}">
          ${ic(n.icon)}<span>${esc(n.text)}</span>
        </div>`).join('')}
      </div>

      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head-row"><div><div class="card-title">${t('weightTrend')}</div><div class="card-sub">${t('weightTrendSub')}</div></div></div>
          <div class="chart-wrap"><canvas id="chWeight"></canvas></div></div>
        <div class="card"><div class="card-title">${t('volTitle')}</div><div class="card-sub">${t('volSub')}</div>
          <div class="chart-wrap"><canvas id="chVolume"></canvas></div></div>
        <div class="card"><div class="card-title">${t('dailyKcal')}</div><div class="card-sub">${t('kcalSub')}</div>
          <div class="chart-wrap"><canvas id="chKcal"></canvas></div></div>
        <div class="card"><div class="card-title">${t('macroToday')}</div><div class="card-sub">${t('distribution')}</div>
          <div class="chart-wrap"><canvas id="chMacro"></canvas></div></div>
      </div>

      <div class="grid grid-3 mt">
        <div class="card"><div class="card-title">${t('lastWorkouts')}</div><div class="card-sub">${t('recentSessions')}</div>
          ${recent.length ? recent.map(w => `<div class="list-row"><div class="list-main"><b>${esc(w.name)}</b><span>${fmtDateShort(w.date)} · ${w.exercises.length} ${t('exercises')}</span></div>
            <div class="list-end"><b>${Math.round(Stats.workoutVolume(w)).toLocaleString(locale())} kg</b>${w.duration} min</div></div>`).join('')
          : emptyState('dumbbell', t('noWork'), t('noWorkP'))}
        </div>
        <div class="card"><div class="card-title">${t('lastMeasures')}</div><div class="card-sub">${t('weightWaist')}</div>
          ${recentM.length ? recentM.map(x => `<div class="list-row"><div class="list-main"><b>${nf(x.weight)} kg</b><span>${fmtDateShort(x.date)}</span></div>
            <div class="list-end"><b>${nf(x.waist)} cm</b>${t('waistLow')}</div></div>`).join('')
          : emptyState('ruler', t('noMeas'), t('noMeasP'))}
        </div>
        <div class="card"><div class="card-title">${t('prs')}</div><div class="card-sub">${t('prSub')}</div>
          ${prs.length ? prs.map((p2, i) => `<div class="pr-item"><span class="pr-rank">${i + 1}</span>
            <div><div class="pr-name">${esc(p2.name)}</div><div class="pr-detail">${nf(p2.weight)} kg × ${p2.reps} · ${fmtDateShort(p2.date)}</div></div>
            <span class="pr-value">${Math.round(p2.orm)} kg</span></div>`).join('')
          : emptyState('trophy', t('noPr'), t('noPrP'))}
        </div>
      </div>
    </div>`;
  },

  dashboardCharts() {
    const ms = Stats.sortedMeasurements();
    Charts.make('chWeight', {
      type: 'line',
      data: {
        labels: ms.map(m => fmtDateShort(m.date)),
        datasets: [{
          label: t('weightKg'), data: ms.map(m => m.weight),
          borderColor: Charts.colors.emerald, backgroundColor: Charts.gradient('chWeight', Charts.colors.emerald),
          fill: true, tension: .2, pointRadius: 3, pointHoverRadius: 6, borderWidth: 2,
        }, {
          label: t('ma7'), data: Stats.weightMA7(), // il trend vero: il peso giorno-per-giorno oscilla
          borderColor: Charts.colors.blue, borderDash: [6, 5], pointRadius: 0, borderWidth: 2, tension: .2, fill: false,
        }],
      },
      options: Charts.baseOpts(),
    });

    const ws = [...Store.data.workouts].sort((a, b) => a.date.localeCompare(b.date));
    Charts.make('chVolume', {
      type: 'bar',
      data: {
        labels: ws.map(w => fmtDateShort(w.date)),
        datasets: [{ label: t('volumeKg'), data: ws.map(w => Math.round(Stats.workoutVolume(w))), backgroundColor: Charts.lastAccent(ws.length), borderRadius: 3, maxBarThickness: 26 }],
      },
      options: Charts.baseOpts(),
    });

    const days = [...Array(7)].map((_, i) => daysAgo(6 - i));
    Charts.make('chKcal', {
      type: 'bar',
      data: {
        labels: days.map(fmtDateShort),
        datasets: [
          { label: t('kcalLbl2'), data: days.map(d => Math.round(Stats.dayMacros(d).kcal)), backgroundColor: Charts.lastAccent(days.length), borderRadius: 3, maxBarThickness: 30 },
          { label: t('goalLbl2'), data: days.map(() => Store.data.goals.kcal), type: 'line', borderColor: Charts.colors.amber, borderDash: [6, 5], pointRadius: 0, borderWidth: 2 },
        ],
      },
      options: Charts.baseOpts(),
    });

    const mac = Stats.dayMacros(todayISO());
    Charts.make('chMacro', {
      type: 'doughnut',
      data: {
        labels: [t('proteinS'), t('carbsS'), t('fatS')],
        datasets: [{ data: [mac.protein * 4, mac.carbs * 4, mac.fat * 9].map(Math.round), backgroundColor: [Charts.colors.emerald, Charts.colors.blue, Charts.colors.purple], borderWidth: 0, hoverOffset: 8 }],
      },
      options: { ...Charts.baseOpts({ cutout: '62%' }), scales: {} },
    });
  },

  /* ------------------------------------------------ MISURE */
  misure() {
    return `
    <div class="page">
      <div class="page-head">
        <div class="page-title"><h1>${t('navMeas')}</h1><p>${t('measSub')}</p></div>
        <div class="actions">
          ${actBtn('btnCompare', 'swap', t('cmpDates'))}
          ${actBtn('btnAddM', 'plus', t('addMeasure'), true)}
        </div>
      </div>

      <div class="grid grid-2">
        <div class="card"><div class="card-head-row"><div><div class="card-title">${t('trendTime')}</div><div class="card-sub">${t('selectMeasure')}</div></div>
          <select id="mMetric" class="table-search">
            ${M_FIELDS.map(f => `<option value="${f.key}">${fl(f)}</option>`).join('')}
          </select></div>
          <div class="chart-wrap"><canvas id="chMeasure"></canvas></div></div>
        <div class="card"><div class="card-title">${t('deltasPct')}</div><div class="card-sub">${t('fullHistory')}</div>
          <div class="chart-wrap"><canvas id="chDeltas"></canvas></div></div>
      </div>

      <div class="card mt"><div class="card-title">${t('allMeasChart')}</div><div class="card-sub">${t('allMeasSub')}</div>
        <div class="chart-wrap tall"><canvas id="chAllMeas"></canvas></div></div>

      <div class="card mt">
        <div class="card-title">${t('leanMassTitle')}</div><div class="card-sub">${t('leanMassSub')}</div>
        ${Stats.leanMassSeries().length ? `<div class="chart-wrap"><canvas id="chLeanMass"></canvas></div>` : emptyState('scale', t('noResults'), t('leanMassNeed'))}
      </div>

      <div class="card table-card mt">
        <div class="table-toolbar"><div class="card-title">${t('historyMeas')}</div>
          <div class="spacer">
            <input class="table-search" id="mSearch" placeholder="${t('searchMini')}">
            <button class="btn btn-sm" id="mCsv">CSV</button>
            <button class="btn btn-sm" id="mPdf">PDF</button>
          </div></div>
        <div id="mTable"></div>
      </div>
    </div>`;
  },

  misureMount() {
    const F = k => M_FIELDS.find(f => f.key === k);
    const cols = [
      { key: 'date', label: t('date'), render: r => fmtDate(r.date) },
      { key: 'weight', label: t('weightKg') },
      { key: 'bodyFat', label: t('fatPct'), render: r => r.bodyFat ?? '—' },
      { key: 'waist', label: fl(F('waist')), render: r => r.waist ?? '—' },
      { key: 'chest', label: fl(F('chest')), render: r => r.chest ?? '—' },
      { key: 'hips', label: fl(F('hips')), render: r => r.hips ?? '—' },
      { key: 'arm', label: fl(F('arm')), render: r => r.arm ?? '—' },
      { key: 'thigh', label: fl(F('thigh')), render: r => r.thigh ?? '—' },
    ];
    const table = renderTable({
      mountId: 'mTable', columns: cols, rows: Store.data.measurements, csvName: 'misure',
      onEdit: id => measurementForm(Store.data.measurements.find(x => x.id === id)),
      onDelete: id => confirmDialog(t('delMeasConfirm'), () => {
        Store.data.measurements = Store.data.measurements.filter(x => x.id !== id);
        Store.save(); Toast.show(t('measDeleted')); Router.render();
      }),
      emptyMsg: t('firstMeasHint'),
      mobile: r => ({ title: fmtDate(r.date), sub: [r.waist != null && `${t('waistLow')} ${nf(r.waist)} cm`, r.bodyFat != null && `${t('bodyFat').toLowerCase()} ${nf(r.bodyFat)}%`].filter(Boolean).join(', '), end: `${nf(r.weight)} kg` }),
    });
    $('#mSearch').oninput = e => table.search(e.target.value);
    $('#mCsv').onclick = () => table.exportCSV();
    $('#mPdf').onclick = () => window.print();
    $('#btnAddM').onclick = () => measurementForm();
    $('#btnCompare').onclick = () => compareDialog();

    const drawMetric = key => {
      Charts.registry = Charts.registry.filter(c => (c.canvas.id === 'chMeasure' ? (c.destroy(), false) : true));
      const ms = Stats.sortedMeasurements();
      const f = F(key);
      Charts.make('chMeasure', {
        type: 'line',
        data: {
          labels: ms.map(m => fmtDateShort(m.date)),
          datasets: [{ label: `${fl(f)} (${f.unit})`, data: ms.map(m => m[key]), borderColor: Charts.colors.emerald, backgroundColor: Charts.gradient('chMeasure', Charts.colors.emerald), fill: true, tension: .2, pointRadius: 3, borderWidth: 2, spanGaps: true }],
        },
        options: Charts.baseOpts(),
      });
    };
    drawMetric('weight');
    $('#mMetric').onchange = e => drawMetric(e.target.value);

    // Grafico unico con tutte le misure: variazione % dal primo rilevamento
    // di ogni serie → unità diverse (kg, cm, %) confrontabili sullo stesso asse
    {
      const ms = Stats.sortedMeasurements();
      const palette = ['#0f8a5f', '#c98a1b', '#2f7fb0', '#c0483f', '#7a6fae', '#4c9aa0', '#b0628b', '#7f9440', '#b5703a', '#5f7f9c', '#8a8f3a', '#8d7a6b'];
      const shown = ['weight', 'waist', 'chest', 'arm']; // le altre si accendono dalla legenda
      const fields = M_FIELDS.filter(f => f.key !== 'height'); // l'altezza è costante
      const raw = {}; // valori assoluti per il tooltip
      const pct = f => {
        const base = ms.map(m => m[f.key]).find(v => v != null);
        raw[f.key] = ms.map(m => m[f.key]);
        return ms.map(m => (m[f.key] == null || !base) ? null : round1((m[f.key] / base - 1) * 100));
      };
      const base = Charts.baseOpts();
      Charts.make('chAllMeas', {
        type: 'line',
        data: {
          labels: ms.map(m => fmtDateShort(m.date)),
          datasets: fields.map((f, i) => ({
            label: fl(f),
            data: pct(f),
            _key: f.key, _unit: f.unit, hidden: !shown.includes(f.key),
            borderColor: palette[i % palette.length],
            backgroundColor: palette[i % palette.length],
            tension: .2, pointRadius: 3, pointHoverRadius: 6, borderWidth: 2, spanGaps: true, fill: false,
          })),
        },
        options: {
          ...base,
          scales: { ...base.scales, y: { ...base.scales.y, ticks: { ...base.scales.y.ticks, callback: v => v + '%' } } },
          plugins: {
            ...base.plugins,
            tooltip: {
              ...base.plugins.tooltip,
              callbacks: {
                label: ctx => {
                  const abs = raw[ctx.dataset._key]?.[ctx.dataIndex];
                  const p = ctx.parsed.y;
                  return ` ${ctx.dataset.label}: ${nfs(p)}% (${abs} ${ctx.dataset._unit})`;
                },
              },
            },
          },
        },
      });
    }

    const s = Stats.sortedMeasurements();
    if (s.length >= 2) {
      const first = s[0], last = s[s.length - 1];
      const keys = M_FIELDS.filter(f => f.key !== 'height' && first[f.key] != null && last[f.key] != null).slice(0, 10);
      Charts.make('chDeltas', {
        type: 'bar',
        data: {
          labels: keys.map(fl),
          datasets: [{
            label: t('changePct'),
            data: keys.map(f => round1((last[f.key] - first[f.key]) / first[f.key] * 100)),
            backgroundColor: keys.map(f => (last[f.key] - first[f.key]) <= 0 ? Charts.colors.emerald + 'cc' : Charts.colors.blue + 'cc'),
            borderRadius: 3, maxBarThickness: 26,
          }],
        },
        options: (o => { o.indexAxis = 'y'; o.scales.y.ticks = { ...o.scales.y.ticks, autoSkip: false }; return o; })(Charts.baseOpts()),
      });
    }

    const lean = Stats.leanMassSeries();
    if (lean.length) {
      Charts.make('chLeanMass', {
        type: 'line',
        data: {
          labels: lean.map(m => fmtDateShort(m.date)),
          datasets: [
            { label: t('weightKg'), data: lean.map(m => m.weight), borderColor: Charts.colors.blue, tension: .2, pointRadius: 3, borderWidth: 2, spanGaps: true },
            { label: t('leanMassLbl'), data: lean.map(m => m.lean), borderColor: Charts.colors.emerald, backgroundColor: Charts.gradient('chLeanMass', Charts.colors.emerald), fill: true, tension: .2, pointRadius: 3, borderWidth: 2, spanGaps: true },
          ],
        },
        options: Charts.baseOpts(),
      });
    }
  },

  /* ------------------------------------------------ ALLENAMENTO */
  allenamento() {
    const ws = Stats.sortedWorkouts();
    const totVol = ws.reduce((tt, w) => tt + Stats.workoutVolume(w), 0);
    const totEx = ws.reduce((tt, w) => tt + w.exercises.length, 0);

    return `
    <div class="page">
      <div class="page-head">
        <div class="page-title"><h1>${t('navWork')}</h1><p>${t('workSub')}</p></div>
        <div class="actions">
          <button class="btn desk-only" id="btnTemplates">${t('templates')} (${Store.data.templates.length})</button>
          ${actBtn('btnAddW', 'plus', t('logTitle'))}
          ${actBtn('btnLive', 'play', LIVE ? t('liveResume') : t('liveStart'), true)}
        </div>
      </div>

      <div class="seg" id="workTabs" role="tablist" style="margin-bottom:16px">
        ${[['sessions', 'tabSessions'], ['stats', 'tabStats'], ['exercises', 'tabExercises']].map(([k, l]) => `<button type="button" role="tab" data-wtab="${k}" class="${State.workTab === k ? 'active' : ''}" aria-selected="${State.workTab === k}">${t(l)}</button>`).join('')}
      </div>

      <section data-wpanel="stats" ${State.workTab === 'stats' ? '' : 'hidden'}>
      <div class="grid grid-stats">
        ${statCard(t('totSessions'), ws.length, t('inHistory'), 'delta-neutral')}
        ${statCard(t('totVolume'), `${nf(Math.round(totVol / 1000))}<small> t</small>`, t('liftedTotal'), 'delta-neutral')}
        ${statCard(t('exDone'), totEx, t('avgPerSession', nf(round1(totEx / (ws.length || 1)))), 'delta-neutral')}
        ${statCard(t('avgDuration'), `${Math.round(ws.reduce((tt, w) => tt + w.duration, 0) / (ws.length || 1))}<small> min</small>`, t('perSession'), 'delta-neutral')}
      </div>

      <div class="grid grid-2 mt">
        <div class="card"><div class="card-title">${t('volOverTime')}</div><div class="card-sub">${t('kgPerSession')}</div>
          <div class="chart-wrap"><canvas id="chWVol"></canvas></div></div>
        <div class="card"><div class="card-title">${t('muscleFreq')}</div><div class="card-sub">${t('setsPerGroup')}</div>
          <div class="chart-wrap"><canvas id="chWRadar"></canvas></div></div>
        <div class="card"><div class="card-title">${t('weeklySets')}</div><div class="card-sub">${t('weeklySetsSub')}</div>
          ${(() => {
            const sets = Stats.weeklySetsByGroup();
            const keys = Object.keys(sets).filter(k => k !== 'Cardio' && k !== 'Altro');
            if (!keys.length) return emptyState('dumbbell', t('noWork'), t('noWorkP'));
            return keys.sort((a, b) => sets[b] - sets[a]).map(k => {
              const n = sets[k];
              const color = n < 10 ? 'var(--amber)' : n <= 20 ? 'var(--emerald)' : 'var(--red)';
              return `<div class="bar-row"><span>${esc(gDisp(k))}</span>
                <div class="progress"><div class="progress-fill" style="width:${Math.min(100, n / 24 * 100)}%;background:${color}"></div></div>
                <span>${n} ${t('setsUnit')}</span>
              </div>`;
            }).join('');
          })()}
        </div>
        <div class="card"><div class="card-title">${t('repRangeTitle')}</div><div class="card-sub">${t('repRangeSub')}</div>
          <div class="chart-wrap short"><canvas id="chRepRange"></canvas></div></div>
      </div>

      <div class="grid grid-2 mt">
        <div class="card">
          <div class="card-title">${t('stagTitle')}</div><div class="card-sub">${t('stagSub')}</div>
          ${(() => {
            const trends = Stats.exerciseTrends();
            if (!trends.length) return emptyState('trending', t('noResults'), t('stagNoData'));
            const dot = trend => trend === 'up' ? 'var(--emerald)' : trend === 'down' ? 'var(--red)' : 'var(--amber)';
            const label = trend => trend === 'up' ? t('stagUp') : trend === 'down' ? t('stagDown') : t('stagFlat');
            return trends.slice(0, 8).map(x => `<div class="pr-item">
              <div><div class="pr-name">${esc(x.name)}</div><div class="pr-detail">1RM ${nf(x.latest)} kg, ${label(x.trend)}</div></div>
              <span class="pr-value" style="color:${dot(x.trend)}">${nfs(x.pctWeek)}${t('perWeek')}</span>
            </div>`).join('');
          })()}
        </div>
        <div class="card">
          <div class="card-title">${t('monoTitle')}</div><div class="card-sub">${t('monoSub')}</div>
          ${(() => {
            const mono = Stats.trainingMonotony();
            if (!mono) return emptyState('gauge', t('noResults'), t('monoNeed'));
            const label = mono.level === 'low' ? t('monoLow') : mono.level === 'moderate' ? t('monoMod') : t('monoHigh');
            const color = mono.level === 'low' ? 'var(--emerald)' : mono.level === 'moderate' ? 'var(--amber)' : 'var(--red)';
            return `<div style="display:flex;align-items:baseline;gap:12px;margin-bottom:12px">
              <span style="font-size:32px;font-weight:600;color:${color}">${nf(mono.monotony)}</span>
              <span style="font-size:13px;color:var(--text-soft)">${label}</span>
            </div>
            <div class="chart-wrap short"><canvas id="chMonotony"></canvas></div>`;
          })()}
        </div>
      </div>

      </section>

      <section data-wpanel="sessions" ${State.workTab === 'sessions' ? '' : 'hidden'}>
      <div class="card table-card">
        <div class="table-toolbar"><div class="card-title">${t('workHistory')}</div>
          <div class="spacer">
            <input class="table-search" id="wSearch" placeholder="${t('searchMini')}">
            <button class="btn btn-sm" id="wCsv">CSV</button>
          </div></div>
        <div id="wTable"></div>
      </div>

      <div class="mt bottom-share-wrap">
        <button class="btn" id="workShare">${t('shareDay')}</button>
      </div>
      </section>

      <section data-wpanel="exercises" ${State.workTab === 'exercises' ? '' : 'hidden'}>
      <div class="card table-card">
        <div class="table-toolbar"><div><div class="card-title">${t('exHistCard')}</div><div class="card-sub">${t('exHistSub')}</div></div>
          <div class="spacer"><select id="exHistSel" class="table-search"></select></div></div>
        <div class="expl-body-pad"><div class="chart-wrap short"><canvas id="chExHistCard"></canvas></div></div>
      </div>

      <div class="card table-card mt">
        <div class="table-toolbar"><div><div class="card-title">${t('explTitle')}</div><div class="card-sub">${t('explSub')}</div></div>
          <div class="spacer">
            <input class="table-search" id="explSearch" placeholder="${t('searchMini')}">
            <select class="table-search" id="explGroupSel">
              <option value="">${t('all')}</option>
              ${MUSCLE_GROUPS.filter(g => g.k !== 'Altro').map(g => `<option value="${g.k}">${gLabel(g)}</option>`).join('')}
            </select>
          </div></div>
        <div class="expl-body-pad">
          <div class="expl-list" id="explList"></div>
          <div class="dish-make-bar" id="explBar" style="display:none">
            <button type="button" class="btn btn-primary" id="explMake">${t('newWork')} (<span id="explCount">0</span>)</button>
          </div>
        </div>
      </div>
      </section>
    </div>`;
  },

  allenamentoMount() {
    const rows = Stats.sortedWorkouts().map(w => ({
      ...w, volume: Math.round(Stats.workoutVolume(w)), nEx: w.exercises.length,
    }));
    const table = renderTable({
      mountId: 'wTable', csvName: 'allenamenti', rows,
      columns: [
        { key: 'date', label: t('date'), render: r => fmtDate(r.date) },
        { key: 'name', label: t('name'), render: r => `<b>${esc(r.name)}</b>` },
        { key: 'group', label: t('group'), render: r => `${esc(r.group)}` },
        { key: 'nEx', label: t('exsCol') },
        { key: 'volume', label: t('volumeKg'), render: r => r.volume.toLocaleString(locale()) },
        { key: 'duration', label: t('durationMin') },
      ],
      onShare: id => shareDialog(workoutShareText(Store.data.workouts.find(x => x.id === id))),
      onEdit: id => workoutForm(Store.data.workouts.find(x => x.id === id)),
      onDelete: id => confirmDialog(t('delWorkConfirm'), () => {
        Store.data.workouts = Store.data.workouts.filter(x => x.id !== id);
        Store.save(); Toast.show(t('workDeleted')); Router.render();
      }),
      emptyMsg: t('firstWorkHint'),
      mobile: r => ({ title: esc(r.name), sub: `${fmtDateShort(r.date)}, ${r.nEx} ${t('exercises')}, ${r.duration} min`, end: `${nf(r.volume)} kg` }),
    });
    $('#wSearch').oninput = e => table.search(e.target.value);
    $('#wCsv').onclick = () => table.exportCSV();
    $('#btnAddW').onclick = () => workoutForm();
    $('#btnTemplates').onclick = () => templatesDialog();
    $('#btnLive').onclick = () => liveStartDialog();
    $$('[data-wtab]').forEach(b => b.onclick = () => {
      State.workTab = b.dataset.wtab;
      $$('[data-wtab]').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-selected', x === b); });
      $$('[data-wpanel]').forEach(p => { p.hidden = p.dataset.wpanel !== State.workTab; });
      Charts.registry.forEach(c => c.resize()); // i grafici nati nascosti misurano ora lo spazio
    });
    $('#workShare').onclick = () => sharePeriodDialog(todayISO(), false);

    // Storico esercizio: dropdown degli esercizi svolti (con dati validi)
    {
      const seen = new Map(); // nome canonico → data più recente
      Stats.sortedWorkouts().forEach(w => w.exercises.forEach(e => {
        if (e.mode === 'time' || !e.weight) return;
        if (!seen.has(e.name)) seen.set(e.name, w.date);
      }));
      const names = [...seen.keys()]; // già in ordine di uso più recente
      const sel = $('#exHistSel');
      if (!names.length) {
        sel.style.display = 'none';
      } else {
        sel.innerHTML = names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
        const draw = name => {
          Charts.registry = Charts.registry.filter(c => (c.canvas.id === 'chExHistCard' ? (c.destroy(), false) : true));
          const rows = exerciseHistoryRows(name);
          Charts.make('chExHistCard', {
            type: 'line',
            data: {
              labels: rows.map(r => fmtDateShort(r.date)),
              datasets: [
                { label: t('bestSet') + ' (kg)', data: rows.map(r => r.weight), borderColor: Charts.colors.blue, tension: .2, pointRadius: 3, borderWidth: 2 },
                { label: t('est1rm') + ' (kg)', data: rows.map(r => r.orm), borderColor: Charts.colors.emerald, borderDash: [6, 5], tension: .2, pointRadius: 2, borderWidth: 2 },
              ],
            },
            options: Charts.baseOpts(),
          });
        };
        sel.onchange = () => draw(sel.value);
        draw(names[0]);
      }
    }

    initExerciseExplorer();

    const ws = [...Store.data.workouts].sort((a, b) => a.date.localeCompare(b.date));
    Charts.make('chWVol', {
      type: 'line',
      data: {
        labels: ws.map(w => fmtDateShort(w.date)),
        datasets: [{ label: t('volumeKg'), data: ws.map(w => Math.round(Stats.workoutVolume(w))), borderColor: Charts.colors.emerald, backgroundColor: Charts.gradient('chWVol', Charts.colors.emerald), fill: true, tension: .2, pointRadius: 3, borderWidth: 2 }],
      },
      options: Charts.baseOpts(),
    });

    const freq = Stats.muscleFrequency();
    const gkeys = Object.keys(freq);
    if (gkeys.length) {
      Charts.make('chWRadar', {
        type: 'radar',
        data: {
          labels: gkeys.map(gDisp),
          datasets: [{ label: t('totalSets'), data: gkeys.map(l => freq[l]), borderColor: Charts.colors.emerald, backgroundColor: Charts.colors.emerald + '22', pointBackgroundColor: Charts.colors.emerald, borderWidth: 2 }],
        },
        options: {
          ...Charts.baseOpts(), scales: {
            r: {
              grid: { color: getComputedStyle(document.documentElement).getPropertyValue('--border').trim() },
              pointLabels: { color: getComputedStyle(document.documentElement).getPropertyValue('--text-soft').trim(), font: { family: 'Archivo', size: 12 } },
              ticks: { display: false },
            },
          },
        },
      });
    }

    const rr = Stats.repRangeDistribution();
    if (rr.strength || rr.hypertrophy || rr.endurance) {
      Charts.make('chRepRange', {
        type: 'doughnut',
        data: {
          labels: [t('rrStrength'), t('rrHyper'), t('rrEndur')],
          datasets: [{ data: [rr.strength, rr.hypertrophy, rr.endurance], backgroundColor: [Charts.colors.blue, Charts.colors.emerald, Charts.colors.purple], borderWidth: 0, hoverOffset: 8 }],
        },
        options: { ...Charts.baseOpts({ cutout: '62%' }), scales: {} },
      });
    }

    const mono = Stats.trainingMonotony();
    if (mono) {
      const wLabels = [...Array(mono.weeks.length)].map((_, i) => {
        const from = daysAgo((mono.weeks.length - 1 - i) * 7 + 6); // stesso calcolo di trainingMonotony()
        return fmtDateShort(from);
      });
      Charts.make('chMonotony', {
        type: 'bar',
        data: {
          labels: wLabels,
          datasets: [{ label: t('calVolume'), data: mono.weeks, backgroundColor: Charts.lastAccent(mono.weeks.length), borderRadius: 3, maxBarThickness: 26 }],
        },
        options: { ...Charts.baseOpts(), plugins: { ...Charts.baseOpts().plugins, legend: { display: false } } },
      });
    }
  },

  /* ------------------------------------------------ ALIMENTAZIONE */
  alimentazione() {
    const date = State.foodDate;
    const mac = Stats.dayMacros(date);
    const g = Store.data.goals;
    const water = Store.data.water[date] || 0;
    const meals = Stats.mealsFor(date);

    const mealBlocks = MEAL_KEYS.map(mn => {
      const foods = meals.filter(m => m.meal === mn);
      const kcal = foods.reduce((tt, f) => tt + f.kcal, 0);
      return `<div class="card meal-card">
        <div class="card-head-row"><div><div class="card-title">${mealLabel(mn)}</div>${foods.length ? `<div class="card-sub">${nf(Math.round(kcal))} kcal</div>` : ''}</div>
          <div class="td-actions">
            ${foods.length ? `<button class="btn-icon" data-dishsel="${mn}" title="${t('createDish')}" aria-label="${t('createDish')}">${ic('dish')}</button>` : ''}
            ${addBtn(`data-addfood="${mn}"`, `${t('foodItem')}: ${mealLabel(mn)}`)}
          </div></div>
        ${foods.map(f => `<div class="list-row" data-mid="${f.id}">
          <div class="list-main"><b>${esc(f.name)}</b><span>${esc(f.qty)}, P ${nf(f.protein)} C ${nf(f.carbs)} G ${nf(f.fat)}</span></div>
          <div class="list-end"><b>${Math.round(f.kcal)}</b></div>
          <div class="td-actions"><button class="btn-icon" data-editfood="${f.id}" aria-label="${t('edit')}">${ic('pencil')}</button><button class="btn-icon danger" data-delfood="${f.id}" aria-label="${t('del')}">${ic('trash')}</button></div>
        </div>`).join('')}
        <div class="dish-make-bar"><button class="btn btn-sm btn-primary" data-dishmk="${mn}">${t('createDish')} (<span class="msel-count">0</span>)</button></div>
      </div>`;
    }).join('');
    const kcal = Math.round(mac.kcal), left = g.kcal - kcal;
    const isToday = date >= todayISO();

    return `
    <div class="page">
      <div class="page-head">
        <div class="page-title"><h1>${t('navFood')}</h1></div>
        <div class="day-nav">
          <button class="btn-icon" id="foodPrev" aria-label="${t('prevDay')}">${ic('chevL')}</button>
          <input type="date" id="foodDate" aria-label="${t('date')}" value="${date}" max="${todayISO()}">
          <button class="btn-icon" id="foodNext" aria-label="${t('nextDay')}" ${isToday ? 'disabled style="opacity:.35"' : ''}>${ic('chevR')}</button>
        </div>
        <div class="actions">
          ${actBtn('dishBtn', 'dish', t('createDish'))}
          ${actBtn('foodAdd', 'plus', t('addMealBtn'), true)}
        </div>
      </div>

      <div class="card">
        <div class="kcal-line"><span><strong>${nf(kcal)}</strong> ${t('dayEaten', nf(g.kcal))}</span><span>${left >= 0 ? t('kcalLeft', nf(left)) : t('kcalOver', nf(-left))}</span></div>
        <div class="progress"><div class="progress-fill ${left < 0 ? 'over' : ''}" style="width:${Math.min(100, kcal / g.kcal * 100)}%"></div></div>
        <div class="macro-3">
          ${macroBar(t('proteinS'), Math.round(mac.protein), g.protein, 'g')}
          ${macroBar(t('carbsS'), Math.round(mac.carbs), g.carbs, 'g')}
          ${macroBar(t('fatS'), Math.round(mac.fat), g.fat, 'g')}
        </div>
      </div>

      <div class="grid grid-2 mt">${mealBlocks}</div>

      <div class="card mt">
        <div class="card-title">${t('water')}</div><div class="card-sub">${water} / ${g.waterGlasses} ${t('glasses')} (${nf(round1(water * 0.25))} L)</div>
        <div class="water-glasses">
          ${[...Array(g.waterGlasses)].map((_, i) => `<button class="water-glass ${i < water ? 'full' : ''}" data-water="${i + 1}" aria-label="${i + 1} ${t('glasses')}" aria-pressed="${i < water}">${ic('droplet')}</button>`).join('')}
        </div>
      </div>

      <div class="grid grid-stats mt">
        ${(() => {
          const pk = Stats.proteinPerKg(date);
          return pk != null
            ? statCard(t('proteinPerKg'), `${nf(pk)}<small> g/kg</small>`, t('proteinPerKgSub', nf(1.6), nf(2.2)), 'delta-neutral')
            : statCard(t('proteinPerKg'), '—', '', 'delta-neutral');
        })()}
        ${statCard(t('adherStreak'), `${Stats.dietAdherenceStreak()}<small> ${t('days')}</small>`, t('adherStreakSub'), 'delta-neutral')}
      </div>

      <div class="grid grid-2 mt">
        <div class="card"><div class="card-title">${t('weekSummary')}</div><div class="card-sub">${t('distribution')}</div>
          <div class="chart-wrap short"><canvas id="chWeekKcal"></canvas></div></div>
        <div class="card">
          <div class="card-title">${t('proteinSplitTitle')}</div><div class="card-sub">${t('proteinSplitSub')}</div>
          ${Object.values(Stats.mealProteinSplit()).some(v => v > 0)
            ? `<div class="chart-wrap short"><canvas id="chProteinSplit"></canvas></div>`
            : emptyState('utensils', t('noResults'), t('proteinSplitNeed'))}
        </div>
      </div>

      <div class="mt bottom-share-wrap">
        <button class="btn" id="foodShare">${t('shareDay')}</button>
      </div>
    </div>`;
  },

  alimentazioneMount() {
    const goDay = iso => { if (!iso || iso > todayISO()) return; State.foodDate = iso; Router.render(); };
    const shift = n => { const d = new Date(State.foodDate + 'T00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
    $('#foodDate').onchange = e => goDay(e.target.value);
    $('#foodPrev').onclick = () => goDay(shift(-1));
    $('#foodNext').onclick = () => goDay(shift(1));
    $('#foodShare').onclick = () => sharePeriodDialog(State.foodDate, true);
    $('#dishBtn').onclick = () => dishForm();
    $('#foodAdd').onclick = () => foodForm();
    // Selezione alimenti nella card pasto → piatto precompilato
    $$('[data-dishsel]').forEach(b => b.onclick = () => {
      const card = b.closest('.meal-card');
      card.classList.toggle('sel-mode');
      if (!card.classList.contains('sel-mode')) { // uscita: pulisce la selezione
        $$('.list-row.msel-on', card).forEach(r => r.classList.remove('msel-on'));
        $('.msel-count', card).textContent = 0;
      }
    });
    $$('.meal-card .list-row[data-mid]').forEach(row => row.addEventListener('click', e => {
      const card = row.closest('.meal-card');
      if (e.target.closest('.td-actions')) return; // modifica/elimina restano cliccabili
      if (!card.classList.contains('sel-mode')) { foodForm(Store.data.meals.find(m => m.id === row.dataset.mid)); return; }
      row.classList.toggle('msel-on');
      $('.msel-count', card).textContent = $$('.list-row.msel-on', card).length;
    }));
    $$('[data-dishmk]').forEach(b => b.onclick = () => {
      const card = b.closest('.meal-card');
      const ids = $$('.list-row.msel-on', card).map(r => r.dataset.mid);
      if (!ids.length) { Toast.show(t('minOneIng'), 'error'); return; }
      dishForm(mealItemsFromIds(ids));
    });
    $$('[data-addfood]').forEach(b => b.onclick = () => foodForm(null, b.dataset.addfood));
    $$('[data-editfood]').forEach(b => b.onclick = () => foodForm(Store.data.meals.find(m => m.id === b.dataset.editfood)));
    $$('[data-delfood]').forEach(b => b.onclick = () => confirmDialog(t('delFoodConfirm'), () => {
      Store.data.meals = Store.data.meals.filter(m => m.id !== b.dataset.delfood);
      Store.save(); Toast.show(t('foodDeleted')); Router.render();
    }));
    $$('[data-water]').forEach(b => b.onclick = () => {
      const n = Number(b.dataset.water);
      const cur = Store.data.water[State.foodDate] || 0;
      Store.data.water[State.foodDate] = (n === cur) ? n - 1 : n;
      Store.save(); Router.render();
    });

    const days = [...Array(7)].map((_, i) => daysAgo(6 - i));
    Charts.make('chWeekKcal', {
      type: 'bar',
      data: {
        labels: days.map(fmtDateShort),
        datasets: [
          { label: t('proteinS') + ' (g)', data: days.map(d => Math.round(Stats.dayMacros(d).protein)), backgroundColor: Charts.colors.emerald + 'cc', borderRadius: 3, maxBarThickness: 22 },
          { label: t('carbsS') + ' (g)', data: days.map(d => Math.round(Stats.dayMacros(d).carbs)), backgroundColor: Charts.colors.blue + 'cc', borderRadius: 3, maxBarThickness: 22 },
          { label: t('fatS') + ' (g)', data: days.map(d => Math.round(Stats.dayMacros(d).fat)), backgroundColor: Charts.colors.purple + 'cc', borderRadius: 3, maxBarThickness: 22 },
        ],
      },
      options: { ...Charts.baseOpts(), scales: { x: { ...Charts.baseOpts().scales.x, stacked: true }, y: { ...Charts.baseOpts().scales.y, stacked: true } } },
    });

    const split = Stats.mealProteinSplit();
    if (Object.values(split).some(v => v > 0)) {
      Charts.make('chProteinSplit', {
        type: 'bar',
        data: {
          labels: MEAL_KEYS.map(mealLabel),
          datasets: [{ label: t('proteinS') + ' (g)', data: MEAL_KEYS.map(mk => split[mk]), backgroundColor: Charts.colors.emerald + 'cc', borderRadius: 3, maxBarThickness: 40 }],
        },
        options: { ...Charts.baseOpts(), plugins: { ...Charts.baseOpts().plugins, legend: { display: false } } },
      });
    }
  },

  /* ------------------------------------------------ RIPOSO */
  riposo() {
    const days = Wellness.days();
    if (!days.length) {
      return `<div class="page">
        <div class="page-head">
          <div class="page-title"><h1>${t('navRest')}</h1><p>${t('restSub')}</p></div>
          <div class="actions">
            ${actBtn('btnImpWell', 'upload', t('impBtn'))}
            ${actBtn('btnAddWell', 'plus', t('addWellness'), true)}
          </div>
        </div>
        <div class="card">${emptyState('moon', t('noWellness'), t('noWellnessP'))}</div>
      </div>`;
    }

    const last = days[days.length - 1];
    const w = Wellness.get(last);
    const ready = Wellness.readiness(last);
    const q = Wellness.sleepQuality(w);
    const sleepStr = w.sleepMin != null ? `${Math.floor(w.sleepMin / 60)}h ${String(w.sleepMin % 60).padStart(2, '0')}` : '—';

    return `
    <div class="page">
      <div class="page-head">
        <div class="page-title"><h1>${t('navRest')}</h1><p>${t('restSub')} · ${fmtDate(last)}</p></div>
        <div class="actions">
          ${actBtn('btnImpWell', 'upload', t('impBtn'))}
          ${actBtn('btnAddWell', 'plus', t('addWellness'), true)}
        </div>
      </div>

      <div class="grid grid-stats">
        ${statCard(t('readiness'), ready != null ? `${ready}<small> / 100</small>` : '—', t('readinessSub'), ready == null ? 'delta-neutral' : ready >= 70 ? 'delta-good' : ready >= 50 ? 'delta-neutral' : 'delta-up')}
        ${statCard(t('sleepLast'), sleepStr, q != null ? `${Math.round(q)}% ${t('restorative')}` : '', q != null && q >= 45 ? 'delta-good' : 'delta-neutral')}
        ${statCard(t('rhrLbl'), w.rhr != null ? `${w.rhr}<small> ${t('bpm')}</small>` : '—', '', 'delta-neutral')}
        ${statCard(t('hrvLbl'), w.hrv != null ? `${w.hrv}<small> ${t('ms')}</small>` : '—', '', 'delta-neutral')}
      </div>

      ${(() => {
        const parts = Wellness.readinessParts(last);
        if (!parts) return '';
        const label = { rhr: t('rhrLbl'), hrv: t('hrvLbl'), sleep: t('compSleep'), quality: t('compQuality') };
        return `<div class="card mt"><div class="card-title">${t('readyBreak')}</div><div class="card-sub">${fmtDate(last)} · ${t('readinessSub')}</div>
          <div class="grid grid-parts">
            ${Object.entries(parts).map(([k, v]) => `<div>
              <div class="macro-head"><b>${label[k]}</b><span>${v}/100</span></div>
              <div class="progress"><div class="progress-fill ${v < 50 ? 'over' : ''}" style="width:${v}%"></div></div>
            </div>`).join('')}
          </div></div>`;
      })()}

      <div class="grid grid-2 mt">
        <div class="card"><div class="card-title">${t('sleep14')}</div><div class="card-sub">${t('sleepQualityRef')}</div>
          <div class="chart-wrap"><canvas id="chSleep"></canvas></div></div>
        <div class="card"><div class="card-title">${t('rhrHrv14')}</div><div class="card-sub">${t('last14')}</div>
          <div class="chart-wrap"><canvas id="chRhrHrv"></canvas></div></div>
      </div>

      <div class="card mt"><div class="card-title">${t('readinessTrend')}</div><div class="card-sub">${t('last30')}</div>
        <div class="chart-wrap short"><canvas id="chReady"></canvas></div>
        <p class="hint" style="margin-top:12px">${t('readinessNote')}</p></div>

      <div class="card mt"><div class="card-head-row"><div><div class="card-title">${t('corrTitle')}</div><div class="card-sub">${t('corrSub')}</div></div><span id="corrBadge"></span></div>
        <div class="chart-wrap short"><canvas id="chCorr"></canvas></div>
        <p id="corrNote" class="hint"></p></div>
    </div>`;
  },

  riposoMount() {
    $('#btnAddWell').onclick = () => wellnessForm();
    $('#btnImpWell').onclick = () => wellnessImportDialog();
    const days = Wellness.days();
    if (!days.length) return;

    const lastN = n => days.slice(-n);

    // Sonno: barre colorate per qualità
    const d14 = lastN(14);
    Charts.make('chSleep', {
      type: 'bar',
      data: {
        labels: d14.map(fmtDateShort),
        datasets: [{
          label: t('sleepH'),
          data: d14.map(d => { const s = Wellness.get(d)?.sleepMin; return s != null ? round1(s / 60) : null; }),
          backgroundColor: d14.map(d => {
            const q = Wellness.sleepQuality(Wellness.get(d));
            return q == null ? Charts.colors.blue + '88' : q >= 45 ? Charts.colors.emerald + 'cc' : Charts.colors.amber + 'cc';
          }),
          borderRadius: 3, maxBarThickness: 26,
        }],
      },
      options: Charts.baseOpts(),
    });

    // RHR + HRV doppio asse
    Charts.make('chRhrHrv', {
      type: 'line',
      data: {
        labels: d14.map(fmtDateShort),
        datasets: [
          { label: t('rhrLbl'), data: d14.map(d => Wellness.get(d)?.rhr ?? null), borderColor: Charts.colors.emerald, tension: .2, pointRadius: 3, borderWidth: 2, spanGaps: true, yAxisID: 'y' },
          { label: t('hrvLbl'), data: d14.map(d => Wellness.get(d)?.hrv ?? null), borderColor: Charts.colors.blue, tension: .2, pointRadius: 3, borderWidth: 2, spanGaps: true, yAxisID: 'y2' },
        ],
      },
      options: {
        ...Charts.baseOpts(),
        scales: {
          ...Charts.baseOpts().scales,
          y2: { position: 'right', grid: { drawOnChartArea: false }, ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--text-soft').trim(), font: { family: 'Archivo', size: 12 } }, border: { display: false } },
        },
      },
    });

    // Correlazione volume ↔ readiness
    {
      const { pts, r } = corrVolumeReadiness();
      if (pts.length >= 5) {
        $('#corrBadge').innerHTML = `<span class="badge ${r != null && r < -0.3 ? 'badge-amber' : 'badge-blue'}">${t('corrR', r ?? '—', pts.length)}</span>`;
        Charts.make('chCorr', {
          type: 'scatter',
          data: { datasets: [{ label: t('readiness'), data: pts, backgroundColor: Charts.colors.emerald + 'cc', pointRadius: 5 }] },
          options: { ...Charts.baseOpts(), plugins: { ...Charts.baseOpts().plugins, legend: { display: false } } },
        });
      } else {
        $('#corrNote').textContent = t('corrFew');
        $('#chCorr').parentElement.hidden = true;
      }
    }

    // Readiness 30gg
    const d30 = lastN(30);
    Charts.make('chReady', {
      type: 'line',
      data: {
        labels: d30.map(fmtDateShort),
        datasets: [{ label: t('readiness'), data: d30.map(d => Wellness.readiness(d)), borderColor: Charts.colors.emerald, backgroundColor: Charts.gradient('chReady', Charts.colors.emerald), fill: true, tension: .2, pointRadius: 2, borderWidth: 2, spanGaps: true }],
      },
      options: { ...Charts.baseOpts(), scales: { ...Charts.baseOpts().scales, y: { ...Charts.baseOpts().scales.y, min: 0, max: 100 } } },
    });
  },

  /* ------------------------------------------------ SALUTE */
  salute() {
    const fa = Wellness.fitnessAge();
    const zones = Wellness.zones();
    const rhr = Wellness.latest('rhr');
    const hrv = Wellness.latest('hrv');

    const faBlock = fa ? `
      <div class="card">
        <div class="card-title">${t('fitnessAge')}</div><div class="card-sub">${t('faNote')}</div>
        <div style="display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin-bottom:16px">
          <span style="font-size:32px;font-weight:600;line-height:1;color:${fa.delta <= 0 ? 'var(--emerald)' : 'var(--red)'}">${nf(fa.fitnessAge)}</span>
          <span class="hint">vs ${fa.age} ${t('chronoAge')}</span>
          <span class="badge ${fa.delta <= 0 ? 'badge-emerald' : 'badge-red'}">${nfs(fa.delta)} ${t('netDelta')}</span>
        </div>
        <div class="cmp-grid c3">
          ${fa.deltas.map(d => `<span class="cmp-label">${t(d.key)}</span><span>${d.detail}</span>
            <span class="cmp-delta" style="color:${d.value <= 0 ? 'var(--emerald)' : 'var(--red)'}">${nfs(d.value)}</span>`).join('')}
        </div>
        <p class="hint" style="margin-top:16px">${t('estVo2')}: <b>${nf(fa.vo2)} ml/kg/min</b>. ${t('vo2Note')}</p>
      </div>`
      : `<div class="card">${emptyState('gauge', t('fitnessAge'), t('needProfile'))}</div>`;

    const zoneBlock = zones ? `
      <div class="card">
        <div class="card-title">${t('hrZones')}</div><div class="card-sub">${t('hrZonesSub')} · HRmax ${zones.hrmax} · RHR ${zones.rhr}</div>
        ${zones.bands.map(z => {
          const w = (z.to - z.from) / (zones.hrmax - zones.bands[0].from) * 100;
          return `<div class="bar-row"><span>${t(z.key)}</span>
            <div class="progress"><div class="progress-fill" style="width:${Math.max(10, w)}%;background:${z.color}"></div></div>
            <span>${z.from}–${z.to}</span>
          </div>`;
        }).join('')}
      </div>`
      : `<div class="card">${emptyState('heart', t('hrZones'), t('needRhr'))}</div>`;

    return `
    <div class="page">
      <div class="page-head">
        <div class="page-title"><h1>${t('navHealth')}</h1><p>${t('healthSub')}</p></div>
        <div class="actions">
          ${actBtn('btnImpWell2', 'upload', t('impBtn'))}
          ${actBtn('btnAddWell2', 'plus', t('addWellness'), true)}
        </div>
      </div>

      <div class="grid grid-stats">
        ${statCard(t('rhrLbl'), rhr ? `${rhr.value}<small> ${t('bpm')}</small>` : '—', rhr ? fmtDateShort(rhr.date) : '', 'delta-neutral')}
        ${statCard(t('hrvLbl'), hrv ? `${hrv.value}<small> ${t('ms')}</small>` : '—', hrv ? fmtDateShort(hrv.date) : '', 'delta-neutral')}
        ${statCard(t('estVo2'), fa ? `${nf(fa.vo2)}<small> ml/kg</small>` : '—', 'Jackson 1990', 'delta-neutral')}
        ${statCard(t('fitnessAge'), fa ? nf(fa.fitnessAge) : '—', fa ? `${nfs(fa.delta)} vs ${fa.age}` : '', fa && fa.delta <= 0 ? 'delta-down' : 'delta-neutral')}
      </div>

      <div class="grid grid-2 mt">
        ${faBlock}
        ${zoneBlock}
        ${(() => {
          const tr = Wellness.trendScore('rhr', -1, 40);
          const th = Wellness.trendScore('hrv', 1, 10);
          const badge = v => v == null ? '' : `<span class="badge ${v >= 55 ? 'badge-emerald' : v >= 45 ? 'badge-blue' : 'badge-red'}">${t('trendLbl')} ${v}/100</span>`;
          return `<div class="card"><div class="card-head-row"><div class="card-title">${t('rhrHistory')}</div>${badge(tr)}</div>
            <div class="chart-wrap"><canvas id="chRhrHist"></canvas></div></div>
          <div class="card"><div class="card-head-row"><div class="card-title">${t('hrvHistory')}</div>${badge(th)}</div>
            <div class="chart-wrap"><canvas id="chHrvHist"></canvas></div></div>`;
        })()}
      </div>
    </div>`;
  },

  saluteMount() {
    $('#btnAddWell2').onclick = () => wellnessForm();
    $('#btnImpWell2').onclick = () => wellnessImportDialog();
    const days = Wellness.days();
    if (!days.length) return;

    const mk = (id, field, color, unit) => Charts.make(id, {
      type: 'line',
      data: {
        labels: days.map(fmtDateShort),
        datasets: [{ label: unit, data: days.map(d => Wellness.get(d)?.[field] ?? null), borderColor: color, backgroundColor: Charts.gradient(id, color), fill: true, tension: .2, pointRadius: 2, borderWidth: 2, spanGaps: true }],
      },
      options: Charts.baseOpts(),
    });
    mk('chRhrHist', 'rhr', Charts.colors.emerald, t('rhrLbl') + ' (' + t('bpm') + ')');
    mk('chHrvHist', 'hrv', Charts.colors.emerald, t('hrvLbl') + ' (' + t('ms') + ')');
  },

  /* ------------------------------------------------ CALENDARIO */
  calendario() {
    return `
    <div class="page">
      <div class="page-head">
        <div class="page-title"><h1>${t('navCal')}</h1><p>${t('calSub')}</p></div>
        <div class="page-filter cal-head">
          <button class="btn-icon" id="calPrev" aria-label="${t('prevPage')}">${ic('chevL')}</button>
          <span class="cal-title" id="calTitle"></span>
          <button class="btn-icon" id="calNext" aria-label="${t('nextPage')}">${ic('chevR')}</button>
          <div class="cal-ctrl">
            <button class="btn" id="calToday">${t('calToday')}</button>
            <div class="seg">
              <button type="button" class="${State.calView === 'month' ? 'active' : ''}" data-calview="month">${t('calMonthView')}</button>
              <button type="button" class="${State.calView === 'year' ? 'active' : ''}" data-calview="year">${t('calYearView')}</button>
            </div>
          </div>
        </div>
      </div>

      <div class="card" id="calMonthCard">
        <div class="cal-weekdays" id="calWeekdays"></div>
        <div class="cal-grid" id="calGrid"></div>
        <div class="cal-legend">
          <span><span class="cal-dot w"></span>${t('qWorkout')}</span>
          <span><span class="cal-dot m"></span>${t('qMeal')}</span>
        </div>
      </div>

      <div class="card" id="calYearCard" style="display:none">
        <div class="card-title">${t('calYearView')}</div><div class="card-sub">${t('calYearSub')}</div>
        <div class="cal-year-scroll"><div class="cal-year-grid" id="calYearGrid"></div></div>
      </div>
    </div>`;
  },

  calendarioMount() {
    const draw = () => {
      const [y, mo] = State.calMonth.split('-').map(Number);
      const monthStart = new Date(y, mo - 1, 1);

      // Titolo mese localizzato
      $('#calTitle').textContent = monthStart.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });

      // Intestazione giorni (settimana da lunedì)
      const wd = [...Array(7)].map((_, i) =>
        new Date(2026, 5, i + 1).toLocaleDateString(locale(), { weekday: 'short' })); // 1 giu 2026 = lunedì
      $('#calWeekdays').innerHTML = wd.map(d => `<span>${d}</span>`).join('');

      // Indici: allenamenti e kcal per data
      const wByDate = {};
      Store.data.workouts.forEach(w => (wByDate[w.date] = wByDate[w.date] || []).push(w));
      const kcalByDate = {};
      Store.data.meals.forEach(m => kcalByDate[m.date] = (kcalByDate[m.date] || 0) + m.kcal);

      // Griglia: da lunedì della settimana del 1° del mese, 6 settimane
      const firstDow = (monthStart.getDay() + 6) % 7; // 0 = lunedì
      const cells = [];
      for (let i = 0; i < 42; i++) {
        const d = new Date(y, mo - 1, 1 - firstDow + i);
        const iso = isoOf(d);
        const inMonth = d.getMonth() === mo - 1;
        const nW = (wByDate[iso] || []).length;
        const kcal = Math.round(kcalByDate[iso] || 0);
        cells.push(`<button type="button" class="cal-cell ${inMonth ? '' : 'out'} ${iso === todayISO() ? 'today' : ''}" data-day="${inMonth ? iso : ''}">
          <span class="cal-num">${d.getDate()}</span>
          <span class="cal-marks">
            ${'<span class="cal-dot w"></span>'.repeat(Math.min(nW, 3))}
            ${kcal ? '<span class="cal-dot m"></span>' : ''}
          </span>
          ${kcal ? `<span class="cal-kcal">${kcal} kcal</span>` : ''}
        </button>`);
      }
      $('#calGrid').innerHTML = cells.join('');

      $$('#calGrid [data-day]').forEach(c => c.onclick = () => { if (c.dataset.day) calendarDayDialog(c.dataset.day); });
    };

    /* Vista anno: heatmap stile GitHub, 371 giorni fino a oggi, colonne = settimane */
    const drawYear = () => {
      const today = new Date();
      const end = new Date(today); end.setDate(end.getDate() + ((7 - ((end.getDay() + 6) % 7) - 1))); // fine della settimana corrente
      const start = new Date(end); start.setDate(start.getDate() - 371); // 53 settimane
      const startMon = new Date(start); startMon.setDate(startMon.getDate() - ((startMon.getDay() + 6) % 7));

      const wByDate = {}, kcalByDate = {};
      Store.data.workouts.forEach(w => { wByDate[w.date] = (wByDate[w.date] || 0) + 1; });
      Store.data.meals.forEach(m => { kcalByDate[m.date] = (kcalByDate[m.date] || 0) + m.kcal; });

      const days = [];
      for (let d = new Date(startMon); d <= end; d.setDate(d.getDate() + 1)) days.push(new Date(d));

      const cellsHTML = days.map(d => {
        const iso = isoOf(d);
        const score = (wByDate[iso] ? 1 : 0) + (kcalByDate[iso] > 0 ? 1 : 0); // 0..2
        const future = d > today;
        return `<span class="cal-year-cell lvl${future ? '' : score}" title="${future ? '' : fmtDate(iso)}" data-day="${future ? '' : iso}"></span>`;
      }).join('');

      // etichette mese: una per ogni prima settimana che contiene il giorno 1
      const weeks = Math.ceil(days.length / 7);
      const monthLabels = [];
      for (let w = 0; w < weeks; w++) {
        const d = days[w * 7];
        if (d.getDate() <= 7) monthLabels.push({ w, label: d.toLocaleDateString(locale(), { month: 'short' }) });
      }
      const labelsHTML = monthLabels.map(m => `<span style="grid-column:${m.w + 1}">${m.label}</span>`).join('');

      $('#calYearGrid').innerHTML = `
        <div class="cal-year-months">${labelsHTML}</div>
        <div class="cal-year-cells" style="grid-template-columns:repeat(${weeks}, 1fr)">${cellsHTML}</div>`;

      $$('#calYearGrid [data-day]').forEach(c => c.onclick = () => { if (c.dataset.day) calendarDayDialog(c.dataset.day); });
    };

    const applyView = () => {
      $('#calMonthCard').style.display = State.calView === 'month' ? '' : 'none';
      $('#calYearCard').style.display = State.calView === 'year' ? '' : 'none';
      if (State.calView === 'year') drawYear(); else draw();
    };

    $$('[data-calview]').forEach(b => b.onclick = () => {
      State.calView = b.dataset.calview;
      $$('[data-calview]').forEach(x => x.classList.toggle('active', x === b));
      applyView();
    });

    $('#calPrev').onclick = () => { State.calMonth = shiftMonth(State.calMonth, -1); draw(); };
    $('#calNext').onclick = () => { State.calMonth = shiftMonth(State.calMonth, 1); draw(); };
    $('#calToday').onclick = () => { State.calMonth = todayISO().slice(0, 7); draw(); };
    applyView();
  },

  /* ------------------------------------------------ OBIETTIVI */
  obiettivi() {
    const g = Store.data.goals, mac = Stats.dayMacros(todayISO()), week = Stats.weekWorkouts().length;
    const water = Store.data.water[todayISO()] || 0;
    const row = (f, label, now, step, opt) => `<div class="ex-line"><span class="lbl">${label}<small>${now}</small></span>${stepperHTML(f, g[f], step, label, opt)}</div>`;
    const today = (v, unit = '') => t('todayVal', nf(Math.round(v)) + unit);
    return `
    <div class="page">
      <div class="page-head"><div class="page-title"><h1>${t('navGoals')}</h1><p>${t('goalsSub')}</p></div></div>
      <div class="grid grid-2">
        <div class="card" id="goalsFood"><div class="card-title">${t('goalsDaily')}</div>
          ${row('kcal', t('stKcal'), today(mac.kcal), 50, { min: 500 })}
          ${row('protein', t('protein'), today(mac.protein, ' g'), 5, { min: 5 })}
          ${row('carbs', t('carbs'), today(mac.carbs, ' g'), 5, { min: 5 })}
          ${row('fat', t('fat'), today(mac.fat, ' g'), 5, { min: 5 })}
          ${row('waterGlasses', t('goalsWater'), today(water), 1, { min: 1, max: 16 })}
          <p class="hint" id="goalsCheck"></p>
        </div>
        <div class="card" id="goalsWork"><div class="card-title">${t('goalsWeekly')}</div>
          ${row('weeklyWorkouts', t('stWeekly'), t('last7Val', week), 1, { min: 1, max: 14 })}
        </div>
      </div>
    </div>`;
  },

  obiettiviMount() {
    const g = Store.data.goals;
    let wait = null;
    const check = () => { // i macro e le calorie dicono la stessa cosa?
      const sum = Math.round(4 * g.protein + 4 * g.carbs + 9 * g.fat), diff = sum - g.kcal;
      $('#goalsCheck').textContent = Math.abs(diff) <= 50 ? t('goalsOk', nf(sum)) : t(diff > 0 ? 'goalsOver' : 'goalsUnder', nf(sum), nf(Math.abs(diff)));
    };
    bindSteppers($('#content'), (f, v) => {
      if (g[f] === v) return;
      g[f] = v;
      check();
      clearTimeout(wait); // salva da solo, a fine modifica
      wait = setTimeout(() => Store.save(), 400);
    });
    check();
  },

  /* ------------------------------------------------ PROGRESSI */
  progressi() {
    return `
    <div class="page">
      <div class="page-head">
        <div class="page-title"><h1>${t('navProg')}</h1><p>${t('progSub')}</p></div>
        <div class="page-filter seg" id="rangeChips">
          <button type="button" class="${State.range === 7 ? 'active' : ''}" data-range="7">${t('week')}</button>
          <button type="button" class="${State.range === 30 ? 'active' : ''}" data-range="30">${t('month')}</button>
          <button type="button" class="${State.range === 365 ? 'active' : ''}" data-range="365">${t('year')}</button>
          <button type="button" class="${State.range === 0 ? 'active' : ''}" data-range="0">${t('all')}</button>
        </div>
      </div>

      <div id="progStats" class="grid grid-stats"></div>

      <div class="grid grid-2 mt">
        <div class="card"><div class="card-title">${fl(M_FIELDS[0])}</div><div class="card-sub">${t('selPeriod')}</div>
          <div class="chart-wrap"><canvas id="pgWeight"></canvas></div></div>
        <div class="card"><div class="card-title">${t('keyGirths')}</div><div class="card-sub">${t('girthsSub')}</div>
          <div class="chart-wrap"><canvas id="pgCirc"></canvas></div></div>
        <div class="card"><div class="card-title">${t('kcalLbl2')}</div><div class="card-sub">${t('dailyIntake')}</div>
          <div class="chart-wrap"><canvas id="pgKcal"></canvas></div></div>
        <div class="card"><div class="card-title">${t('volTitle')}</div><div class="card-sub">${t('loadTrend')}</div>
          <div class="chart-wrap"><canvas id="pgVol"></canvas></div></div>
      </div>

      <div class="card mt"><div class="card-title">${t('pctImprove')}</div><div class="card-sub">${t('firstToLast')}</div>
        <div id="pgImprovements" class="cmp-grid c3"></div></div>
    </div>`;
  },

  progressiMount() {
    $$('#rangeChips button').forEach(c => c.onclick = () => { State.range = Number(c.dataset.range); Router.render(); });

    const cutoff = State.range === 0 ? '0000-00-00' : daysAgo(State.range);
    const ms = Stats.sortedMeasurements().filter(m => m.date >= cutoff);
    const ws = [...Store.data.workouts].sort((a, b) => a.date.localeCompare(b.date)).filter(w => w.date >= cutoff);
    const first = ms[0], last = ms[ms.length - 1];

    const dW = first && last ? round1(last.weight - first.weight) : 0;
    const vol = ws.reduce((tt, w) => tt + Stats.workoutVolume(w), 0);
    const F = k => M_FIELDS.find(f => f.key === k);
    $('#progStats').innerHTML =
      statCard('Δ ' + fl(F('weight')), `${nfs(dW)}<small> kg</small>`, t('inPeriod'), dW <= 0 ? 'delta-down' : 'delta-up') +
      statCard(t('sessions'), ws.length, `${Math.round(ws.reduce((tt, w) => tt + w.duration, 0) / 60)} ${t('hoursTotal')}`, 'delta-neutral') +
      statCard('Volume', `${Math.round(vol / 1000)}<small> t</small>`, t('lifted'), 'delta-neutral') +
      statCard('Δ ' + fl(F('waist')), first && last && first.waist != null && last.waist != null ? `${nfs(round1(last.waist - first.waist))}<small> cm</small>` : '—', t('girth'), 'delta-down');

    {
      const all = Stats.sortedMeasurements();
      const maAll = Stats.weightMA7();
      const maMap = new Map(all.map((m, i) => [m.date, maAll[i]]));
      Charts.make('pgWeight', {
        type: 'line',
        data: {
          labels: ms.map(m => fmtDateShort(m.date)),
          datasets: [
            { label: t('weightKg'), data: ms.map(m => m.weight), borderColor: Charts.colors.emerald, backgroundColor: Charts.gradient('pgWeight', Charts.colors.emerald), fill: true, tension: .2, pointRadius: 3, borderWidth: 2 },
            { label: t('ma7'), data: ms.map(m => maMap.get(m.date)), borderColor: Charts.colors.blue, borderDash: [6, 5], pointRadius: 0, borderWidth: 2, tension: .2, fill: false },
          ],
        },
        options: Charts.baseOpts(),
      });
    }

    Charts.make('pgCirc', {
      type: 'line',
      data: {
        labels: ms.map(m => fmtDateShort(m.date)),
        datasets: [
          { label: fl(F('waist')), data: ms.map(m => m.waist), borderColor: Charts.colors.emerald, tension: .2, pointRadius: 2, borderWidth: 2, spanGaps: true },
          { label: fl(F('chest')), data: ms.map(m => m.chest), borderColor: Charts.colors.blue, tension: .2, pointRadius: 2, borderWidth: 2, spanGaps: true },
          { label: fl(F('arm')), data: ms.map(m => m.arm), borderColor: Charts.colors.purple, tension: .2, pointRadius: 2, borderWidth: 2, spanGaps: true },
        ],
      },
      options: Charts.baseOpts(),
    });

    // Giorni coperti dal range; con "Tutto" si parte dal primo pasto registrato
    let span;
    if (State.range === 0) {
      const dates = Store.data.meals.map(m => m.date);
      const first = dates.length ? dates.reduce((a, b) => (a < b ? a : b)) : daysAgo(29);
      span = Math.min(365, Math.max(7, Math.round((new Date(todayISO() + 'T00:00') - new Date(first + 'T00:00')) / 86400000) + 1));
    } else span = State.range;
    const days = [...Array(span)].map((_, i) => daysAgo(span - 1 - i));

    // Oltre 60 giorni i punti giornalieri sono illeggibili → media per settimana
    let kLabels, kData;
    if (days.length > 60) {
      const weeks = {};
      days.forEach(d => { const wk = weekDays(d)[0]; (weeks[wk] = weeks[wk] || []).push(Stats.dayMacros(d).kcal); });
      const wkeys = Object.keys(weeks).sort();
      kLabels = wkeys.map(fmtDateShort);
      kData = wkeys.map(k => { const v = weeks[k].filter(x => x > 0); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; });
    } else {
      kLabels = days.map(fmtDateShort);
      kData = days.map(d => Math.round(Stats.dayMacros(d).kcal) || null);
    }
    Charts.make('pgKcal', {
      type: 'line',
      data: { labels: kLabels, datasets: [{ label: 'kcal', data: kData, borderColor: Charts.colors.emerald, backgroundColor: Charts.gradient('pgKcal', Charts.colors.emerald), fill: true, tension: .2, pointRadius: 2, borderWidth: 2, spanGaps: true }] },
      options: Charts.baseOpts(),
    });

    Charts.make('pgVol', {
      type: 'bar',
      data: { labels: ws.map(w => fmtDateShort(w.date)), datasets: [{ label: t('volumeKg'), data: ws.map(w => Math.round(Stats.workoutVolume(w))), backgroundColor: Charts.lastAccent(ws.length), borderRadius: 3, maxBarThickness: 26 }] },
      options: Charts.baseOpts(),
    });

    if (first && last && first !== last) {
      const rows = M_FIELDS.filter(f => f.key !== 'height' && first[f.key] != null && last[f.key] != null).map(f => {
        const d = round1(last[f.key] - first[f.key]);
        const pct = first[f.key] ? round1(d / first[f.key] * 100) : 0;
        const good = ['waist', 'abdomen', 'hips', 'weight', 'bodyFat', 'neck'].includes(f.key) ? d <= 0 : d >= 0;
        return `<span class="cmp-label">${fl(f)}</span>
          <span>${nf(first[f.key])} → ${nf(last[f.key])} ${f.unit}</span>
          <span class="cmp-delta" style="color:${good ? 'var(--emerald)' : 'var(--red)'}">${nfs(d)} (${nfs(pct)}%)</span>`;
      }).join('');
      $('#pgImprovements').innerHTML = `<span class="cmp-h">${t('measureCol')}</span><span class="cmp-h">${t('valuesCol')}</span><span class="cmp-h" style="text-align:right">Δ</span>` + rows;
    } else {
      $('#pgImprovements').innerHTML = `<span class="hint">${t('insufficient')}</span>`;
    }
  },
};
