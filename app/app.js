(function () {
'use strict';
const F = window.Felines;
const $ = id => document.getElementById(id);
const root = document.documentElement;
const store = {
  get(k, d) { try { const v = localStorage.getItem('fl.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('fl.' + k, JSON.stringify(v)); } catch (e) { /* depolama kapalı olabilir */ } }
};
const S = { lite: !!store.get('lite', false), theme: store.get('theme', 'auto'), lang: store.get('lang', 'tr'),
  ocr: store.get('ocr', 'tur+eng'), cipher: store.get('cipher', 'caesar'), mode: 'dec' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cur = () => F.CIPHERS.find(c => c.id === S.cipher) || F.CIPHERS[0];

/* ---------- tema / düşük çözünürlük ---------- */
function applyTheme() {
  const d = S.theme === 'dark' || (S.theme === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches);
  root.dataset.t = d ? 'dark' : 'light';
  paint();
}
function applyLite() {
  if (S.lite) root.dataset.lite = '1'; else delete root.dataset.lite;
  if (S.lite) { cancelAnimationFrame(raf); raf = 0; } else { size(); }
  moveInd();
}

/* ---------- gezinme ---------- */
const pages = ['solve', 'tools', 'settings'];
const tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
let curP = 'solve';
function moveInd() {
  const a = document.querySelector('.tab.on'), i = $('ind');
  if (a && a.offsetWidth) { i.style.width = a.offsetWidth + 'px'; i.style.transform = 'translateX(' + a.offsetLeft + 'px)'; }
}
function go(p) {
  if (p === curP) return;
  const old = $(curP); curP = p;
  tabs.forEach(t => t.classList.toggle('on', t.dataset.p === p));
  moveInd();
  const sw = () => { pages.forEach(x => $(x).classList.remove('on', 'out')); $(p).classList.add('on'); scrollTo(0, 0); if (p === 'tools') renderTools(); };
  if (S.lite) sw(); else { old.classList.add('out'); setTimeout(sw, 200); }
}
tabs.forEach(t => t.addEventListener('click', () => go(t.dataset.p)));

/* ---------- şifre seçimi ve anahtarlar ---------- */
function renderChips() {
  $('chips').innerHTML = F.CIPHERS.map(c => '<button class="chip' + (c.id === S.cipher ? ' on' : '') + '" data-id="' + c.id + '"><b>' + c.name +
    (c.extra ? '<span class="tag">EK</span>' : '') + '</b><small>' + c.sub + '</small></button>').join('');
}
$('chips').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  S.cipher = b.dataset.id; store.set('cipher', S.cipher);
  renderChips(); renderFields(); clearRes();
});
function renderFields() {
  const c = cur(), box = $('fields'); box.innerHTML = '';
  c.fields.forEach(f => {
    const w = document.createElement('div'), lb = document.createElement('label');
    lb.className = 'lbl'; lb.textContent = f.label; lb.htmlFor = 'f_' + f.id;
    let el;
    if (f.type === 'select') {
      el = document.createElement('select');
      f.options.forEach(o => { const op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; el.appendChild(op); });
    } else {
      el = document.createElement('input');
      el.type = f.type === 'number' ? 'number' : 'text';
      if (f.type === 'number') el.inputMode = 'numeric'; else el.autocapitalize = 'characters';
      el.autocomplete = 'off';
    }
    el.id = 'f_' + f.id;
    el.value = store.get('k.' + c.id + '.' + f.id, f.def);
    el.addEventListener('input', () => store.set('k.' + c.id + '.' + f.id, el.value));
    w.appendChild(lb); w.appendChild(el); box.appendChild(w);
  });
  $('keyCard').hidden = !c.fields.length;
  $('padWrap').hidden = !(c.custom === 'pigpen' && S.mode === 'dec');
  $('autoBtn').hidden = !c.auto || S.mode !== 'dec';
  $('goBtn').textContent = S.mode === 'dec' ? 'Çöz' : 'Şifrele';
  $('keyNote').textContent = c.id === 'vigenere' ? 'Otomatik deneme kısa metinlerde (100 harften az) yanılabilir.' :
    c.id === 'columnar' ? 'Sütun sırası için 3142 gibi rakamlar da yazabilirsin.' :
    c.id === 'scytale' ? 'Şifreleyince eksik harfler Z ile tamamlanır.' : '';
}
function readFields() {
  const o = {}; cur().fields.forEach(f => { o[f.id] = $('f_' + f.id).value; }); return o;
}
$('modeSeg').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  S.mode = b.dataset.m;
  Array.prototype.forEach.call($('modeSeg').children, x => x.classList.toggle('on', x === b));
  renderFields(); clearRes();
});

/* ---------- Pig-Pen tuş takımı ---------- */
(function () {
  const pad = $('pad');
  let h = '';
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(ch => { h += '<button data-c="' + ch + '" aria-label="' + ch + '">' + F.pigSVG(ch, 28) + '<small>' + ch + '</small></button>'; });
  h += '<button data-c=" " aria-label="boşluk"><small style="font-size:15px">␣</small></button><button data-c="<" aria-label="sil"><small style="font-size:17px">⌫</small></button>';
  pad.innerHTML = h;
  pad.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const c = b.dataset.c, i = $('inp');
    i.value = c === '<' ? i.value.slice(0, -1) : i.value + c;
    solve();
  });
})();

/* ---------- çözme ---------- */
function setSt(m, err) { const e = $('st'); e.textContent = m || ''; e.className = 'status' + (err ? ' err' : ''); }
function clearRes() { $('out').textContent = '—'; $('resLbl').textContent = 'SONUÇ'; $('glyphs').innerHTML = ''; $('cands').innerHTML = ''; setSt(''); }
function showRes(text, lbl, keep) {
  $('out').textContent = text || '—'; $('resLbl').textContent = lbl; $('glyphs').innerHTML = '';
  if (!keep) $('cands').innerHTML = '';
  setSt('');
}
function pigGlyphs(t) {
  $('glyphs').innerHTML = Array.prototype.map.call(t, ch => ch === ' ' ? '<span class="sp"></span>' : F.pigSVG(ch, 30)).join('');
}
function solve() {
  const c = cur(), raw = $('inp').value;
  if (!raw.trim()) { setSt('Önce bir metin yaz ya da fotoğraf çek.', 1); return; }
  try {
    if (c.custom === 'pigpen') {
      const t = Array.from(F.norm(raw, 'en')).filter(ch => F.PIGPEN[ch] || ch === ' ').join('').replace(/\s+/g, ' ').trim();
      showRes(t, S.mode === 'dec' ? 'ÇÖZÜM' : 'HARFLER'); pigGlyphs(t); return;
    }
    const o = readFields(), r = (S.mode === 'dec' ? c.dec : c.enc)(raw, o, S.lang);
    showRes(r, S.mode === 'dec' ? 'ÇÖZÜM' : 'ŞİFRELİ METİN');
  } catch (e) { setSt(e.message, 1); }
}
$('goBtn').addEventListener('click', solve);
$('clrBtn').addEventListener('click', () => { $('inp').value = ''; $('ocrSt').textContent = ''; clearRes(); });
$('autoBtn').addEventListener('click', () => {
  const c = cur(), raw = $('inp').value;
  if (!raw.trim()) { setSt('Önce bir metin yaz ya da fotoğraf çek.', 1); return; }
  setSt('Deneniyor…');
  setTimeout(() => {
    try {
      const list = c.auto(raw, S.lang, { lite: S.lite });
      showRes(list[0].text, 'EN OLASI · ' + list[0].key.toUpperCase());
      renderCands(list);
    } catch (e) { setSt(e.message, 1); }
  }, 30);
});
function renderCands(list) {
  const box = $('cands'); box.innerHTML = '';
  list.forEach(it => {
    const b = document.createElement('button'), k = document.createElement('b'), s = document.createElement('span');
    b.className = 'cand'; k.textContent = it.key; s.textContent = it.text; b.appendChild(k); b.appendChild(s);
    b.addEventListener('click', () => { showRes(it.text, 'SEÇİLEN · ' + it.key.toUpperCase(), true); scrollTo({ top: $('out').getBoundingClientRect().top + scrollY - 120, behavior: S.lite ? 'auto' : 'smooth' }); });
    box.appendChild(b);
  });
}
$('copyBtn').addEventListener('click', async () => {
  const t = $('out').textContent, b = $('copyBtn');
  try { await navigator.clipboard.writeText(t); } catch (e) {
    const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (_) { /* kopyalanamadı */ } ta.remove();
  }
  b.textContent = 'Kopyalandı'; setTimeout(() => { b.textContent = 'Kopyala'; }, 1200);
});

/* ---------- fotoğraftan yazı okuma (OCR) ---------- */
$('camBtn').addEventListener('click', () => $('camIn').click());
$('galBtn').addEventListener('click', () => $('galIn').click());
['camIn', 'galIn'].forEach(id => $(id).addEventListener('change', e => {
  const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) ocr(f);
}));
function loadImg(file) {
  return new Promise((res, rej) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
}
async function prep(file) {
  const max = S.lite ? 900 : 1600;
  let bmp; try { bmp = await createImageBitmap(file); } catch (e) { bmp = await loadImg(file); }
  const bw = bmp.width || bmp.naturalWidth, bh = bmp.height || bmp.naturalHeight, sc = Math.min(1, max / Math.max(bw, bh));
  const w = Math.round(bw * sc), h = Math.round(bh * sc), cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0, w, h);
  const im = cx.getImageData(0, 0, w, h), d = im.data, hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) { const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0; d[i] = d[i + 1] = d[i + 2] = g; hist[g]++; }
  const tot = w * h; let lo = 0, hi = 255, a = 0;
  for (; lo < 255 && (a += hist[lo]) < tot * .02; lo++);
  a = 0; for (; hi > 0 && (a += hist[hi]) < tot * .02; hi--);
  const k = hi > lo ? 255 / (hi - lo) : 1;
  for (let i = 0; i < d.length; i += 4) { const v = Math.max(0, Math.min(255, (d[i] - lo) * k)); d[i] = d[i + 1] = d[i + 2] = v; }
  cx.putImageData(im, 0, 0);
  return cv;
}
let tessP = null;
function loadTess() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  return tessP || (tessP = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    s.onload = () => res(window.Tesseract);
    s.onerror = () => { tessP = null; rej(new Error('Okuma motoru yüklenemedi. İlk kullanımda internet gerekir.')); };
    document.head.appendChild(s);
  }));
}
async function ocr(file) {
  const bar = $('ocrBar'), fill = bar.firstElementChild, st = $('ocrSt');
  bar.classList.add('on'); fill.style.width = '4%'; st.className = 'status'; st.textContent = 'Fotoğraf hazırlanıyor…';
  try {
    const cv = await prep(file), T = await loadTess();
    st.textContent = 'Yazı okunuyor…'; fill.style.width = '10%';
    const r = await T.recognize(cv, S.ocr, { logger: m => {
      if (m.status === 'recognizing text') fill.style.width = (10 + m.progress * 88) + '%';
      else if (/load|init/.test(m.status || '')) st.textContent = 'Okuma motoru hazırlanıyor…';
    } });
    const txt = (r.data.text || '').replace(/\s+/g, ' ').trim();
    if (!txt) throw new Error('Yazı bulunamadı. Fotoğrafı daha yakından ve aydınlıkta çek.');
    $('inp').value = txt; fill.style.width = '100%';
    st.textContent = 'Okundu. Metni kontrol edip düzelt, sonra Çöz\'e bas.';
  } catch (e) { st.className = 'status err'; st.textContent = e.message || 'Fotoğraf okunamadı.'; }
  setTimeout(() => bar.classList.remove('on'), 700);
}

/* ---------- araçlar: frekans analizi + harf eşleme ---------- */
const MAP = {};
function renderTools() { renderFreq(); renderMap(); }
function renderFreq() {
  const t = F.freqTable($('frIn').value, S.lang);
  const rows = t.rows.slice().sort((a, b) => b.count - a.count);
  const mx = Math.max(1, Math.max.apply(null, rows.map(r => Math.max(r.pct, r.exp))));
  $('frList').innerHTML = t.total ? rows.map(r => '<div class="fr"><b>' + r.ch + '</b><div class="tr"><i style="width:' + (r.pct / mx * 100) + '%"></i><u style="left:' + (r.exp / mx * 100) + '%"></u></div><span>' +
    r.count + ' · %' + r.pct.toFixed(1).replace('.', ',') + '</span></div>').join('') : '<p class="note">Metin yazınca sıklıklar burada görünür.</p>';
  const tip = $('frTip');
  if (t.total >= 12) {
    const A = F.alpha(S.lang), n = A.length, top = rows[0].ch, ti = A.indexOf(top);
    const kA = ((ti - A.indexOf('A')) % n + n) % n, kE = ((ti - A.indexOf('E')) % n + n) % n;
    tip.textContent = 'En sık harf ' + top + '. Sezar ise anahtar ' + kA + ' (' + top + '→A) ya da ' + kE + ' (' + top + '→E) olabilir.';
  } else tip.textContent = t.total ? 'Güvenilir tahmin için en az 12 harf gerekir.' : '';
}
function renderMap() {
  const t = F.freqTable($('frIn').value, S.lang), box = $('map');
  const rows = t.rows.filter(r => r.count).sort((a, b) => b.count - a.count);
  box.innerHTML = '';
  rows.forEach(r => {
    const l = document.createElement('label'), i = document.createElement('input');
    i.type = 'text'; i.maxLength = 1; i.value = MAP[r.ch] || ''; i.autocomplete = 'off'; i.autocapitalize = 'characters'; i.setAttribute('aria-label', r.ch + ' harfinin karşılığı');
    i.addEventListener('input', () => { const v = F.norm(i.value, S.lang); if (v) MAP[r.ch] = v; else delete MAP[r.ch]; mapPreview(); });
    l.appendChild(document.createTextNode(r.ch)); l.appendChild(i); box.appendChild(l);
  });
  mapPreview();
}
function mapPreview() {
  const A = F.alpha(S.lang), txt = F.norm($('frIn').value, S.lang);
  $('mapOut').innerHTML = txt.trim() ? Array.prototype.map.call(txt, ch => {
    if (A.indexOf(ch) < 0) return esc(ch);
    return MAP[ch] ? '<b>' + esc(MAP[ch]) + '</b>' : '<span class="dim">' + esc(ch) + '</span>';
  }).join('') : '—';
}
$('frIn').addEventListener('input', renderTools);
$('frGet').addEventListener('click', () => { $('frIn').value = $('inp').value; renderTools(); });

/* ---------- ayarlar ---------- */
function segMark(id, val) { Array.prototype.forEach.call($(id).children, b => b.classList.toggle('on', b.dataset.v === val)); }
function syncSettings() {
  $('swLite').classList.toggle('on', S.lite); $('swLite').setAttribute('aria-checked', S.lite);
  segMark('segTheme', S.theme); segMark('segLang', S.lang); $('selOcr').value = S.ocr;
}
$('swLite').addEventListener('click', () => { S.lite = !S.lite; store.set('lite', S.lite); applyLite(); syncSettings(); });
$('segTheme').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.theme = b.dataset.v; store.set('theme', S.theme); applyTheme(); syncSettings(); });
$('segLang').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.lang = b.dataset.v; store.set('lang', S.lang); syncSettings(); clearRes(); });
$('selOcr').addEventListener('change', e => { S.ocr = e.target.value; store.set('ocr', S.ocr); });
(function () {
  const weak = (navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  if (weak && !S.lite && !store.get('hintSeen', false)) $('liteHint').hidden = false;
  $('liteHintX').addEventListener('click', () => { $('liteHint').hidden = true; store.set('hintSeen', true); });
})();

/* ---------- arka plan şeritleri (ExRate tarzı) ---------- */
const cv = $('bg'), cx = cv.getContext('2d');
let W = 0, H = 0, dpr = 1, mx = -999, my = -999, tx = -999, ty = -999, str = 0, tstr = 0, raf = 0;
const GAP = 7, SW = 1.5, STEP = 16, SIG = 110, PUSH = .16;
const grp = i => (i % 13 === 0 ? 3 : i % 7 === 0 ? 2 : i % 2 === 0 ? 1 : 0);
function size() { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); paint(); }
function warp(x, y) { const dx = x - mx, dy = y - my; return x + dx * Math.exp(-(dx * dx + dy * dy) / (2 * SIG * SIG)) * PUSH * str; }
function paint() {
  if (S.lite || !W) return;
  const dk = root.dataset.t === 'dark';
  const C = dk ? ['rgba(255,255,255,.07)', 'rgba(255,255,255,.12)', 'rgba(255,255,255,.2)', 'rgba(45,212,191,.36)']
               : ['rgba(11,17,16,.08)', 'rgba(11,17,16,.14)', 'rgba(11,17,16,.26)', 'rgba(13,148,136,.32)'];
  cx.clearRect(0, 0, W, H);
  const n = Math.ceil(W / GAP) + 2, R = SIG * 3;
  for (let g = 0; g < 4; g++) {
    cx.beginPath();
    for (let i = -1; i < n; i++) {
      if (grp(i) !== g) continue;
      const x0 = i * GAP, x1 = x0 + SW;
      if (str < .01 || Math.abs(x0 - mx) > R) { cx.rect(x0, 0, SW, H); continue; }
      for (let y = -STEP; y <= H + STEP; y += STEP) cx.lineTo(warp(x0, y), y);
      for (let y = H + STEP; y >= -STEP; y -= STEP) cx.lineTo(warp(x1, y), y);
      cx.closePath();
    }
    cx.fillStyle = C[g]; cx.fill();
  }
}
function tick() {
  raf = 0; if (S.lite) return;
  mx += (tx - mx) * .12; my += (ty - my) * .12; str += (tstr - str) * .08; paint();
  if (Math.abs(tx - mx) > .3 || Math.abs(ty - my) > .3 || Math.abs(tstr - str) > .01) raf = requestAnimationFrame(tick);
}
addEventListener('pointermove', e => {
  if (S.lite) return;
  if (mx < -900) { mx = e.clientX; my = e.clientY; }
  tx = e.clientX; ty = e.clientY; tstr = 1;
  if (!raf) raf = requestAnimationFrame(tick);
}, { passive: true });
document.addEventListener('pointerleave', () => { tstr = 0; if (!raf && !S.lite) raf = requestAnimationFrame(tick); });
addEventListener('resize', () => { size(); moveInd(); });

/* ---------- başlangıç ---------- */
applyTheme(); renderChips(); renderFields(); syncSettings(); size();
(document.fonts && document.fonts.ready || Promise.resolve()).then(moveInd);
setTimeout(moveInd, 60);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* çevrimdışı önbellek olmadan da çalışır */ });
}
})();
