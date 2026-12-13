/* Felines — şifre motoru. Saf JS, tarayıcıda ve Node'da çalışır. */
(function (root) {
'use strict';

const TR = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ';
const EN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const FREQ = {
  tr: {A:11.92,B:2.84,C:.96,'Ç':1.16,D:4.71,E:8.91,F:.46,G:1,'Ğ':1.13,H:1.21,I:5.11,'İ':8.6,J:.03,K:4.68,L:5.92,M:3.75,N:7.99,O:2.48,'Ö':.78,P:.88,R:6.72,S:3.01,'Ş':1.78,T:3.31,U:3.24,'Ü':1.85,V:.98,Y:3.34,Z:1.5},
  en: {A:8.17,B:1.49,C:2.78,D:4.25,E:12.7,F:2.23,G:2.02,H:6.09,I:6.97,J:.15,K:.77,L:4.03,M:2.41,N:6.75,O:7.51,P:1.93,Q:.1,R:6,S:6.33,T:9.06,U:2.76,V:.98,W:2.36,X:.15,Y:1.97,Z:.07}
};
const BIG = {
  tr: new Set('AR ER LA LE AN EN İN IN DA DE YA MA ME KA AL EL İL IL Lİ LI Rİ RI Nİ NI Yİ UN ÜN AD ED AY EY BA BU İR IR AK EK Dİ DI Mİ MI Kİ KI'.split(' ')),
  en: new Set('TH HE IN ER AN RE ON AT EN ND TI ES OR TE OF ED IS IT AL AR ST TO NT NG SE HA AS OU IO LE VE CO ME DE HI RI RO IC NE EA RA CE'.split(' '))
};

const TRI = {
  tr: new Set('LAR LER ARI ERİ INA İNE ANA ENİ BİR YOR IYO İYO MAK MEK DEN DAN İLE ASI ESİ NDA NDE LAN LEN ARA ERE IND İND KAR YAR GÜN BUG ÇOK ÇIK İÇİ ICI EDİ ADI AYA EYE RAK REK TAN TEN MIŞ MİŞ MAS MES'.split(' ')),
  en: new Set('THE AND ING ION ENT ERE HER ATE VER TER THA ATI FOR HAT ERS HIS RES ILL ARE CON NCE ALL EVE ITH TED AIN EST MAN'.split(' '))
};
const alpha = lang => (lang === 'en' ? EN : TR);
const mod = (a, m) => ((a % m) + m) % m;
const fail = msg => { throw new Error(msg); };

/* Metni büyük harfe çevirir. Türkçe: i→İ, ı→I. İngilizce: aksanlar silinir. */
function norm(s, lang) {
  s = String(s == null ? '' : s).normalize('NFC');
  if (lang === 'en') {
    s = s.replace(/ı/g, 'i').replace(/İ/g, 'I').normalize('NFD').replace(/[̀-ͯ]/g, '');
    return s.toUpperCase();
  }
  return s.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase();
}
function lettersOnly(s, lang) {
  const A = alpha(lang);
  return Array.from(norm(s, lang)).filter(c => A.indexOf(c) >= 0).join('');
}
function mapLetters(s, lang, fn) {
  const A = alpha(lang);
  let out = '', p = 0;
  for (const ch of norm(s, lang)) {
    const i = A.indexOf(ch);
    out += i < 0 ? ch : A[mod(fn(i, p++), A.length)];
  }
  return out;
}
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
function inv(a, m) { for (let x = 1; x < m; x++) if (mod(a * x, m) === 1) return x; return 0; }
function num(v, name) {
  const x = Number(String(v).trim().replace(',', '.'));
  if (v === '' || v == null || !Number.isFinite(x)) fail(name + ' için bir sayı yaz.');
  return Math.trunc(x);
}

/* Bir metnin "dile benzerliği": yüksek = daha anlamlı. */
function rate(t, lang) {
  const F = FREQ[lang === 'en' ? 'en' : 'tr'], BG = BIG[lang === 'en' ? 'en' : 'tr'];
  const TG = TRI[lang === 'en' ? 'en' : 'tr'];
  let s = 0, c = 0, b = 0, bc = 0, g = 0, gc = 0, prev = '', prev2 = '';
  for (const ch of t) {
    const f = F[ch];
    if (f === undefined) { prev = ''; prev2 = ''; continue; }
    s += Math.log(f / 100); c++;
    if (prev) { bc++; if (BG.has(prev + ch)) b++; }
    if (prev2) { gc++; if (TG.has(prev2 + prev + ch)) g++; }
    prev2 = prev; prev = ch;
  }
  if (!c) return -99;
  return s / c + 3 * (bc ? b / bc : 0) + 8 * (gc ? g / gc : 0);
}
function keepTop(arr, item, k) {
  if (arr.length < k) { arr.push(item); arr.sort((a, b) => b.score - a.score); return; }
  if (item.score > arr[arr.length - 1].score) { arr[arr.length - 1] = item; arr.sort((a, b) => b.score - a.score); }
}

/* ---------- Sezar ---------- */
function caesar(text, k, lang, dir) {
  const n = alpha(lang).length;
  k = mod(num(k, 'Kaydırma'), n);
  return mapLetters(text, lang, i => i + dir * k);
}
function autoCaesar(text, lang) {
  const n = alpha(lang).length, top = [];
  for (let k = 0; k < n; k++) {
    const t = caesar(text, k, lang, -1);
    keepTop(top, { key: 'Kaydırma ' + k, text: t, score: rate(t, lang) }, 6);
  }
  return top;
}

/* ---------- Atbash ---------- */
function atbash(text, lang) {
  const n = alpha(lang).length;
  return mapLetters(text, lang, i => n - 1 - i);
}

/* ---------- Doğrusal (afin): y = a·x + b ---------- */
function affine(text, a, b, lang, dir) {
  const n = alpha(lang).length;
  a = num(a, 'a'); b = num(b, 'b');
  if (gcd(mod(a, n), n) !== 1) fail('a sayısı ' + n + ' ile aralarında asal olmalı. Olabilir: ' + coprimes(n).join(', '));
  if (dir > 0) return mapLetters(text, lang, i => a * i + b);
  const ai = inv(mod(a, n), n);
  return mapLetters(text, lang, i => ai * (i - b));
}
function coprimes(n) { const r = []; for (let a = 1; a < n; a++) if (gcd(a, n) === 1) r.push(a); return r; }
function autoAffine(text, lang) {
  const n = alpha(lang).length, top = [];
  for (const a of coprimes(n)) for (let b = 0; b < n; b++) {
    const t = affine(text, a, b, lang, -1);
    keepTop(top, { key: 'a=' + a + ', b=' + b, text: t, score: rate(t, lang) }, 6);
  }
  return top;
}

/* ---------- Vigenère ---------- */
function keyIdx(key, lang) {
  const A = alpha(lang);
  const k = Array.from(norm(key, lang)).map(c => A.indexOf(c)).filter(i => i >= 0);
  if (!k.length) fail('Anahtar kelimede en az bir harf olmalı.');
  return k;
}
function vigenere(text, key, lang, dir) {
  const k = keyIdx(key, lang);
  return mapLetters(text, lang, (i, p) => i + dir * k[p % k.length]);
}
function autoVigenere(text, lang) {
  const A = alpha(lang), n = A.length, L = lettersOnly(text, lang);
  if (L.length < 8) fail('Otomatik deneme için en az 8 harf gerekli.');
  const F = FREQ[lang === 'en' ? 'en' : 'tr'];
  const maxLen = Math.min(12, Math.floor(L.length / 3));
  const cols = len => Array.from({ length: len }, (_, c) => { let col = ''; for (let i = c; i < L.length; i += len) col += L[i]; return col; });
  const ic = col => { if (col.length < 2) return 0; const m = {}; for (const ch of col) m[ch] = (m[ch] || 0) + 1; let a = 0; for (const k in m) a += m[k] * (m[k] - 1); return a / (col.length * (col.length - 1)); };
  const rows = [];
  for (let len = 1; len <= maxLen; len++) {
    const cs = cols(len), avg = cs.reduce((a, c) => a + ic(c), 0) / len;
    let key = '';
    for (const col of cs) {
      let best = -1e9, bs = 0;
      for (let s = 0; s < n; s++) {
        let sc = 0;
        for (const ch of col) sc += Math.log((F[A[mod(A.indexOf(ch) - s, n)]] || .01) / 100);
        if (sc > best) { best = sc; bs = s; }
      }
      key += A[bs];
    }
    rows.push({ len, avg, key });
  }
  const maxIc = Math.max.apply(null, rows.map(r => r.avg));
  const top = [];
  rows.forEach(r => {
    const t = vigenere(text, r.key, lang, -1);
    /* Kısa anahtar tercih edilir: IC'si en iyiye yakın en kısa uzunluk öne çıkar. */
    const bonus = r.avg >= maxIc * 0.9 ? 1 - r.len * 0.02 : 0;
    keepTop(top, { key: 'Anahtar: ' + r.key, text: t, score: rate(t, lang) + bonus }, 6);
  });
  return top;
}

/* ---------- Scytale: k satırlı ızgara, satır satır yaz, sütun sütun oku ---------- */
function scytale(text, k, lang, dir) {
  k = num(k, 'Satır sayısı');
  if (k < 2) fail('Satır sayısı en az 2 olmalı.');
  let t = lettersOnly(text, lang);
  if (!t) fail('Metinde harf yok.');
  if (dir > 0) {
    const cols = Math.ceil(t.length / k);
    const A = alpha(lang);
    t = t.padEnd(cols * k, A[A.length - 1]); /* Türkçe'de X yok: dolgu harfi alfabenin son harfi (Z) */
    let out = '';
    for (let c = 0; c < cols; c++) for (let r = 0; r < k; r++) out += t[r * cols + c];
    return out;
  }
  if (t.length % k) fail('Harf sayısı (' + t.length + ') satır sayısına (' + k + ') tam bölünmüyor.');
  const cols = t.length / k;
  let out = '';
  for (let r = 0; r < k; r++) for (let c = 0; c < cols; c++) out += t[c * k + r];
  return out;
}
function autoScytale(text, lang) {
  const t = lettersOnly(text, lang), top = [];
  for (let k = 2; k <= t.length / 2; k++) {
    if (t.length % k) continue;
    const o = scytale(t, k, lang, -1);
    keepTop(top, { key: 'Satır sayısı ' + k, text: o, score: rate(o, lang) }, 6);
  }
  if (!top.length) fail('Harf sayısı (' + t.length + ') hiçbir satır sayısına tam bölünmüyor.');
  return top;
}

/* ---------- Kolon değiştirme (columnar transposition) ---------- */
function colOrder(key, lang) {
  const A = alpha(lang), nk = norm(key, lang);
  const digits = /\d/.test(nk);
  const items = [];
  Array.from(nk).forEach(ch => {
    const v = digits ? (/\d/.test(ch) ? Number(ch) : -1) : A.indexOf(ch);
    if (v >= 0) items.push({ v, i: items.length });
  });
  if (items.length < 2) fail('Anahtar en az 2 harf (ya da rakam) olmalı.');
  items.sort((a, b) => a.v - b.v || a.i - b.i);
  return items.map(o => o.i);
}
function colEncrypt(t, order) {
  const w = order.length; let out = '';
  for (const c of order) for (let i = c; i < t.length; i += w) out += t[i];
  return out;
}
function colDecrypt(t, order) {
  const w = order.length, n = t.length, full = Math.floor(n / w), extra = n % w;
  const cols = new Array(w); let p = 0;
  for (const c of order) { const len = full + (c < extra ? 1 : 0); cols[c] = t.slice(p, p + len); p += len; }
  let out = '';
  for (let r = 0; r <= full; r++) for (let c = 0; c < w; c++) if (r < cols[c].length) out += cols[c][r];
  return out;
}
function columnar(text, key, lang, dir) {
  const t = lettersOnly(text, lang);
  if (!t) fail('Metinde harf yok.');
  const order = colOrder(key, lang);
  return dir > 0 ? colEncrypt(t, order) : colDecrypt(t, order);
}
function autoColumnar(text, lang, maxW) {
  const t = lettersOnly(text, lang), top = [];
  maxW = Math.min(maxW || 8, Math.floor(t.length / 2));
  if (t.length < 6) fail('Otomatik deneme için en az 6 harf gerekli.');
  for (let w = 2; w <= maxW; w++) {
    const a = Array.from({ length: w }, (_, i) => i);
    const c = new Array(w).fill(0);
    const visit = () => {
      const o = colDecrypt(t, a);
      const rank = new Array(w); a.forEach((col, j) => { rank[col] = j + 1; });
      keepTop(top, { key: 'Sütun sırası ' + rank.join('-'), text: o, score: rate(o, lang) - 0.004 * w }, 6);
    };
    visit();
    let i = 0;
    while (i < w) { /* Heap algoritması */
      if (c[i] < i) {
        const j = i % 2 === 0 ? 0 : c[i];
        const tmp = a[j]; a[j] = a[i]; a[i] = tmp;
        visit(); c[i]++; i = 0;
      } else { c[i] = 0; i++; }
    }
  }
  return top;
}

/* ---------- Binary ---------- */
function binary(text, mode, lang, dir) {
  const A = alpha(lang);
  if (mode === 'utf8') {
    if (dir > 0) {
      const bytes = new TextEncoder().encode(String(text));
      return Array.from(bytes).map(b => b.toString(2).padStart(8, '0')).join(' ');
    }
    const bits = String(text).replace(/[^01]/g, '');
    if (!bits) fail('Metinde 0 ve 1 yok.');
    if (bits.length % 8) fail('Bit sayısı (' + bits.length + ') 8\'in katı değil. 5 bitlik "harf sırası" kipini dene.');
    const bytes = new Uint8Array(bits.length / 8);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(bits.substr(i * 8, 8), 2);
    return new TextDecoder().decode(bytes);
  }
  const base = mode === 'idx0' ? 0 : 1;
  if (dir > 0) {
    return Array.from(norm(text, lang)).map(ch => {
      const i = A.indexOf(ch);
      return i < 0 ? ch : (i + base).toString(2).padStart(5, '0');
    }).join(' ');
  }
  const bits = String(text).replace(/[^01]/g, '');
  if (!bits) fail('Metinde 0 ve 1 yok.');
  if (bits.length % 5) fail('Bit sayısı (' + bits.length + ') 5\'in katı değil.');
  let out = '';
  for (let i = 0; i < bits.length; i += 5) {
    const v = parseInt(bits.substr(i, 5), 2) - base;
    out += v >= 0 && v < A.length ? A[v] : '?';
  }
  return out;
}

/* ---------- Mors ---------- */
const MORSE = {A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..','Ç':'-.-..','Ğ':'--.-.','Ö':'---.','Ş':'.--..','Ü':'..--','İ':'..',
  0:'-----',1:'.----',2:'..---',3:'...--',4:'....-',5:'.....',6:'-....',7:'--...',8:'---..',9:'----.'};
const MORSE_INV = {}; Object.keys(MORSE).forEach(k => { if (!(MORSE[k] in MORSE_INV) && k !== 'İ') MORSE_INV[MORSE[k]] = k; });
function morse(text, lang, dir) {
  if (dir > 0) {
    return norm(text, lang).split(/\s+/).filter(Boolean).map(w =>
      Array.from(w).map(c => MORSE[c] || '').filter(Boolean).join(' ')).join(' / ');
  }
  return String(text).replace(/[·•]/g, '.').replace(/[–−—_]/g, '-').trim().split(/\s*[\/|]\s*|\s{3,}/)
    .map(w => w.split(/\s+/).filter(Boolean).map(c => MORSE_INV[c] || '?').join('')).join(' ');
}

/* ---------- Polybius ---------- */
function polybius(text, lang, dir) {
  const A = lang === 'en' ? 'ABCDEFGHIKLMNOPQRSTUVWXYZ' : TR;
  const w = lang === 'en' ? 5 : 6;
  if (dir > 0) {
    let s = norm(text, lang); if (lang === 'en') s = s.replace(/J/g, 'I');
    return Array.from(s).map(c => { const i = A.indexOf(c); return i < 0 ? '' : (Math.floor(i / w) + 1) + '' + ((i % w) + 1); }).filter(Boolean).join(' ');
  }
  const d = String(text).replace(/[^0-9]/g, '');
  if (d.length % 2) fail('Rakam sayısı çift olmalı (satır-sütun çiftleri).');
  let out = '';
  for (let i = 0; i < d.length; i += 2) {
    const r = +d[i] - 1, c = +d[i + 1] - 1, idx = r * w + c;
    out += r >= 0 && c >= 0 && c < w && idx < A.length ? A[idx] : '?';
  }
  return out;
}

/* ---------- Pig-Pen ---------- */
const PIGPEN = {};
(function () {
  const g = ['rb', 'lrb', 'lb', 'trb', 'tlrb', 'tlb', 'tr', 'tlr', 'tl'];
  const x = ['t', 'l', 'r', 'b'];
  'ABCDEFGHI'.split('').forEach((c, i) => { PIGPEN[c] = { e: g[i] }; });
  'JKLMNOPQR'.split('').forEach((c, i) => { PIGPEN[c] = { e: g[i], dot: 1 }; });
  'STUV'.split('').forEach((c, i) => { PIGPEN[c] = { x: x[i] }; });
  'WXYZ'.split('').forEach((c, i) => { PIGPEN[c] = { x: x[i], dot: 1 }; });
})();
function pigSVG(ch, size) {
  const d = PIGPEN[ch]; if (!d) return '';
  let p = '';
  if (d.e) {
    if (d.e.indexOf('t') >= 0) p += 'M4 4H20';
    if (d.e.indexOf('r') >= 0) p += 'M20 4V20';
    if (d.e.indexOf('b') >= 0) p += 'M4 20H20';
    if (d.e.indexOf('l') >= 0) p += 'M4 4V20';
  } else {
    p = { t: 'M3 4L12 13L21 4', l: 'M4 3L13 12L4 21', r: 'M20 3L11 12L20 21', b: 'M3 20L12 11L21 20' }[d.x];
  }
  const cx = d.x === 'l' ? 8 : d.x === 'r' ? 16 : 12;
  const cy = d.x === 't' ? 8 : d.x === 'b' ? 16 : 12;
  const dt = d.dot ? '<circle cx="' + cx + '" cy="' + cy + '" r="2" fill="currentColor"/>' : '';
  return '<svg viewBox="0 0 24 24" width="' + (size || 28) + '" height="' + (size || 28) + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-label="' + ch + '"><path d="' + p + '"/>' + dt + '</svg>';
}

/* ---------- Frekans analizi ---------- */
function freqTable(text, lang) {
  const A = alpha(lang), F = FREQ[lang === 'en' ? 'en' : 'tr'], counts = {};
  let total = 0;
  for (const ch of norm(text, lang)) if (A.indexOf(ch) >= 0) { counts[ch] = (counts[ch] || 0) + 1; total++; }
  return {
    total,
    rows: Array.from(A).map(ch => ({ ch, count: counts[ch] || 0, pct: total ? (counts[ch] || 0) * 100 / total : 0, exp: F[ch] || 0 }))
  };
}
function substitute(text, map, lang) {
  return Array.from(norm(text, lang)).map(c => (map[c] ? map[c] : c)).join('');
}

/* ---------- Şifre listesi (arayüz bunu okur) ---------- */
const MAXW = 8;
const CIPHERS = [
  { id: 'caesar', name: 'Sezar', sub: 'Harfler sabit kayar',
    fields: [{ id: 'k', label: 'Kaydırma', type: 'number', def: 3 }],
    enc: (t, o, l) => caesar(t, o.k, l, 1), dec: (t, o, l) => caesar(t, o.k, l, -1), auto: (t, l) => autoCaesar(t, l) },
  { id: 'atbash', name: 'Atbash', sub: 'Alfabeyi tersten yaz', extra: 1, fields: [],
    enc: (t, o, l) => atbash(t, l), dec: (t, o, l) => atbash(t, l) },
  { id: 'affine', name: 'Doğrusal', sub: 'y = a·x + b',
    fields: [{ id: 'a', label: 'a', type: 'number', def: 5 }, { id: 'b', label: 'b', type: 'number', def: 8 }],
    enc: (t, o, l) => affine(t, o.a, o.b, l, 1), dec: (t, o, l) => affine(t, o.a, o.b, l, -1), auto: (t, l) => autoAffine(t, l) },
  { id: 'vigenere', name: 'Vigenère', sub: 'Anahtar kelimeli (poli alfabetik)',
    fields: [{ id: 'key', label: 'Anahtar kelime', type: 'text', def: 'ANAHTAR' }],
    enc: (t, o, l) => vigenere(t, o.key, l, 1), dec: (t, o, l) => vigenere(t, o.key, l, -1), auto: (t, l) => autoVigenere(t, l) },
  { id: 'scytale', name: 'Scytale', sub: 'Çubuğa sarılı şerit',
    fields: [{ id: 'k', label: 'Satır sayısı (çubuk çevresi)', type: 'number', def: 4 }],
    enc: (t, o, l) => scytale(t, o.k, l, 1), dec: (t, o, l) => scytale(t, o.k, l, -1), auto: (t, l) => autoScytale(t, l) },
  { id: 'columnar', name: 'Kolon değiştirme', sub: 'Transposition',
    fields: [{ id: 'key', label: 'Anahtar (kelime ya da 3142 gibi rakamlar)', type: 'text', def: 'KEDİ' }],
    enc: (t, o, l) => columnar(t, o.key, l, 1), dec: (t, o, l) => columnar(t, o.key, l, -1), auto: (t, l, opt) => autoColumnar(t, l, opt && opt.lite ? 7 : MAXW) },
  { id: 'pigpen', name: 'Pig-Pen', sub: 'Sembol şifresi', custom: 'pigpen', fields: [] },
  { id: 'binary', name: 'Binary', sub: 'İkili kod (0 ve 1)',
    fields: [{ id: 'mode', label: 'Kip', type: 'select', def: 'utf8', options: [['utf8', '8 bit (ASCII / UTF-8)'], ['idx1', '5 bit, A=1'], ['idx0', '5 bit, A=0']] }],
    enc: (t, o, l) => binary(t, o.mode, l, 1), dec: (t, o, l) => binary(t, o.mode, l, -1) },
  { id: 'morse', name: 'Mors', sub: 'Nokta ve çizgi', extra: 1, fields: [],
    enc: (t, o, l) => morse(t, l, 1), dec: (t, o, l) => morse(t, l, -1) },
  { id: 'polybius', name: 'Polybius', sub: 'Satır-sütun rakamları', extra: 1, fields: [],
    enc: (t, o, l) => polybius(t, l, 1), dec: (t, o, l) => polybius(t, l, -1) }
];

const api = { TR, EN, FREQ, CIPHERS, PIGPEN, alpha, norm, lettersOnly, rate, freqTable, substitute, pigSVG,
  caesar, atbash, affine, vigenere, scytale, columnar, binary, morse, polybius,
  autoCaesar, autoAffine, autoVigenere, autoScytale, autoColumnar };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Felines = api;
})(typeof self !== 'undefined' ? self : this);
