/* Fit with Science — 06b-food.js
   archivio alimenti, ricerca istantanea, inserimento nel diario
   Script classici in ordine: condividono lo scope lessicale globale. */
'use strict';

/* =====================================================================
   ARCHIVIO — statico (foods-db.js) + personalizzati dell'utente
   ===================================================================== */
const MACROS = ['kcal', 'protein', 'carbs', 'fat'];

const FoodSearch = {
  _base: null, _names: null,

  entry(fd) {
    const name = normText(fd.name);
    return { fd, name, hay: normText(`${fd.name} ${fd.cat || ''} ${fd.words || ''} ${fd.raw ? 'crudo secco' : ''}`) };
  },
  /* L'archivio statico si indicizza una volta sola; i personalizzati sono pochi */
  base() { return this._base ||= (window.FWS_FOODS || []).map(this.entry); },
  names() { return this._names ||= new Map(this.base().map(e => [e.fd.name.toLowerCase(), e.fd])); },

  /* Ogni parola deve comparire (accenti e apostrofi ignorati). Ordine: nome che
     inizia così, parola che inizia così, altrove; in fondo chi corrisponde solo
     a meno di singolare/plurale. A parità, prima ciò che si mangia di solito. */
  find(query, limit = 40, usual = null) {
    const q = normText(query);
    if (q.length < 2) return [];
    const words = q.split(' ');
    const stems = words.map(w => w.length > 4 ? w.replace(/[aeio]$/, '') : w);
    const out = [];
    for (const e of [...(Store.data.customFoods || []).map(this.entry), ...this.base()]) {
      let score;
      if (words.every(w => e.hay.includes(w))) {
        score = e.name.startsWith(q) ? 0 : ` ${e.name}`.includes(` ${q}`) ? 1 : e.name.includes(q) ? 2 : 3;
      } else if (stems.every(w => e.hay.includes(w))) score = 4;
      else continue;
      if (usual?.has(e.fd.name.toLowerCase())) score -= 2;
      out.push({ fd: e.fd, score, len: e.name.length });
    }
    return out.sort((a, b) => a.score - b.score || a.len - b.len).slice(0, limit).map(x => x.fd);
  },
};

function allFoods() { return [...(window.FWS_FOODS || []), ...(Store.data.customFoods || [])]; }

function findFood(name) {
  const q = name.trim().toLowerCase();
  return FoodSearch.names().get(q) || (Store.data.customFoods || []).find(fd => fd.name.toLowerCase() === q) || null;
}

/* "80 g", "250 ml", "2 pz (120 g)" o "1 tazza (250 ml)" → grammi o ml (0 se assenti) */
function parseGrams(qty) {
  const m = /\((\d+(?:[.,]\d+)?)\s*(?:g|ml)\)/.exec(qty || '') || /^(\d+(?:[.,]\d+)?)/.exec(qty || '');
  return m ? parseFloat(m[1].replace(',', '.')) : 0;
}

/* =====================================================================
   MISURE — come si conta un alimento oltre ai grammi: pezzi, tazze, bicchieri.
   I liquidi si leggono in ml (1 ml = 1 g: i valori sono per 100).
   ===================================================================== */
const MUG = 250, GLASS = 200;
const baseUnit = fd => fd.liquid ? 'ml' : 'g';

/* La prima misura e' quella proposta: a colazione la tazza, poi il bicchiere */
function measuresOf(fd, meal) {
  if (fd.unitG) return [{ k: 'pz', g: fd.unitG }];
  if (!fd.liquid) return [];
  if (fd.liquid !== 1) return [{ k: fd.liquid, g: fd.portion }];
  const mug = { k: 'mug', g: MUG }, glass = { k: 'glass', g: GLASS };
  return meal === 'Colazione' ? [mug, glass] : [glass, mug];
}
const decimal = n => { const v = String(Math.round(n * 100) / 100); return Lang.lang === 'it' ? v.replace('.', ',') : v; };
const measureName = (k, n = 1) => t(`ms_${k}${n > 1 ? 's' : ''}`);
const countLabel = n => n % 1 === .5 ? `${Math.floor(n) || ''}½` : decimal(n);
const measureLabel = (n, m, unit) => `${countLabel(n)} ${measureName(m.k, n)} (${decimal(n * m.g)} ${unit})`;

/* La misura che descrive g con un numero intero o mezzo, se c'e' */
const matchMeasure = (g, ms) => ms.find(m => g > 0 && Math.round(g / m.g * 2) >= 1 && Math.abs(g / m.g * 2 - Math.round(g / m.g * 2)) < .001) || null;

/* "2 pz (120 g)", "1 tazza (250 ml)", altrimenti "130 g" */
function qtyLabel(g, fd = {}, meal = null) {
  const m = matchMeasure(g, measuresOf(fd, meal));
  return m ? measureLabel(Math.round(g / m.g * 2) / 2, m, baseUnit(fd)) : `${decimal(g)} ${baseUnit(fd)}`;
}

/* Un liquido ha due abitudini distinte: a colazione e nel resto della giornata */
const prefKey = (name, fd, meal) => name.toLowerCase() + (fd?.liquid === 1 && meal !== 'Colazione' ? '|b' : '');

/* La quantita' da proporre: l'ultima volta, una misura (o i pezzi di una porzione), la porzione */
function defaultGrams(fd, meal = null) {
  const last = Number(Store.data.foodPrefs[prefKey(fd.name, fd, meal)]);
  if (last) return last;
  const m = measuresOf(fd, meal)[0];
  if (!m) return fd.portion || 100;
  return round1(m.g * (m.k === 'pz' ? Math.max(1, Math.round((fd.portion || 0) / m.g)) : 1));
}

/* Valori di `base` (riferiti a base.g grammi) riportati a g grammi */
function scaleFood(base, g) {
  const k = base.g > 0 ? g / base.g : 0;
  return { kcal: Math.round(base.kcal * k), protein: round1(base.protein * k), carbs: round1(base.carbs * k), fat: round1(base.fat * k) };
}

/* Cosa si mangia di solito: conta la frequenza recente, di più nello stesso pasto */
function usualFoods(mealKey, limit = 25) {
  const now = new Date(todayISO() + 'T00:00').getTime(), map = new Map();
  Store.data.meals.forEach(m => {
    const days = Math.max(0, (now - new Date(m.date + 'T00:00').getTime()) / 86400000);
    if (days > 90) return;
    const k = m.name.toLowerCase(), cur = map.get(k) || { score: 0, last: null };
    cur.score += (m.meal === mealKey ? 3 : 1) / (1 + days / 7);
    if (!cur.last || m.date >= cur.last.date) cur.last = m;
    map.set(k, cur);
  });
  return [...map.values()].sort((a, b) => b.score - a.score).slice(0, limit).map(({ last }) => {
    const fd = findFood(last.name);
    if (fd) return fd;
    const g = parseGrams(last.qty); // voce non piu' in archivio: valori ricavati dal diario
    if (!g) return null;
    const k = 100 / g;
    return { name: last.name, kcal: Math.round(last.kcal * k), protein: round1(last.protein * k), carbs: round1(last.carbs * k), fat: round1(last.fat * k), portion: g };
  }).filter(Boolean);
}

/* Il pasto proposto quando si apre senza sceglierlo */
function mealByTime(h = new Date().getHours()) {
  return h < 11 ? 'Colazione' : h < 15 ? 'Pranzo' : h < 19 ? 'Spuntino' : 'Cena';
}

/* =====================================================================
   PRODOTTI CONFEZIONATI — ricerca di Open Food Facts
   (il vecchio /cgi/search.pl risponde 503 a chi non ha un account)
   ===================================================================== */
const OFF = {
  cache: new Map(),

  /* Scarta le schede compilate male: energia assurda rispetto ai macro */
  plausible(fd) {
    const est = 4 * fd.protein + 4 * fd.carbs + 9 * fd.fat;
    return !!fd.name && fd.kcal > 0 && fd.kcal <= 900 && fd.protein + fd.carbs + fd.fat <= 105
      && Math.abs(est - fd.kcal) <= Math.max(40, fd.kcal * 0.3);
  },
  toFood(p) {
    const n = p.nutriments || {}, num = k => round1(Number(n[k]) || 0);
    const brand = String([].concat(p.brands || [])[0] || '').split(',')[0].replace(/^[a-z]{2}:/, '').replace(/-/g, ' ').trim();
    const name = String(p.product_name || '').trim();
    const nice = brand.charAt(0).toUpperCase() + brand.slice(1);
    const serving = Math.round(Number(p.serving_quantity) || 0);
    const fd = {
      name: brand && !normText(name).includes(normText(brand)) ? `${name} (${nice})` : name,
      kcal: Math.round(Number(n['energy-kcal_100g']) || 0), protein: num('proteins_100g'), carbs: num('carbohydrates_100g'), fat: num('fat_100g'),
    };
    if (serving > 0 && serving <= 1000) fd.portion = serving;
    // venduto a ml: si beve (tranne olii e panne)
    if ([p.product_quantity_unit, p.serving_quantity_unit].includes('ml') && fd.fat < 12) fd.liquid = 1;
    return fd;
  },
  async search(query, signal) {
    const key = Lang.lang + '|' + normText(query);
    if (this.cache.has(key)) return this.cache.get(key);
    const url = 'https://search.openfoodfacts.org/search?' + new URLSearchParams({
      q: query.replace(/[^\p{L}\p{N}%\s]/gu, ' ').trim(), langs: Lang.lang, page_size: 30, // niente operatori di ricerca
      fields: 'product_name,brands,nutriments,serving_quantity,serving_quantity_unit,product_quantity_unit',
    });
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error('off ' + res.status);
    const seen = new Set();
    const list = ((await res.json()).hits || []).map(this.toFood).filter(fd => {
      const k = normText(fd.name);
      return this.plausible(fd) && !seen.has(k) && seen.add(k);
    }).slice(0, 15);
    this.cache.set(key, list);
    return list;
  },
};

/* =====================================================================
   QUANTITÀ — un numero grande nella misura scelta (pezzi, tazze, bicchieri,
   grammi), scorciatoie e valori calcolati al volo.
   base = valori riferiti a base.g grammi; correggerli a mano li sostituisce.
   ===================================================================== */
function foodAmount(host, { fd, base, g, meal, manual = false }) {
  const unit = baseUnit(fd), modes = [...measuresOf(fd, meal), { k: 'base', g: 1 }];
  const plain = modes[modes.length - 1];
  let mode = matchMeasure(g, modes.slice(0, -1)) || plain, n = mode === plain ? g : Math.round(g / mode.g * 2) / 2;
  const start = mode;
  const LBL = { kcal: 'kcal', protein: t('proteinS'), carbs: t('carbsS'), fat: t('fatS') };
  const modeName = m => m.k === 'base' ? (fd.liquid ? 'ml' : t('grams')) : t(`msOf_${m.k}`);

  host.innerHTML = `
    ${modes.length > 1 ? `<div class="seg fa-modes">${modes.map((m, i) => `<button type="button" data-mode="${i}">${modeName(m)}</button>`).join('')}</div>` : ''}
    <div class="live-nums"></div>
    <p class="fa-eq"></p>
    <div class="fa-chips"></div>
    ${fd.raw ? `<p class="hint">${t('rawNote')}</p>` : ''}
    <dl class="fa-vals">${MACROS.map(k => `<div><dt>${LBL[k]}</dt><dd data-v="${k}"></dd></div>`).join('')}</dl>
    <details class="fa-manual" ${manual ? 'open' : ''}><summary></summary>
      <div class="field"><label for="faName">${t('name')}</label><input id="faName" value="${esc(fd.name)}" autocomplete="off"></div>
      <div class="form-grid">${MACROS.map(k => `<div class="field"><label for="fa_${k}">${k === 'kcal' ? t('kcalUnit') : LBL[k] + ' (g)'}</label><input type="number" inputmode="decimal" min="0" step="any" id="fa_${k}" data-k="${k}"></div>`).join('')}</div>
    </details>`;

  /* Scorciatoie: [etichetta, numero] nella misura corrente */
  const shortcuts = () => {
    if (mode.k === 'pz') return [1, 2, 3, 4].map(v => [`${v} ${measureName('pz', v)}`, v]);
    if (mode !== plain) return [.5, 1, 2, 3].map(v => [`${countLabel(v)} ${measureName(mode.k, v)}`, v]);
    if (fd.liquid) return [100, 200, 330, 500].map(v => [`${v} ml`, v]);
    const p = fd.unitG ? 0 : fd.portion || 0, seen = new Set();
    return [[t('halfPortion'), Math.round(p / 2)], [t('onePortion'), p], [t('twoPortions'), p * 2], ['100 g', 100]]
      .filter(([, v]) => v > 0 && !seen.has(v) && seen.add(v));
  };

  const draw = (skip = null) => {
    const v = scaleFood(base, g);
    MACROS.forEach(k => {
      $(`[data-v=${k}]`, host).textContent = nf(v[k]) + (k === 'kcal' ? '' : ' g');
      const inp = $(`[data-k=${k}]`, host);
      if (inp !== skip) inp.value = v[k] || '';
    });
    $('.big-step label span', host).textContent = mode === plain ? unit : measureName(mode.k, n);
    $('.fa-eq', host).textContent = mode === plain ? '' : `${decimal(g)} ${unit}`;
    $('.fa-manual summary', host).textContent = t('editValues', `${decimal(g)} ${unit}`);
    $$('.fa-chips .chip', host).forEach(c => c.classList.toggle('active', Number(c.dataset.n) === n));
  };
  const setN = v => { n = v; g = round1(n * mode.g); draw(); };

  const drawMode = () => {
    $$('[data-mode]', host).forEach((b, i) => { const on = modes[i] === mode; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
    const step = mode === plain ? 10 : mode.k === 'pz' ? 1 : .5;
    $('.live-nums', host).innerHTML = stepperHTML('n', Math.round(n * 100) / 100, step, modeName(mode), { min: 0, big: true, unit: ' ' });
    bindSteppers($('.live-nums', host), (_, v) => { if (v !== Math.round(n * 100) / 100) setN(v); });
    $('.fa-chips', host).innerHTML = shortcuts().map(([label, v]) => `<button type="button" class="chip" data-n="${v}">${label}</button>`).join('');
    $$('.fa-chips .chip', host).forEach(c => c.onclick = () => { $('[data-f=n]', host).value = c.dataset.n; setN(Number(c.dataset.n)); });
    draw();
  };
  $$('[data-mode]', host).forEach(b => b.onclick = () => {
    const next = modes[b.dataset.mode];
    if (next === mode) return;
    if (next === plain) n = g; // stessi grammi, scritti per esteso
    else if (mode === plain) n = next.k === 'pz' ? Math.max(1, Math.round(g / next.g)) : Math.max(.5, Math.round(g / next.g * 2) / 2);
    mode = next; // da tazza a bicchiere resta il numero
    g = round1(n * mode.g);
    drawMode();
  });
  $$('[data-k]', host).forEach(inp => inp.oninput = () => {
    base = { g, ...Object.fromEntries(MACROS.map(k => [k, Number($(`[data-k=${k}]`, host).value) || 0])) };
    draw(inp);
  });
  drawMode();

  return { get: () => ({
    name: $('#faName', host).value.trim(), g, moved: mode !== start,
    qty: mode === plain ? `${decimal(g)} ${unit}` : measureLabel(n, mode, unit), ...scaleFood(base, g),
  }) };
}

/* Salva una voce del diario (senza ridisegnare). Un alimento sconosciuto entra in archivio */
function saveMeal(rec, g, per100 = null) {
  let fd = findFood(rec.name);
  if (!fd && g > 0) {
    const src = per100 || scaleFood({ ...rec, g }, 100);
    fd = { name: rec.name };
    [...MACROS, 'portion', 'unitG', 'liquid'].forEach(k => { if (src[k] != null) fd[k] = src[k]; });
    Store.data.customFoods.push(fd);
  }
  if (g > 0) Store.data.foodPrefs[prefKey(rec.name, fd, rec.meal)] = g; // la prossima volta si parte da qui
  const i = Store.data.meals.findIndex(x => x.id === rec.id);
  if (i >= 0) Store.data.meals[i] = rec; else Store.data.meals.push(rec);
  Store.save();
}

const amountError = v => !v.name ? t('reqFields') : !(v.g > 0) ? t('needGrams') : null;

/* =====================================================================
   AGGIUNTA E MODIFICA
   ===================================================================== */
function foodForm(existing = null, mealKey = null, forceDate = null) {
  if (existing) { foodEdit(existing); return; }
  const date = forceDate || State.foodDate;
  let meal = mealKey || mealByTime();
  let timer = null, ctrl = null; // ricerca online in corso
  const stop = () => { clearTimeout(timer); ctrl?.abort(); ctrl = null; };
  const added = []; // id inseriti in questa apertura: "annulla" toglie l'ultimo

  Modal.open({
    title: t('addFoodTitle'), full: true,
    body: `
      <div class="seg" id="fdMeal">${MEAL_KEYS.map(m => `<button type="button" data-meal="${m}">${mealLabel(m)}</button>`).join('')}</div>
      <input type="search" class="fd-search" id="fdQ" enterkeyhint="search" placeholder="${t('searchFoodPh')}" aria-label="${t('searchFoodPh')}" autocomplete="off" autocorrect="off" spellcheck="false">
      <div id="fdList"></div><div id="fdOnline"></div>`,
    footer: `<div class="fd-foot"><span id="fdSum" aria-live="polite"></span>
      <button type="button" class="btn-icon" id="fdUndo" title="${t('undoLast')}" aria-label="${t('undoLast')}" hidden>${ic('undo')}</button>
      <button type="button" class="btn btn-primary" id="fdDone">${t('done')}</button></div>`,
    onClose() { stop(); if (added.length) { if (State.page === 'alimentazione') State.foodDate = date; Router.render(); } },
    onMount(root) {
      const inp = $('#fdQ', root), list = $('#fdList', root), online = $('#fdOnline', root);
      let shown = [], found = [], usual = [], usualNames = new Set();

      const recent = () => { usual = usualFoods(meal); usualNames = new Set(usual.map(f => f.name.toLowerCase())); };
      const row = (fd, i, src) => {
        const g = defaultGrams(fd, meal);
        return `<div class="food-row"><button type="button" class="food-main" data-open="${i}" data-src="${src}"><b>${esc(fd.name)}</b><small>${qtyLabel(g, fd, meal)}, ${Math.round(fd.kcal * g / 100)} kcal${fd.raw ? ', ' + t('rawShort') : ''}</small></button>
          <button type="button" class="btn-round" data-quick="${i}" data-src="${src}" aria-label="${esc(t('quickAdd', fd.name))}">${ic('plus')}</button></div>`;
      };
      const from = b => (b.dataset.src === 'off' ? found : shown)[Number(b.dataset.quick ?? b.dataset.open)];

      const drawFoot = () => {
        const recs = Store.data.meals.filter(m => added.includes(m.id));
        $('#fdSum', root).textContent = recs.length ? t('addedSum', recs.length, nf(Math.round(recs.reduce((a, m) => a + m.kcal, 0)))) : '';
        $('#fdUndo', root).hidden = !recs.length;
      };
      const add = (v, fd = null) => {
        const id = uid();
        saveMeal({ id, date, meal, name: v.name, qty: v.qty, kcal: v.kcal, protein: v.protein, carbs: v.carbs, fat: v.fat }, v.g, fd);
        added.push(id);
        if (navigator.vibrate) navigator.vibrate(15);
        drawFoot();
      };

      /* Lo stesso pasto di ieri, in un tocco */
      const yesterday = () => {
        const d = new Date(date + 'T00:00'); d.setDate(d.getDate() - 1);
        return Store.data.meals.filter(m => m.date === isoOf(d) && m.meal === meal);
      };

      const draw = () => {
        stop();
        const q = inp.value.trim();
        online.innerHTML = '';
        if (normText(q).length < 2) {
          shown = usual;
          const y = Store.data.meals.some(m => m.date === date && m.meal === meal) ? [] : yesterday();
          list.innerHTML = (y.length ? `<div class="food-row"><button type="button" class="food-main" data-yest><b>${t('sameAsYesterday')}</b><small>${esc(y.map(m => m.name).join(', '))}</small></button>
              <button type="button" class="btn-round" data-yest aria-label="${t('sameAsYesterday')}">${ic('plus')}</button></div>` : '')
            + (usual.length ? `<h4 class="sec-title">${t('usualFoods')}</h4>${usual.map((f, i) => row(f, i, 'db')).join('')}` : `<p class="empty-line">${t('searchFoodHint')}</p>`);
        } else {
          shown = FoodSearch.find(q, 40, usualNames);
          list.innerHTML = shown.map((f, i) => row(f, i, 'db')).join('')
            + `<button type="button" class="act-row fd-new" data-new><span><b>${esc(t('createFood', q))}</b><small>${t('createFoodSub')}</small></span></button>`;
          // i prodotti di marca si cercano da soli solo se l'archivio ha poco da offrire
          if (q.length >= 3) {
            if (shown.length < 6) goOnline(q, 350);
            else online.innerHTML = `<button type="button" class="btn btn-block" data-off>${t('searchPackaged')}</button>`;
          }
        }
      };

      const goOnline = (q, wait = 0) => {
        stop();
        online.innerHTML = `<h4 class="sec-title">${t('packaged')}</h4><p class="empty-line">${t('searching')}</p>`;
        timer = setTimeout(async () => {
          const ctl = ctrl = new AbortController();
          const limit = setTimeout(() => ctl.abort(), 7000);
          let html;
          try {
            const res = await OFF.search(q, ctl.signal);
            found = res;
            html = res.length ? res.map((f, i) => row(f, i, 'off')).join('') : `<p class="empty-line">${t('noOnlineRes')}</p>`;
          } catch { html = `<p class="empty-line">${t('onlineErr')}</p><button type="button" class="btn btn-block" data-off>${t('retry')}</button>`; }
          clearTimeout(limit);
          if (ctrl === ctl && online.isConnected) online.innerHTML = `<h4 class="sec-title">${t('packaged')}</h4>${html}`;
        }, wait);
      };

      /* Pannello quantità, sopra l'elenco: Indietro torna alla ricerca */
      const openAmount = (fd, isNew = false) => {
        inp.blur();
        const el = document.createElement('div');
        el.className = 'picker';
        el.innerHTML = `<div class="picker-head"><button type="button" class="icon-btn" data-back aria-label="${t('goBack')}">${ic('chevL')}</button><h3>${esc(isNew ? t('newFood') : fd.name)}</h3></div>
          <div class="picker-list fa-body"></div>
          <div class="modal-foot"><button type="button" class="btn btn-primary btn-block" data-add>${t('addToMeal', mealLabel(meal))}</button></div>`;
        $('.modal', root).appendChild(el);
        const close = () => { el.remove(); Modal.layer = null; };
        const amount = foodAmount($('.fa-body', el), { fd, base: { g: 100, ...fd }, g: isNew ? 100 : defaultGrams(fd, meal), meal, manual: isNew });
        $('[data-back]', el).onclick = close;
        Modal.layer = close;
        $('[data-add]', el).onclick = () => {
          document.activeElement?.blur?.();
          const v = amount.get(), err = amountError(v) || (isNew && !v.kcal ? t('needKcal') : null);
          if (err) { Toast.show(err, 'error'); return; }
          const same = !isNew && v.name === fd.name && v.kcal === scaleFood({ g: 100, ...fd }, v.g).kcal;
          add(v, same ? fd : { ...scaleFood(v, 100), portion: fd.portion, unitG: fd.unitG, liquid: fd.liquid });
          close();
          inp.value = '';
          draw();
          $('.modal-body', root).scrollTop = 0;
        };
      };

      root.onclick = e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.meal) { meal = b.dataset.meal; syncMeal(); recent(); draw(); }
        else if (b.dataset.quick != null) {
          const fd = from(b), g = defaultGrams(fd, meal);
          add({ name: fd.name, g, qty: qtyLabel(g, fd, meal), ...scaleFood({ g: 100, ...fd }, g) }, fd);
          b.classList.add('ok'); b.innerHTML = ic('check');
          setTimeout(() => { b.classList.remove('ok'); b.innerHTML = ic('plus'); }, 1200);
        }
        else if (b.dataset.open != null) openAmount(from(b));
        else if (b.dataset.yest != null) {
          yesterday().forEach(m => { const id = uid(); Store.data.meals.push({ ...m, id, date }); added.push(id); });
          Store.save(); drawFoot(); draw();
        }
        else if (b.dataset.new != null) openAmount({ name: inp.value.trim(), kcal: 0, protein: 0, carbs: 0, fat: 0 }, true);
        else if (b.dataset.off != null) goOnline(inp.value.trim());
      };
      const syncMeal = () => $$('[data-meal]', root).forEach(b => { const on = b.dataset.meal === meal; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
      $('#fdUndo', root).onclick = () => { const id = added.pop(); Store.data.meals = Store.data.meals.filter(m => m.id !== id); Store.save(); drawFoot(); };
      $('#fdDone', root).onclick = () => Modal.close();
      inp.oninput = draw;
      inp.onkeydown = e => { if (e.key === 'Enter') { inp.blur(); if (shown.length < 6 && inp.value.trim().length >= 3) goOnline(inp.value.trim()); } };

      syncMeal(); recent(); draw();
      if (!usual.length || matchMedia('(hover: hover)').matches) setTimeout(() => inp.focus(), 60);
    },
  });
}

/* Modifica di una voce già nel diario */
function foodEdit(m) {
  const g0 = parseGrams(m.qty);
  const fd = { ...(findFood(m.name) || { liquid: /\bml\b/.test(m.qty || '') ? 1 : undefined }), name: m.name };
  let meal = m.meal, amount = null;
  Modal.open({
    title: m.name,
    body: `<div class="seg" id="fdMeal" style="margin-bottom:16px">${MEAL_KEYS.map(k => `<button type="button" data-meal="${k}" class="${k === meal ? 'active' : ''}">${mealLabel(k)}</button>`).join('')}</div><div id="faHost"></div>`,
    footer: `<button type="button" class="btn-icon danger" id="feDel" title="${t('del')}" aria-label="${t('del')}">${ic('trash')}</button><button type="button" class="btn btn-primary" id="feSave">${t('save')}</button>`,
    onMount(root) {
      // si parte dai valori della voce, non dall'archivio: potrebbero essere stati corretti
      const g = g0 || 100;
      amount = foodAmount($('#faHost', root), { fd, base: { g, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat }, g, meal });
      $$('[data-meal]', root).forEach(b => b.onclick = () => { meal = b.dataset.meal; $$('[data-meal]', root).forEach(x => x.classList.toggle('active', x === b)); });
      $('#feSave', root).onclick = () => {
        document.activeElement?.blur?.();
        const v = amount.get(), err = amountError(v);
        if (err) { Toast.show(err, 'error'); return; }
        const same = v.g === g && !v.moved; // quantita' non toccata: resta scritta com'era ("250 ml", "una fetta")
        saveMeal({ ...m, meal, name: v.name, qty: same ? m.qty : v.qty, kcal: v.kcal, protein: v.protein, carbs: v.carbs, fat: v.fat }, same && !g0 ? 0 : v.g);
        Modal.close(); Toast.show(t('foodUpdated')); Router.render();
      };
      $('#feDel', root).onclick = () => Modal.ask(t('delFoodConfirm'), t('del'), () => {
        Store.data.meals = Store.data.meals.filter(x => x.id !== m.id);
        Store.save(); Modal.close(); Toast.show(t('foodDeleted')); Router.render();
      });
    },
  });
}
