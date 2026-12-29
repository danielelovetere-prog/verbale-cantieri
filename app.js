'use strict';
/* ---------- Dati fissi: qui si cambiano intestazioni, elenchi e verifiche ---------- */
const STUDI = {
  dlv: { nome: 'arch. Daniele Lo Vetere', colore: '#2F5D6B', logo: 'img/logo-dlv.jpg', piede: ['arch. Daniele Lo Vetere · Via Colle Lungo Prima Strada 5 — 00039 Zagarolo (RM)', 'daniele@naturaldomus.com · +39 328 906 8142'] },
  nd: { nome: 'Natural Domus s.r.l.s.', colore: '#708030', logo: 'img/logo-nd.jpg', piede: ['Natural Domus s.r.l.s. · Via Colle Lungo Prima Strada 5 — 00039 Zagarolo (RM) · P.IVA 14324931007', 'www.naturaldomus.com · info@naturaldomus.com · +39 320 260 3818 · +39 328 906 8142'] }
};
const TIPI = ['Rilievo stato di fatto', 'Avanzamento lavori', 'Verifica difformità', 'Consegna lavori', 'Collaudo / fine lavori', 'Danni / contenzioso', 'Perizia', 'APE / Progetto termico', 'Preliminare per preventivo'];
const RUOLI = ['Direttore dei lavori', 'Coordinatore sicurezza', 'Progettista', 'Tecnico incaricato', 'Committente', 'Impresa', 'Capocantiere', 'Operaio / artigiano', 'Amministratore di condominio', 'Tecnico comunale', 'Altro'];
const CATEGORIE = ['Stato di fatto', 'Avanzamento', 'Criticità', 'Sicurezza', 'Dettaglio', 'Impianti', 'Materiali'];
const VERIFICHE = {
  'Sicurezza e organizzazione': ['Cartello di cantiere esposto e completo', 'Recinzione e accessi chiusi', 'Ordine, pulizia e passaggi liberi', 'Dispositivi di protezione indossati', 'Ponteggi, parapetti e opere provvisionali', 'Scavi e aperture protetti', 'Quadro elettrico di cantiere', 'Estintori e primo soccorso', 'Materiali e rifiuti stoccati bene'],
  'Documenti in cantiere': ['Titolo edilizio (CILA, SCIA, PdC)', 'Notifica preliminare', 'PSC', 'POS delle imprese', 'PiMUS (se c’è ponteggio)', 'DURC e patente a crediti', 'Giornale dei lavori'],
  'Esecuzione': ['Lavori conformi al progetto', 'Materiali conformi al capitolato', 'Tempi conformi al cronoprogramma']
};
const AMBIENTI = ['Ingresso', 'Soggiorno', 'Cucina', 'Camera', 'Bagno', 'Disimpegno', 'Corridoio', 'Ripostiglio', 'Studio', 'Balcone', 'Terrazzo', 'Cantina', 'Garage / box', 'Locale tecnico'];
const COLORI = ['#2F7FC1', '#D9822B', '#3C9D5D', '#C0392B', '#8E5BB5', '#C9A227', '#17A2A2', '#D35D9B'];
const ESITI = { ok: 'Conforme', no: 'Non conforme', na: 'Non applicabile' };
const PASSI = ['Cantiere', 'Presenti', 'Planimetria', 'Foto', 'Verifiche', 'Note', 'Firme', 'Verbale'];

/* ---------- Utilità ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const due = n => String(n).padStart(2, '0');
const giorno = d => `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
const ora = d => `${due(d.getHours())}:${due(d.getMinutes())}`;
const dataIt = s => s ? s.split('-').reverse().join('/') : '';
const quando = ts => { const d = new Date(ts); return `${dataIt(giorno(d))} ore ${ora(d)}`; };
const coord = p => `${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}${p.acc ? ` (±${Math.round(p.acc)} m)` : ''}`;
const mappa = p => `https://maps.apple.com/?ll=${p.lat},${p.lon}&q=${p.lat},${p.lon}`;
const I = {
  cam: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg>',
  pin: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/></svg>'
};
let timerAvviso;
function avvisa(t) { const a = $('#avviso'); a.textContent = t; a.classList.add('su'); clearTimeout(timerAvviso); timerAvviso = setTimeout(() => a.classList.remove('su'), 4200); }

/* ---------- Archivio sul telefono ---------- */
const db = new Promise((ok, ko) => {
  const r = indexedDB.open('sopralluoghi', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('sop', { keyPath: 'id' }); r.result.createObjectStore('foto', { keyPath: 'id' }).createIndex('sop', 'sop'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
});
async function dbo(store, modo, fn) {
  const d = await db;
  return new Promise((ok, ko) => { const t = d.transaction(store, modo), q = fn(t.objectStore(store)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => ko(t.error); });
}
const erroreMemoria = e => { console.error(e); avvisa('Salvataggio non riuscito: controlla lo spazio libero sul telefono.'); };
const salvaFoto = f => { const { url, ...dati } = f; return dbo('foto', 'readwrite', s => s.put(dati)).catch(erroreMemoria); };

/* ---------- Stato ---------- */
let cur = null, foto = [], pronti = null;
let timerSalva;
function salva(contenuto = true) {
  if (!cur) return;
  if (contenuto) { cur.mod = Date.now(); pronti = null; }
  clearTimeout(timerSalva); timerSalva = setTimeout(salvaOra, 250);
}
function salvaOra() { clearTimeout(timerSalva); return cur ? dbo('sop', 'readwrite', s => s.put(cur)).catch(erroreMemoria) : null; }
addEventListener('pagehide', salvaOra);
document.addEventListener('visibilitychange', () => document.hidden && salvaOra());

function nuovoSop(da) {
  const d = new Date();
  const s = { id: nid(), creato: +d, mod: +d, passo: 0, studio: 'dlv', tipo: '', cantiere: '', indirizzo: '', pos: null, committente: '', impresa: '', pratica: '', data: giorno(d), inizio: ora(d), fine: '', presenti: [{ nome: STUDI.dlv.nome, ruolo: 'Tecnico incaricato', ditta: '', tel: '' }], verifiche: {}, lavori: '', note: '', riservate: '', azioni: [], prossimo: '', piante: [] };
  if (da) {
    for (const k of ['studio', 'tipo', 'cantiere', 'indirizzo', 'pos', 'committente', 'impresa', 'pratica']) s[k] = da[k];
    s.presenti = da.presenti.map(({ firma, ...p }) => p);
    s.piante = (da.piante || []).map(p => ({ ...p, zone: p.zone.map(z => ({ ...z })) }));
    s.azioni = da.azioni.filter(a => !a.fatto).map(a => ({ ...a, prec: a.prec || da.data }));
  }
  return s;
}
async function apri(s) {
  cur = s; pronti = null; s.piante ||= [];
  foto = (await dbo('foto', 'readonly', o => o.index('sop').getAll(s.id))).sort((a, b) => a.ord - b.ord);
  foto.forEach(f => f.url = URL.createObjectURL(f.blob));
  disegna();
}
async function chiudi() { await salvaOra(); foto.forEach(f => URL.revokeObjectURL(f.url)); cur = null; foto = []; disegna(); }

/* ---------- Posizione ---------- */
function posizione(op = {}) {
  return new Promise((ok, ko) => navigator.geolocation
    ? navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }), ko, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0, ...op })
    : ko({ code: 2 }));
}
const erroreGps = e => e.code === 1
  ? 'Posizione non autorizzata. iPhone: Impostazioni › Privacy e sicurezza › Localizzazione › Siti web di Safari › Mentre usi l’app.'
  : 'Posizione non trovata. Spostati all’aperto e riprova.';
async function trovaCantiere(btn) {
  const s = cur; btn.disabled = true; btn.lastChild.textContent = ' Cerco la posizione…';
  try {
    s.pos = await posizione(); salva();
    let trovato = '';
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=it&lat=${s.pos.lat}&lon=${s.pos.lon}`, { signal: AbortSignal.timeout(9000) });
      const a = (await r.json()).address || {};
      const via = [a.road || a.pedestrian || a.hamlet, a.house_number].filter(Boolean).join(' ');
      const citta = [a.postcode, a.city || a.town || a.village || a.municipality].filter(Boolean).join(' ');
      trovato = [via, citta].filter(Boolean).join(', ');
    } catch (e) { avvisa('Coordinate salvate. Senza rete l’indirizzo va scritto a mano.'); }
    if (trovato && (!s.indirizzo || confirm(`Sostituisco l’indirizzo con:\n${trovato}?`))) { s.indirizzo = trovato; salva(); avvisa('Indirizzo trovato: controlla il numero civico.'); }
  } catch (e) { avvisa(erroreGps(e)); }
  if (cur === s) disegna(true);
}

/* ---------- Foto ---------- */
const suTela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
const jpeg = (c, q = .84) => new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error('immagine')), 'image/jpeg', q));
function carica(src) { return new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('immagine')); i.src = src; }); }

async function aggiungiFoto(file, scattata) {
  const s = cur, dati = await leggiExif(file), u = URL.createObjectURL(file);
  let blob, w, h;
  try {
    const im = await carica(u), k = Math.min(1, 2200 / Math.max(im.naturalWidth, im.naturalHeight));
    const c = suTela(im.naturalWidth * k, im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    blob = await jpeg(c); w = c.width; h = c.height;
  } finally { URL.revokeObjectURL(u); }
  const f = { id: nid(), sop: s.id, ord: Math.max(0, ...foto.map(x => x.ord)) + 1, blob, w, h, ts: dati.ts || (scattata ? Date.now() : null), lat: dati.lat, lon: dati.lon, acc: dati.acc, gps: dati.lat != null ? 'foto' : scattata ? 'cerco' : 'no', desc: '', cat: '', zona: '', cosa: '', chi: '', entro: '' };
  await dbo('foto', 'readwrite', o => o.put(f));
  f.url = URL.createObjectURL(blob);
  if (cur === s) { foto.push(f); salva(); }
  if (f.gps === 'cerco') posizione({ maximumAge: 20000 }).then(p => Object.assign(f, p, { gps: 'telefono' }), e => { f.gps = 'no'; avvisa(erroreGps(e)); })
    .then(async () => { if (await dbo('foto', 'readonly', o => o.get(f.id))) await salvaFoto(f); pronti = null; const p = $('#prove'); if (p?.dataset.id === f.id) p.innerHTML = prove(f); });
  return f;
}
$('#scatta').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file || !cur) return;
  try { schedaFoto(await aggiungiFoto(file, true)); } catch (x) { console.error(x); avvisa('Foto non salvata. Riprova; se succede ancora, controlla lo spazio libero.'); }
});
$('#libreria').addEventListener('change', async e => {
  const file = [...e.target.files]; e.target.value = ''; if (!file.length || !cur) return;
  let n = 0, senza = 0, ultima;
  for (const x of file) { avvisa(`Carico ${n + 1} di ${file.length}…`); try { ultima = await aggiungiFoto(x, false); n++; if (ultima.gps === 'no') senza++; } catch (er) { console.error(er); } }
  cur.passo = PASSI.indexOf('Foto'); disegna();
  if (file.length === 1 && ultima) schedaFoto(ultima);
  avvisa(`Foto aggiunte: ${n} di ${file.length}.` + (senza ? ` Senza posizione: ${senza}.` : ''));
});
const prove = f => `${f.ts ? 'Scattata il ' + quando(f.ts) : 'Data non presente nella foto'}<br>` +
  (f.lat != null ? `<a href="${mappa(f)}" target="_blank" rel="noopener">${coord(f)}</a>` : f.gps === 'cerco' ? 'Cerco la posizione…' : 'Posizione non disponibile');
const opz = (l, v, vuota) => (vuota ? `<option value="">${vuota}</option>` : '') + l.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('');

// piede = pulsanti sempre visibili in basso; strumento = schermata intera senza scorrere (planimetria)
function mostraFoglio(html, piede = '', strumento = false) {
  const d = $('#foglio'); d.innerHTML = `<div class="fg${strumento ? ' strumento' : ''}" tabindex="-1" autofocus>${html}${piede ? `<div class="piede">${piede}</div>` : ''}</div>`; if (!d.open) d.showModal(); d.scrollTop = 0;
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) document.activeElement.blur(); // la tastiera si apre solo toccando un campo
}
function schedaFoto(f) {
  const n = foto.indexOf(f) + 1;
  mostraFoglio(`<img src="${f.url}" alt="Foto ${n}">
    <p class="prove" id="prove" data-id="${f.id}">${prove(f)}</p>
    <label for="fd">Descrizione della foto ${n}</label>
    <textarea id="fd" data-f="desc" placeholder="Cosa si vede? Tocca il microfono sulla tastiera per dettare.">${esc(f.desc)}</textarea>
    <label for="fcat">Tipo di foto</label><select id="fcat" data-f="cat">${opz(CATEGORIE, f.cat, 'Scegli il tipo')}</select>
    <label for="${nomiAmbienti().length ? 'fzs' : 'fz'}">Zona o ambiente</label>${nomiAmbienti().length ? `<select id="fzs">${opz(nomiAmbienti(), f.zona, 'Scegli un ambiente della planimetria')}</select><p class="nota" style="margin:6px 0 4px">oppure scrivi:</p>` : ''}<input id="fz" data-f="zona" value="${esc(f.zona)}" list="zone" placeholder="Es. piano terra, bagno, facciata nord">
    <datalist id="zone">${[...new Set([...nomiAmbienti(), ...foto.map(x => x.zona)].filter(Boolean))].map(z => `<option value="${esc(z)}">`).join('')}</datalist>
    ${cur.piante.length ? `<button class="btn" data-a="cono">${f.cono ? 'Punto di ripresa segnato: modifica' : 'Segna sulla planimetria da dove l’hai scattata'}</button>` : ''}
    <div id="crit" ${/Criticità|Sicurezza/.test(f.cat) ? '' : 'hidden'}><label for="fc">Cosa va fatto</label><input id="fc" data-f="cosa" value="${esc(f.cosa)}" placeholder="Finisce tra le prescrizioni del verbale">
    <div class="due"><div><label for="fi">Chi</label><input id="fi" data-f="chi" value="${esc(f.chi)}"></div><div><label for="fe">Entro</label><input id="fe" type="date" data-f="entro" value="${esc(f.entro)}"></div></div></div>
    <button class="link via" data-a="via">Elimina questa foto</button>`,
    `<button class="btn" data-a="altra">${I.cam} Un’altra</button><button class="btn pieno" data-a="fine">Salva e chiudi</button>`);
  const d = $('#foglio .fg'); let t;
  const segna = () => { salva(); clearTimeout(t); t = setTimeout(() => salvaFoto(f), 300); };
  d.oninput = e => {
    const k = e.target.dataset.f;
    if (e.target.id === 'fzs') { f.zona = e.target.value; $('#fz').value = f.zona; return segna(); }
    if (k) { f[k] = e.target.value; segna(); }
    if (k === 'cat') $('#crit').hidden = !/Criticità|Sicurezza/.test(f.cat);
    if (k === 'zona' && $('#fzs')) $('#fzs').value = nomiAmbienti().includes(f.zona) ? f.zona : '';
  };
  d.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a === 'cono') { clearTimeout(t); await salvaFoto(f); return schedaCono(f); }
    if (b.dataset.a === 'altra') $('#scatta').click(); // prima di ogni attesa: iPhone lo richiede
    if (b.dataset.a === 'via') {
      if (!confirm('Elimino questa foto? Non si può recuperare.')) return;
      clearTimeout(t); await dbo('foto', 'readwrite', o => o.delete(f.id)); foto.splice(foto.indexOf(f), 1); URL.revokeObjectURL(f.url); salva();
    } else { clearTimeout(t); await salvaFoto(f); }
    if (b.dataset.a !== 'altra') { $('#foglio').close(); disegna(true); }
  };
}
$('#foglio').addEventListener('close', () => { $('#foglio').innerHTML = ''; disegna(true); });

// Copia della foto con data, ora e coordinate scritte sopra
async function timbrata(f, max) {
  const im = await carica(f.url), k = Math.min(1, max / Math.max(f.w, f.h)), c = suTela(f.w * k, f.h * k), x = c.getContext('2d');
  x.drawImage(im, 0, 0, c.width, c.height);
  const riga = [f.ts ? quando(f.ts) : 'Data non disponibile', f.lat != null ? coord(f) : 'Posizione non disponibile'];
  let p = Math.max(12, Math.min(c.width, c.height) / 30); x.font = `bold ${p}px Helvetica, Arial, sans-serif`;
  const lar = Math.max(...riga.map(r => x.measureText(r).width)), sp = c.width * .94; if (lar > sp) { p *= sp / lar; x.font = `bold ${p}px Helvetica, Arial, sans-serif`; }
  x.fillStyle = '#000a'; x.fillRect(0, c.height - p * 3.1, c.width, p * 3.1);
  x.fillStyle = '#fff'; riga.forEach((r, i) => x.fillText(r, p * .7, c.height - p * (1.85 - i * 1.25)));
  const b = await jpeg(c, .82); return { blob: b, bytes: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height };
}
async function comeJpeg(src) {
  const im = await carica(src), c = suTela(im.naturalWidth, im.naturalHeight), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0);
  return { bytes: new Uint8Array(await (await jpeg(c, .93)).arrayBuffer()), w: c.width, h: c.height };
}

/* ---------- Planimetria con ambienti disegnati a dito ---------- */
const nomiAmbienti = () => [...new Set((cur?.piante || []).flatMap(p => p.zone.map(z => z.nome)).filter(Boolean))];
const immaginiPianta = new Map();
function immaginePianta(p) { let i = immaginiPianta.get(p.id); if (!i || i.src !== p.img) { i = carica(p.img); i.src = p.img; immaginiPianta.set(p.id, i); } return i; }
function areaPol(pt) { let a = 0; for (let i = 0, j = pt.length - 1; i < pt.length; j = i++) a += pt[j][0] * pt[i][1] - pt[i][0] * pt[j][1]; return a / 2; }
function centro(pt) {
  const a = areaPol(pt); if (Math.abs(a) < 1) return pt.reduce((s, q) => [s[0] + q[0] / pt.length, s[1] + q[1] / pt.length], [0, 0]);
  let cx = 0, cy = 0; for (let i = 0, j = pt.length - 1; i < pt.length; j = i++) { const k = pt[j][0] * pt[i][1] - pt[i][0] * pt[j][1]; cx += (pt[j][0] + pt[i][0]) * k; cy += (pt[j][1] + pt[i][1]) * k; }
  return [cx / (6 * a), cy / (6 * a)];
}
function dentro(q, pt) { let d = false; for (let i = 0, j = pt.length - 1; i < pt.length; j = i++) if ((pt[i][1] > q[1]) !== (pt[j][1] > q[1]) && q[0] < (pt[j][0] - pt[i][0]) * (q[1] - pt[i][1]) / (pt[j][1] - pt[i][1]) + pt[i][0]) d = !d; return d; }
// Disegna planimetria + ambienti su una tela; k = scala rispetto all'immagine salvata
async function rendiPianta(c, p, k, o) { disegnaPianta(c, await immaginePianta(p), p, k, o); }
const BLU = '#2F5D6B', ROSSO = '#B03A2E';
// Grafica leggera: campiture molto trasparenti, linee sottili, coni visivi numerati come le foto
function disegnaPianta(c, im, p, k, o = {}) {
  const x = c.getContext('2d'), L = Math.max(p.w, p.h) * k, sottile = Math.max(1, L / 1100);
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
  x.lineJoin = x.lineCap = 'round';
  const campo = (traccia, col, forte) => { x.beginPath(); traccia(); x.closePath(); x.globalAlpha = forte ? .22 : .1; x.fillStyle = col; x.fill(); x.globalAlpha = .85; x.lineWidth = sottile; x.strokeStyle = col; x.stroke(); x.globalAlpha = 1; };
  if (!o.verbale) for (const z of p.zone) campo(() => z.pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * k, b * k)), z.colore, z === o.sel);
  if (o.rett) { const [a, b, e, f] = o.rett; campo(() => x.rect(a, b, e - a, f - b), COLORI[p.zone.length % COLORI.length], true); }
  const fs = Math.max(9, L / 80); x.font = `500 ${fs}px Helvetica, Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  {
    const fe = Math.max(10, L / (o.verbale ? 56 : 40)); x.font = `500 ${fe}px Helvetica, Arial, sans-serif`;
    for (const z of p.zone) {
      if (!z.nome) continue; const [a, b] = centro(z.pts), xs = z.pts.map(q => q[0]), lz = (Math.max(...xs) - Math.min(...xs)) * k * .92;
      let f = fe; x.font = `500 ${f}px Helvetica, Arial, sans-serif`; const t0 = x.measureText(z.nome).width + f * .9;
      if (t0 > lz) { f = Math.max(6, f * lz / t0); x.font = `500 ${f}px Helvetica, Arial, sans-serif`; } // il nome sta dentro il suo ambiente
      const w = x.measureText(z.nome).width + f * .9, h = f * 1.6;
      x.fillStyle = '#E4EACB'; x.fillRect(a * k - w / 2, b * k - h / 2, w, h); x.lineWidth = sottile; x.strokeStyle = '#708030'; x.strokeRect(a * k - w / 2, b * k - h / 2, w, h);
      x.fillStyle = '#2B2018'; x.fillText(z.nome, a * k, b * k + f * .05);
    }
  }
  const R = L / 13, ap = Math.PI / 6, rc = Math.max(7, L / 95);
  foto.forEach((g, i) => {
    const q = g.id === o.fid ? o.cono : g.cono; if (!q || q.pianta !== p.id) return;
    const col = g.id === o.fid ? ROSSO : BLU, cx = q.x * k, cy = q.y * k;
    x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R, q.ang - ap, q.ang + ap); x.closePath();
    x.globalAlpha = .16; x.fillStyle = col; x.fill(); x.globalAlpha = .8; x.lineWidth = sottile; x.strokeStyle = col; x.stroke(); x.globalAlpha = 1;
    x.beginPath(); x.arc(cx, cy, rc, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = sottile * 1.2; x.strokeStyle = col; x.stroke();
    x.font = `600 ${rc * 1.05}px Helvetica, Arial, sans-serif`; x.fillStyle = col; x.fillText(String(i + 1), cx, cy + rc * .05);
  });
  x.textAlign = 'start'; x.textBaseline = 'alphabetic';
}
async function piantaJpeg(p, max) {
  const k = Math.min(1, max / Math.max(p.w, p.h)), c = suTela(p.w * k, p.h * k); await rendiPianta(c, p, k, { verbale: true });
  return { bytes: new Uint8Array(await (await jpeg(c, .88)).arrayBuffer()), w: c.width, h: c.height };
}
function anteprime() {
  document.querySelectorAll('canvas[data-anteprima]').forEach(c => { const p = cur.piante[c.dataset.anteprima], k = Math.min(1, 900 / Math.max(p.w, p.h)); c.width = Math.round(p.w * k); c.height = Math.round(p.h * k); rendiPianta(c, p, k).catch(console.error); });
}
// Adatta la planimetria allo spazio libero della schermata (si ricalcola se lo spazio cambia)
function adatta(c, p, zm) {
  const area = c.closest('.area'), fai = () => { const s = Math.min(area.clientWidth / p.w, area.clientHeight / p.h); if (!(s > 0)) return; c.style.width = p.w * s + 'px'; c.style.height = p.h * s + 'px'; zm.adatta(); };
  fai(); const o = new ResizeObserver(fai); o.observe(area); $('#foglio').addEventListener('close', () => o.disconnect(), { once: true });
}
async function pdfPagine(file, { max = 2200, limite = 10, ogni } = {}) {
  const pdfjs = await import('./pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs/pdf.worker.min.mjs', location.href).href;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), wasmUrl: new URL('pdfjs/wasm/', location.href).href }), doc = await task.promise, out = [];
  try {
    for (let i = 1; i <= Math.min(doc.numPages, limite); i++) {
      const pg = await doc.getPage(i), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: max / Math.max(v1.width, v1.height) });
      const c = suTela(vp.width, vp.height), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      await pg.render({ canvas: c, canvasContext: x, viewport: vp }).promise; if (ogni) await ogni(c, i, doc.numPages); else out.push(c);
    }
  } finally { task.destroy(); }
  return out;
}
async function immagineTela(file) {
  const u = URL.createObjectURL(file);
  try {
    const im = await carica(u), k = Math.min(1, 2200 / Math.max(im.naturalWidth, im.naturalHeight)), c = suTela(im.naturalWidth * k, im.naturalHeight * k), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return [c];
  } finally { URL.revokeObjectURL(u); }
}
function sceltaPianta() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*,application/pdf,.pdf';
  i.onchange = async () => {
    const file = i.files[0]; if (!file || !cur) return; const s = cur, pdf = /pdf/i.test(file.type) || /\.pdf$/i.test(file.name);
    try {
      if (pdf) avvisa('Apro il PDF…');
      const tele = pdf ? await pdfPagine(file) : await immagineTela(file), nuove = [];
      for (const [n, c] of tele.entries()) {
        const base = s.piante.length ? `Planimetria ${s.piante.length + 1}` : 'Planimetria';
        nuove.push({ id: nid(), nome: tele.length > 1 ? `Planimetria pag. ${n + 1}` : base, img: c.toDataURL('image/jpeg', .9), w: c.width, h: c.height, zone: [] });
      }
      s.piante.push(...nuove); salva();
      if (tele.length > 1) avvisa(`Il PDF ha ${tele.length} pagine: le ho caricate tutte. Elimina quelle che non servono.`);
      if (cur === s) { disegna(true); schedaPianta(nuove[0]); }
    } catch (e) { console.error(e); avvisa(pdf ? 'Non riesco ad aprire questo PDF. Prova con uno screenshot della pagina.' : 'Non riesco ad aprire questa immagine.'); }
  };
  i.click();
}
// Zoom a due dita (o rotellina) sulla planimetria; un dito solo disegna
function zoomabile(c, h) {
  const box = c.parentElement, dita = new Map(); let s = 1, tx = 0, ty = 0, pinza = null, fermo = false;
  const applica = () => {
    s = Math.max(1, Math.min(10, s)); const w = c.offsetWidth, hh = c.offsetHeight;
    tx = Math.min(0, Math.max(w - w * s, tx)); ty = Math.min(0, Math.max(hh - hh * s, ty));
    c.style.transform = `translate(${tx}px,${ty}px) scale(${s})`; box.classList.toggle('zoomata', s > 1.01);
  };
  const scala = (ns, mx, my) => { const r = box.getBoundingClientRect(), px = (mx - r.left - tx) / s, py = (my - r.top - ty) / s; s = ns; s = Math.max(1, Math.min(10, s)); tx = mx - r.left - px * s; ty = my - r.top - py * s; applica(); };
  const misura = () => { const [a, b] = [...dita.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; };
  c.onpointerdown = e => {
    dita.set(e.pointerId, [e.clientX, e.clientY]); try { c.setPointerCapture(e.pointerId); } catch (_) { }
    if (dita.size === 2) { h.annulla(); fermo = true; const q = misura(); pinza = { ...q, s0: s, tx0: tx, ty0: ty }; return; }
    if (dita.size === 1 && !fermo) h.giu(e);
  };
  c.onpointermove = e => {
    if (!dita.has(e.pointerId)) return; dita.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinza && dita.size >= 2) {
      const q = misura(), r = box.getBoundingClientRect(), px = (pinza.m[0] - r.left - pinza.tx0) / pinza.s0, py = (pinza.m[1] - r.top - pinza.ty0) / pinza.s0;
      s = Math.max(1, Math.min(10, pinza.s0 * q.d / pinza.d)); tx = q.m[0] - r.left - px * s; ty = q.m[1] - r.top - py * s; applica();
    } else if (!fermo) h.muovi(e);
  };
  c.onpointerup = c.onpointercancel = e => {
    if (!dita.delete(e.pointerId)) return;
    if (pinza) { if (dita.size < 2) pinza = null; }
    else if (!fermo) h.su(e);
    if (!dita.size) fermo = false;
  };
  c.onwheel = e => { e.preventDefault(); scala(s * Math.exp(-e.deltaY / 300), e.clientX, e.clientY); };
  return { scala: () => s, adatta: () => { s = 1; tx = ty = 0; applica(); } };
}
function schedaCono(f) {
  const n = foto.indexOf(f) + 1; let p = cur.piante.find(q => q.id === f.cono?.pianta) || cur.piante[0], tmp = f.cono ? { ...f.cono } : null, im = null, giu = null;
  const html = () => `<div class="testa-str"><img src="${f.url}" alt="Foto ${n}"><div><b>Da dove hai scattato la foto ${n}?</b><span>Tocca il punto in cui eri e trascina verso dove guardavi. Due dita per ingrandire.</span></div></div>
    ${cur.piante.length > 1 ? `<select id="pps" aria-label="Planimetria">${cur.piante.map(q => `<option value="${q.id}"${q === p ? ' selected' : ''}>${esc(q.nome)}</option>`).join('')}</select>` : ''}
    <div class="area"><div class="zoom"><canvas class="pianta" width="${p.w}" height="${p.h}" aria-label="Planimetria: segna il punto di ripresa"></canvas></div></div>`;
  const piede = () => `<button class="btn" data-a="no">Annulla</button>${f.cono ? '<button class="btn" data-a="togli">Togli</button>' : ''}<button class="btn pieno" data-a="ok">Fatto</button>`;
  const monta = () => {
    mostraFoglio(html(), piede(), true);
    const c = $('canvas.pianta'), L = Math.max(p.w, p.h), ridisegna = () => im && disegnaPianta(c, im, p, 1, { fid: f.id, cono: tmp });
    im = null; immaginePianta(p).then(i => { im = i; ridisegna(); }, console.error);
    const pt = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * p.w / r.width, (e.clientY - r.top) * p.h / r.height]; };
    let prima = null;
    const zm = zoomabile(c, {
      giu: e => { const [a, b] = pt(e); prima = tmp; giu = [a, b]; tmp = { pianta: p.id, x: Math.round(a), y: Math.round(b), ang: tmp?.pianta === p.id ? tmp.ang : -Math.PI / 2 }; ridisegna(); },
      muovi: e => { if (!giu) return; const [a, b] = pt(e); if (Math.hypot(a - giu[0], b - giu[1]) > L / (80 * zm.scala())) { tmp.ang = Math.atan2(b - giu[1], a - giu[0]); ridisegna(); } },
      su: () => giu = null,
      annulla: () => { if (giu) { tmp = prima; giu = null; ridisegna(); } }
    });
    adatta(c, p, zm);
    $('#foglio .fg').onchange = e => { if (e.target.id === 'pps') { p = cur.piante.find(q => q.id === e.target.value); if (tmp?.pianta !== p.id) tmp = null; monta(); } };
    $('#foglio .fg').onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      const a = b.dataset.a; if (!a) return;
      if (a === 'ok') { if (!tmp) return avvisa('Tocca sulla planimetria il punto da cui hai scattato.'); f.cono = tmp; }
      if (a === 'togli') f.cono = null;
      if (a !== 'no') { salva(); await salvaFoto(f); }
      schedaFoto(f);
    };
  };
  monta();
}
function schedaPianta(p) {
  mostraFoglio(`<div class="testa-str"><div><b>Disegna gli ambienti</b><span>Trascina il dito sulla stanza: ti chiedo il nome. Tocca un ambiente per rinominarlo. Due dita per ingrandire.</span></div></div>
    <div class="area"><div class="zoom"><canvas class="pianta" width="${p.w}" height="${p.h}" aria-label="Planimetria: disegna gli ambienti col dito"></canvas></div></div>
    <div class="ambiente" id="amb" hidden><div class="due"><select id="asel" aria-label="Che ambiente è?">${opz(AMBIENTI, '', 'Che ambiente è?')}</select><input id="an" autocapitalize="sentences" placeholder="o scrivi il nome" aria-label="Nome dell’ambiente"></div>
      <div class="due"><button class="btn" data-a="viaamb">Togli</button><button class="btn pieno" data-a="okamb">Conferma</button></div></div>`,
    `<button class="btn" data-a="annulla">Annulla l’ultimo</button><button class="btn pieno" data-a="fatto">Fatto</button>`, true);
  const c = $('canvas.pianta'), x = c.getContext('2d'), amb = $('#amb'), an = $('#an'), L = Math.max(p.w, p.h);
  let tratto = null, aperta = null, nuova = false, im = null;
  const ridisegna = rett => im && disegnaPianta(c, im, p, 1, { sel: aperta, rett });
  immaginePianta(p).then(i => { im = i; ridisegna(); }, console.error);
  const pt = e => { const r = c.getBoundingClientRect(); return [Math.max(0, Math.min(p.w, (e.clientX - r.left) * p.w / r.width)), Math.max(0, Math.min(p.h, (e.clientY - r.top) * p.h / r.height))]; };
  const unico = n => { const usati = new Set(p.zone.filter(z => z !== aperta).map(z => z.nome.toLowerCase())); if (!usati.has(n.toLowerCase())) return n; let i = 2; while (usati.has(`${n} ${i}`.toLowerCase())) i++; return `${n} ${i}`; };
  const chiedi = (z, n) => { aperta = z; nuova = n; an.value = z.nome; $('#asel').value = ''; amb.hidden = false; $('#foglio .piede').hidden = true; ridisegna(); };
  const chiudiNome = () => { aperta = null; amb.hidden = true; $('#foglio .piede').hidden = false; an.blur(); ridisegna(); };
  const conferma = nome => { aperta.nome = unico((nome ?? an.value).trim() || `Ambiente ${p.zone.indexOf(aperta) + 1}`); salva(); chiudiNome(); };
  const rettangolo = t => [Math.min(t[0][0], t[1][0]), Math.min(t[0][1], t[1][1]), Math.max(t[0][0], t[1][0]), Math.max(t[0][1], t[1][1])];
  const zm = zoomabile(c, {
    giu: e => { if (aperta) return avvisa('Prima dai un nome all’ambiente appena segnato.'); const q = pt(e); tratto = [q, q]; },
    muovi: e => { if (!tratto) return; tratto[1] = pt(e); ridisegna(rettangolo(tratto)); },
    annulla: () => { if (tratto) { tratto = null; ridisegna(); } },
    su: e => {
      const t = tratto; tratto = null; if (!t) return;
      const [a, b, f, g] = rettangolo(t), k = zm.scala(), min = L / (40 * k), tocco = L / (60 * k);
      if (f - a < min || g - b < min) {
        const z = (f - a < tocco && g - b < tocco) && [...p.zone].reverse().find(z => dentro(t[0], z.pts));
        if (z && e.type === 'pointerup') chiedi(z, false); else { if (f - a > tocco || g - b > tocco) avvisa('Rettangolo troppo stretto: trascina da un angolo all’altro della stanza.'); ridisegna(); }
        return;
      }
      const z = { id: nid(), nome: '', colore: COLORI[p.zone.length % COLORI.length], pts: [[a, b], [f, b], [f, g], [a, g]].map(q => q.map(Math.round)) };
      p.zone.push(z); salva(); chiedi(z, true);
    }
  });
  adatta(c, p, zm);
  const d = $('#foglio .fg');
  d.oninput = e => { if (e.target.id === 'pnome') { p.nome = e.target.value; salva(); } };
  d.onchange = e => { if (e.target.id === 'asel' && e.target.value && aperta) conferma(e.target.value); };
  an.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); conferma(); } };
  d.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'okamb') return conferma();
    if (a === 'viaamb') { if (!nuova && !confirm(`Tolgo «${aperta.nome}»?`)) return; p.zone.splice(p.zone.indexOf(aperta), 1); salva(); return chiudiNome(); }
    if (a === 'annulla') { if (aperta) return avvisa('Prima conferma o togli l’ambiente aperto.'); if (!p.zone.length) return avvisa('Non ci sono ambienti da annullare.'); p.zone.pop(); salva(); return ridisegna(); }
    if (a === 'via') { if (!confirm('Elimino questa planimetria con i suoi ambienti?')) return; cur.piante.splice(cur.piante.indexOf(p), 1); salva(); }
    if (a === 'fatto' && aperta) conferma();
    if (!p.nome.trim()) { p.nome = 'Planimetria'; salva(); }
    $('#foglio').close();
  };
}

/* ---------- Schermate ---------- */
const campo = (k, et, o = {}) => `<div><label for="c-${k}">${et}</label><input id="c-${k}" data-k="${k}" type="${o.type || 'text'}" value="${esc(cur[k])}" placeholder="${o.ph || ''}" ${o.extra || ''}></div>`;
const area = (k, et, ph) => `<label for="c-${k}">${et}</label><textarea id="c-${k}" data-k="${k}" placeholder="${ph}">${esc(cur[k])}</textarea>`;
const scelte = (k, l) => `<div class="chips">${l.map(x => `<button data-scegli="${k}" data-v="${esc(x)}" class="${cur[k] === x ? 'si' : ''}">${esc(x)}</button>`).join('')}</div>`;

const VISTE = [
  () => `<h2>Intestazione del verbale</h2><p class="guida">Per chi fai questo sopralluogo?</p><div class="chips">${Object.entries(STUDI).map(([k, s]) => `<button data-scegli="studio" data-v="${k}" class="${cur.studio === k ? 'si' : ''}">${s.nome}</button>`).join('')}</div>
    <h2 style="margin-top:28px">Dove sei?</h2><p class="guida">Premi il pulsante: trovo io la posizione del cantiere.</p>
    <button class="btn pieno" data-a="gps">${I.pin}<span> ${cur.pos ? 'Aggiorna la posizione' : 'Trova dove sono'}</span></button>
    ${cur.pos ? `<p class="nota">Posizione salvata: <a href="${mappa(cur.pos)}" target="_blank" rel="noopener">${coord(cur.pos)}</a></p>` : '<p class="nota">Per ricavare l’indirizzo, le coordinate vengono inviate al servizio mappe OpenStreetMap.</p>'}
    ${campo('indirizzo', 'Indirizzo')}${campo('cantiere', 'Nome del cantiere', { ph: 'Es. Ristrutturazione Rossi' })}
    <div><label for="c-tipo">Tipo di sopralluogo</label><select id="c-tipo" data-k="tipo">${opz(TIPI, cur.tipo, 'Scegli il tipo')}</select></div>
    <div class="due">${campo('data', 'Data', { type: 'date' })}${campo('inizio', 'Ora inizio', { type: 'time' })}</div>
    <h3>Dati della pratica</h3>${campo('committente', 'Committente')}${campo('impresa', 'Impresa esecutrice')}${campo('pratica', 'Titolo edilizio o pratica', { ph: 'Es. CILA prot. 1234/2026' })}
`,

  () => `<h2>Chi è presente?</h2><p class="guida">Aggiungi tutte le persone: alla fine potranno firmare sullo schermo.</p>
    <button class="btn pieno" data-a="persona">Aggiungi una persona</button>
    <ul class="lista">${cur.presenti.map((p, i) => `<li><button class="apri" data-persona="${i}"><b>${esc(p.nome || 'Senza nome')}</b><small>${esc([p.ruolo, p.ditta].filter(Boolean).join(' · ') || 'Ruolo da indicare')}</small></button></li>`).join('')}</ul>
    <div id="rubrica"></div>`,

  () => `<h2>Planimetria</h2><p class="guida">Carica la planimetria catastale (PDF o immagine) e trascina il dito sopra ogni ambiente per segnarlo con un rettangolo: ti chiedo subito il nome. Facoltativo.</p>
    <button class="btn pieno" data-a="pianta">${cur.piante.length ? 'Aggiungi un’altra planimetria' : 'Carica la planimetria'}</button>
    ${cur.piante.length ? cur.piante.map((p, i) => `<div class="pianta-sch"><button class="apri" data-pianta="${i}"><canvas data-anteprima="${i}" aria-label="${esc(p.nome)}"></canvas><b>${esc(p.nome)}</b><small>${p.zone.length ? p.zone.map(z => esc(z.nome)).join(' · ') : 'Nessun ambiente: tocca per disegnarli'}</small></button><label for="pn${i}">Nome della planimetria</label><input id="pn${i}" data-pn="${i}" value="${esc(p.nome)}" placeholder="Es. Piano terra"><button class="link via" data-pdel="${i}">Elimina questa planimetria</button></div>`).join('') : '<p class="nota">Dopo, nel passo Foto, potrai segnare su questa planimetria da dove hai scattato ogni foto.</p>'}`,

  () => `<h2>Fotografa il cantiere</h2><p class="guida">Dopo ogni scatto scrivi o detta subito la descrizione. Data e posizione si salvano da sole.</p>
    <button class="btn pieno" data-a="scatta">${I.cam} Scatta una foto</button><button class="btn" data-a="libreria">Prendi dalla libreria dell’iPhone</button>
    ${foto.length ? `<div class="foto">${foto.map((f, i) => `<button data-foto="${f.id}"><img src="${f.url}" alt=""><span><b>Foto ${i + 1}</b>${f.cat ? ' · ' + esc(f.cat) : ''}<br>${f.desc ? esc(f.desc.slice(0, 70)) + (f.desc.length > 70 ? '…' : '') : '<em>Manca la descrizione</em>'}</span></button>`).join('')}</div>` : '<p class="vuoto" style="margin-top:18px">Ancora nessuna foto. Inizia da una vista generale, poi passa ai dettagli.</p>'}`,

  () => `<h2>Cosa hai verificato?</h2><p class="guida">Facoltativo: nel verbale compaiono solo le voci a cui rispondi.</p>
    ${Object.entries(VERIFICHE).map(([g, l]) => `<h3>${g}</h3>${l.map(v => { const r = cur.verifiche[v] || {}; return `<div class="verifica">${v}<div class="tre">${[['ok', 'Sì'], ['no', 'No'], ['na', 'Non serve']].map(([k, t]) => `<button data-ver="${esc(v)}" data-e="${k}" class="${r.e === k ? k : ''}" aria-pressed="${r.e === k}">${t}</button>`).join('')}</div>${r.e === 'no' ? `<input data-vernota="${esc(v)}" value="${esc(r.nota)}" placeholder="Cosa non va?" aria-label="Cosa non va: ${esc(v)}">` : ''}</div>`; }).join('')}`).join('')}`,

  () => `<h2>Note e prescrizioni</h2><p class="guida">Puoi dettare con il microfono della tastiera.</p>
    ${area('lavori', 'Lavori in corso e avanzamento', 'Es. massetto completato al piano primo, impianto elettrico al 60%')}
    ${area('note', 'Osservazioni e dichiarazioni dei presenti', 'Cosa è emerso, cosa è stato detto o concordato')}
    <h3>Cose da fare</h3><p class="nota">Quelle scritte nelle foto si aggiungono da sole.</p>
    <ul class="lista">${cur.azioni.map((a, i) => `<li><button class="apri" data-azione="${i}"><b>${esc(a.cosa || 'Da completare')}</b><small>${esc([a.chi, a.entro && 'entro il ' + dataIt(a.entro), a.prec && 'dalla visita del ' + dataIt(a.prec), a.fatto && 'RISOLTA'].filter(Boolean).join(' · '))}</small></button></li>`).join('')}
    ${foto.map((f, i) => f.cosa && /Criticità|Sicurezza/.test(f.cat) ? `<li><button class="apri" data-foto="${f.id}"><b>${esc(f.cosa)}</b><small>Foto ${i + 1}${f.entro ? ' · entro il ' + dataIt(f.entro) : ''}</small></button></li>` : '').join('')}</ul>
    <button class="btn" data-a="azione">Aggiungi una cosa da fare</button>
    <div class="due">${campo('prossimo', 'Prossima visita', { type: 'date' })}${campo('fine', 'Ora fine', { type: 'time' })}</div>
    ${area('riservate', 'Note riservate', 'Solo per te: non compaiono nel verbale')}`,

  () => `<h2>Firme</h2><p class="guida">Passa il telefono a ogni persona. Chi non firma qui avrà uno spazio vuoto nel verbale.</p>
    <ul class="lista">${cur.presenti.map((p, i) => `<li><b>${esc(p.nome || 'Senza nome')}</b><small>${esc(p.ruolo)}${p.firma ? ' · firmato il ' + quando(p.firma.ts) : ''}</small>${p.firma ? `<img src="${p.firma.img}" alt="Firma" style="height:64px;display:block;margin-top:6px">` : ''}<button class="btn" data-firma="${i}">${p.firma ? 'Rifai la firma' : 'Firma'}</button></li>`).join('')}</ul>`,

  () => {
    const m = mancanze();
    return `<h2>Crea il verbale</h2><p class="guida">${esc(cur.cantiere || cur.indirizzo || 'Cantiere')} · ${foto.length} foto · ${cur.presenti.length} presenti</p>
    ${m.length ? `<h3>Da controllare</h3><ul class="lista">${m.map(([t, p]) => `<li><button class="apri" data-vai="${p}">${esc(t)}</button></li>`).join('')}</ul>` : '<p class="prove">È tutto compilato.</p>'}
    ${pronti ? `<h3>Verbale pronto</h3><button class="btn pieno" data-a="anteprima">Guarda l’anteprima del PDF</button><button class="btn" data-inv="pdf">Invia o salva il PDF</button><button class="btn" data-inv="docx">Invia o salva il Word</button>${foto.length ? '<button class="btn" data-inv="foto">Salva le foto con data e luogo</button>' : ''}<p class="nota">Nel menu dell’iPhone scegli Mail, WhatsApp, «Salva su File» o Google Drive.</p>` : `<button class="btn pieno" data-a="crea">Crea PDF e Word</button>`}`;
  }
];
function mancanze() {
  const m = [], senza = foto.filter(f => !f.desc.trim()).length, nogps = foto.filter(f => f.lat == null).length, firme = cur.presenti.filter(p => p.firma);
  if (!cur.cantiere) m.push(['Manca il nome del cantiere', 0]);
  if (!cur.indirizzo) m.push(['Manca l’indirizzo', 0]);
  if (!cur.tipo) m.push(['Manca il tipo di sopralluogo', 0]);
  if (!foto.length) m.push(['Nessuna foto', 3]);
  if (senza) m.push([`Foto senza descrizione: ${senza}`, 3]);
  if (nogps) m.push([`Foto senza posizione: ${nogps}`, 3]);
  if (!cur.fine) m.push(['Manca l’ora di fine', 5]);
  if (firme.length < cur.presenti.length) m.push([`Firme mancanti: ${cur.presenti.length - firme.length}`, 6]);
  if (firme.some(p => p.firma.ts < cur.mod)) m.push(['Hai modificato i dati dopo le firme: valuta se farlo rifirmare', 6]);
  return m;
}

async function disegna(fermo) {
  const y = scrollY, t = $('#testa'), v = $('#vista'), b = $('#barra');
  b.hidden = !cur; t.className = cur ? '' : 'home';
  if (!cur) {
    const l = (await dbo('sop', 'readonly', s => s.getAll())).sort((a, b) => b.mod - a.mod);
    if (cur) return;
    t.innerHTML = '<div style="max-width:680px;margin:auto"><img class="logo" src="img/casa.png" alt=""><h1>Sopralluoghi</h1><p>Ti guido passo passo, dalla posizione del cantiere al verbale firmato.</p></div>';
    v.innerHTML = `<button class="btn pieno" data-a="nuovo" style="margin-top:0">Inizia un nuovo sopralluogo</button><h3>I tuoi sopralluoghi</h3>` +
      (l.length ? `<ul class="lista">${l.map(s => `<li><button class="apri" data-apri="${s.id}"><b>${esc(s.cantiere || s.indirizzo || 'Senza nome')}</b><small>${dataIt(s.data)}${s.tipo ? ' · ' + esc(s.tipo) : ''} · arrivato a: ${PASSI[s.passo]}</small></button><div class="az"><button class="link" data-copia="${s.id}">Nuova visita</button>${s.pos || s.indirizzo ? `<a class="link" style="line-height:44px" target="_blank" rel="noopener" href="https://maps.apple.com/?daddr=${s.pos ? s.pos.lat + ',' + s.pos.lon : encodeURIComponent(s.indirizzo)}">Portami lì</a>` : ''}<button class="link via" data-elimina="${s.id}">Elimina</button></div></li>`).join('')}</ul>` : '<p class="vuoto">Qui troverai i sopralluoghi salvati.</p>') +
      '<p class="nota">I sopralluoghi restano solo su questo telefono. A fine visita salva sempre PDF, Word e foto su Google Drive.</p>';
  } else {
    t.innerHTML = `<div class="cima"><button data-a="home">Chiudi</button><b>${cur.passo + 1} di ${PASSI.length} · ${PASSI[cur.passo]}</b></div><div class="passi">${PASSI.map((p, i) => `<button data-vai="${i}" aria-label="Vai a ${p}" class="${i === cur.passo ? 'ora' : i < cur.passo ? 'fatto' : ''}"></button>`).join('')}</div>`;
    v.innerHTML = VISTE[cur.passo]();
    b.innerHTML = `<button class="btn" data-a="indietro">${cur.passo ? 'Indietro' : 'Esci'}</button><button class="cam" data-a="scatta" aria-label="Scatta una foto">${I.cam}</button><button class="btn pieno" data-a="avanti">${cur.passo < PASSI.length - 1 ? 'Avanti' : 'Fine'}</button>`;
    if (cur.passo === 1) rubrica();
    if (cur.passo === 2) anteprime();
  }
  scrollTo(0, fermo ? y : 0);
}
async function rubrica() {
  const s = cur, visti = new Set(s.presenti.map(p => p.nome.trim().toLowerCase())), l = [];
  for (const x of await dbo('sop', 'readonly', o => o.getAll())) for (const { firma, ...p } of x.presenti) { const k = p.nome.trim().toLowerCase(); if (k && !visti.has(k)) { visti.add(k); l.push(p); } }
  const r = $('#rubrica'); if (!r || cur !== s || !l.length) return;
  r.innerHTML = `<label for="rub">Aggiungi una persona già incontrata</label><select id="rub"><option value="">Scegli dall’elenco</option>${l.slice(0, 40).map((p, i) => `<option value="${i}">${esc(p.nome)}${p.ruolo ? ' — ' + esc(p.ruolo) : ''}</option>`).join('')}</select>`;
  r.onchange = e => { if (e.target.value !== '') { s.presenti.push({ ...l[e.target.value] }); salva(); disegna(true); } };
}

/* ---------- Schede: persona, cosa da fare, firma ---------- */
function scheda(lista, i, titolo, html, vuoto) {
  const nuovo = i < 0, o = nuovo ? { ...vuoto } : { ...lista[i] };
  mostraFoglio(`<h2>${titolo}</h2>${html(o)}${nuovo ? '' : '<button class="link via" data-a="via">Elimina</button>'}`, '<button class="btn" data-a="no">Annulla</button><button class="btn pieno" data-a="ok">Salva</button>');
  const d = $('#foglio .fg');
  d.oninput = e => { const k = e.target.dataset.o; if (k) o[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; };
  d.onclick = e => {
    const a = e.target.closest('button')?.dataset.a; if (!a) return;
    if (a === 'ok') { if (!(o.nome ?? o.cosa).trim()) return avvisa(o.nome != null ? 'Scrivi il nome.' : 'Scrivi cosa va fatto.'); nuovo ? lista.push(o) : lista[i] = o; salva(); }
    if (a === 'via') { if (!confirm('Elimino?')) return; lista.splice(i, 1); salva(); }
    $('#foglio').close();
  };
}
const schedaPersona = i => scheda(cur.presenti, i, i < 0 ? 'Nuova persona' : 'Modifica persona', o => `<label for="pn">Nome e cognome</label><input id="pn" data-o="nome" autocapitalize="words" value="${esc(o.nome)}"><label for="pr">Ruolo</label><select id="pr" data-o="ruolo">${opz(RUOLI, o.ruolo, 'Scegli il ruolo')}</select><label for="pd">Impresa o ente</label><input id="pd" data-o="ditta" value="${esc(o.ditta)}"><label for="pt">Telefono</label><input id="pt" type="tel" data-o="tel" value="${esc(o.tel)}"><p class="nota">Il telefono resta nell’app: non compare nel verbale.</p>`, { nome: '', ruolo: '', ditta: '', tel: '' });
const schedaAzione = i => scheda(cur.azioni, i, 'Cosa va fatto', o => `<label for="ac">Descrizione</label><textarea id="ac" data-o="cosa">${esc(o.cosa)}</textarea><label for="ah">Chi se ne occupa</label><input id="ah" data-o="chi" value="${esc(o.chi)}" list="chi"><datalist id="chi">${cur.presenti.map(p => `<option value="${esc(p.nome)}">`).join('')}</datalist><label for="ae">Entro il</label><input id="ae" type="date" data-o="entro" value="${esc(o.entro)}"><label class="spunta"><input type="checkbox" data-o="fatto" ${o.fatto ? 'checked' : ''}> Risolta</label>`, { cosa: '', chi: '', entro: '', fatto: false });
function schedaFirma(p) {
  mostraFoglio(`<h2>Firma di ${esc(p.nome)}</h2><p class="guida">Firma con il dito nel riquadro.</p><canvas class="firma" width="900" height="360" aria-label="Riquadro per la firma"></canvas><button class="btn" data-a="pulisci">Cancella e riprova</button>`, '<button class="btn" data-a="no">Annulla</button><button class="btn pieno" data-a="ok">Conferma</button>');
  const c = $('canvas.firma'), x = c.getContext('2d'); let segni = 0, u = null;
  const pulisci = () => { x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 360); segni = 0; }; pulisci();
  x.lineWidth = 6; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#1b2a5c';
  const pt = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 900 / r.width, (e.clientY - r.top) * 360 / r.height]; };
  c.onpointerdown = e => { u = pt(e); try { c.setPointerCapture(e.pointerId); } catch (_) { } };
  c.onpointermove = e => { if (!u) return; const n = pt(e); x.beginPath(); x.moveTo(...u); x.lineTo(...n); x.stroke(); segni += Math.hypot(n[0] - u[0], n[1] - u[1]); u = n; };
  c.onpointerup = c.onpointercancel = () => u = null;
  $('#foglio .fg').onclick = e => {
    const a = e.target.closest('button')?.dataset.a; if (!a) return;
    if (a === 'pulisci') return pulisci();
    if (a === 'ok') { if (segni < 60) return avvisa('La firma è vuota.'); p.firma = { img: c.toDataURL('image/jpeg', .9), ts: Date.now() }; pronti = null; salva(false); }
    $('#foglio').close();
  };
}

/* ---------- Verbale ---------- */
async function crea(btn) {
  const s = cur, st = STUDI[s.studio]; btn.disabled = true;
  try {
    const b = [], pieni = r => r.filter(x => x[1]);
    b.push({ t: 'titolo', testo: 'Verbale di sopralluogo' });
    b.push({ t: 'p', testo: [s.cantiere, s.tipo].filter(Boolean).join(' — ') || 'Cantiere', b: 1 });
    b.push({ t: 'h', testo: 'Dati generali' }, { t: 'kv', righe: pieni([['Data', dataIt(s.data)], ['Orario', s.inizio && s.fine ? `dalle ${s.inizio} alle ${s.fine}` : s.inizio && `inizio ore ${s.inizio}`], ['Indirizzo', s.indirizzo], ['Coordinate', s.pos && coord(s.pos)], ['Committente', s.committente], ['Impresa esecutrice', s.impresa], ['Titolo edilizio', s.pratica], ['Redatto da', st.nome]]) });
    if (s.presenti.length) b.push({ t: 'h', testo: 'Persone presenti' }, { t: 'tab', testa: ['Nome', 'Ruolo', 'Impresa o ente'], largh: [36, 32, 32], righe: s.presenti.map(p => [p.nome, p.ruolo, p.ditta]) });
    if (s.lavori.trim()) b.push({ t: 'h', testo: 'Lavori in corso e avanzamento' }, { t: 'p', testo: s.lavori.trim() });
    const ver = Object.values(VERIFICHE).flat().filter(v => s.verifiche[v]?.e);
    if (ver.length) b.push({ t: 'h', testo: 'Verifiche eseguite' }, { t: 'tab', testa: ['Voce', 'Esito', 'Note'], largh: [44, 20, 36], righe: ver.map(v => [v, ESITI[s.verifiche[v].e], s.verifiche[v].e === 'no' ? s.verifiche[v].nota || '' : '']) });
    if (s.note.trim()) b.push({ t: 'h', testo: 'Osservazioni e dichiarazioni' }, { t: 'p', testo: s.note.trim() });
    const crit = f => f.cosa && /Criticità|Sicurezza/.test(f.cat);
    const az = [...s.azioni.map(a => [a.cosa + (a.prec ? ` (dalla visita del ${dataIt(a.prec)})` : ''), a.chi, a.fatto ? 'Risolta' : dataIt(a.entro)]), ...foto.flatMap((f, i) => crit(f) ? [[`${f.cosa} (foto ${i + 1})`, f.chi, dataIt(f.entro)]] : [])];
    if (az.length) b.push({ t: 'h', testo: 'Prescrizioni e azioni da svolgere' }, { t: 'tab', testa: ['Cosa', 'Chi', 'Entro'], largh: [58, 25, 17], righe: az });
    const piene = s.piante;
    if (piene.length) b.push({ t: 'h', testo: piene.length > 1 ? 'Planimetrie' : 'Planimetria' });
    for (const p of piene) {
      b.push({ t: 'pianta', img: await piantaJpeg(p, 1800), titolo: p.nome, righe: foto.some(f => f.cono?.pianta === p.id) ? ['I numeri nei coni visivi corrispondono ai numeri delle foto della documentazione fotografica.'] : [] });
    }
    if (foto.length) b.push({ t: 'h', testo: 'Documentazione fotografica' });
    for (const [i, f] of foto.entries()) {
      btn.textContent = `Preparo la foto ${i + 1} di ${foto.length}…`;
      b.push({ t: 'foto', img: await timbrata(f, 1300), titolo: `Foto ${i + 1}${f.cat ? ' — ' + f.cat : ''}`, righe: [f.zona && 'Zona: ' + f.zona, f.cono && s.piante.some(p => p.id === f.cono.pianta) && 'Punto di ripresa: ' + s.piante.find(p => p.id === f.cono.pianta).nome, f.ts ? 'Data: ' + quando(f.ts) : 'Data non presente nella foto', f.lat != null ? 'Posizione: ' + coord(f) : 'Posizione non disponibile'].filter(Boolean), testo: f.desc.trim(), rosso: crit(f) ? 'Da fare: ' + f.cosa : '' });
    }
    if (s.prossimo) b.push({ t: 'p', testo: `Prossima visita prevista: ${dataIt(s.prossimo)}`, b: 1 });
    b.push({ t: 'h', testo: 'Firme' });
    const el = []; for (const p of s.presenti) el.push({ nome: p.nome, sotto: [p.ruolo, p.firma && 'firmato il ' + quando(p.firma.ts)].filter(Boolean).join(' · '), img: p.firma && await comeJpeg(p.firma.img) });
    b.push({ t: 'firme', elenco: el });
    const stile = { colore: st.colore, piede: st.piede, logo: await comeJpeg(st.logo), corrente: `Verbale di sopralluogo — ${s.cantiere || s.indirizzo || ''} — ${dataIt(s.data)}` };
    const nome = `${s.data}_Verbale_${(s.cantiere || s.indirizzo || 'Cantiere').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 50)}`;
    const pdf = creaPdf(b, stile), docx = creaDocx(b, stile);
    pronti = { pdf: [new File([pdf], nome + '.pdf', { type: pdf.type })], docx: [new File([docx], nome + '.docx', { type: docx.type })], foto: [] };
    for (const [i, f] of foto.entries()) { btn.textContent = `Preparo le foto da salvare: ${i + 1} di ${foto.length}…`; pronti.foto.push(new File([(await timbrata(f, 2200)).blob], `${nome}_foto-${due(i + 1)}.jpg`, { type: 'image/jpeg' })); }
  } catch (e) { console.error(e); pronti = null; avvisa('Non sono riuscito a creare il verbale. I dati sono salvi: chiudi e riapri l’app, poi riprova.'); }
  if (cur === s) { disegna(true).then(() => pronti && $('[data-inv]').scrollIntoView({ block: 'center' })); }
}
async function anteprima() {
  const file = pronti?.pdf?.[0]; if (!file) return;
  mostraFoglio('<h2>Anteprima del verbale</h2><p class="guida" id="ap-stato">Preparo le pagine…</p><div id="pagine"></div>', '<button class="btn" data-a="chiudi">Chiudi</button><button class="btn pieno" data-inv="pdf">Invia il PDF</button>');
  const fg = $('#foglio .fg'), urls = [];
  $('#foglio').addEventListener('close', () => urls.forEach(u => URL.revokeObjectURL(u)), { once: true });
  fg.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.inv) invia('pdf'); else if (b.dataset.a === 'chiudi') $('#foglio').close(); };
  try {
    await pdfPagine(file, { max: 1500, limite: 200, ogni: async (c, i, n) => {
      if (!$('#pagine')) return; const u = URL.createObjectURL(await jpeg(c, .8)); urls.push(u);
      $('#pagine').insertAdjacentHTML('beforeend', `<img class="pagina" src="${u}" alt="Pagina ${i}">`); $('#ap-stato').textContent = `Pagina ${i} di ${n}. Allarga con due dita per leggere i dettagli.`;
    } });
  } catch (e) { console.error(e); const s = $('#ap-stato'); if (s) s.textContent = 'Anteprima non riuscita: il PDF è comunque pronto da inviare.'; }
}
async function invia(tipo) {
  const files = pronti?.[tipo]; if (!files) return;
  if (navigator.canShare?.({ files })) { try { await navigator.share({ files }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  for (const f of files) { const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
}

/* ---------- Comandi ---------- */
const leggi = id => dbo('sop', 'readonly', s => s.get(id));
const vai = n => { cur.passo = n; salva(false); disegna(); };
const AZIONI = {
  nuovo: async () => { const s = nuovoSop(); await apri(s); salva(); navigator.storage?.persist?.(); },
  home: chiudi, gps: trovaCantiere, crea, anteprima,
  scatta: () => $('#scatta').click(), libreria: () => $('#libreria').click(), pianta: sceltaPianta,
  persona: () => schedaPersona(-1), azione: () => schedaAzione(-1),
  indietro: () => cur.passo ? vai(cur.passo - 1) : chiudi(),
  avanti: () => cur.passo < PASSI.length - 1 ? vai(cur.passo + 1) : chiudi()
};
document.body.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || b.closest('dialog')) return;
  const d = b.dataset;
  if (d.a) AZIONI[d.a](b);
  else if (d.vai) vai(+d.vai);
  else if (d.apri) apri(await leggi(d.apri));
  else if (d.copia) { await apri(nuovoSop(await leggi(d.copia))); salva(); avvisa('Nuova visita: ho ripreso cantiere, presenti e cose ancora da fare.'); }
  else if (d.elimina) {
    const s = await leggi(d.elimina);
    if (!confirm(`Elimino «${s.cantiere || s.indirizzo || 'Senza nome'}» del ${dataIt(s.data)} con tutte le sue foto? Non si può recuperare.`)) return;
    for (const f of await dbo('foto', 'readonly', o => o.index('sop').getAllKeys(s.id))) await dbo('foto', 'readwrite', o => o.delete(f));
    await dbo('sop', 'readwrite', o => o.delete(s.id)); disegna(true);
  }
  else if (d.scegli) { cur[d.scegli] = cur[d.scegli] === d.v && d.scegli !== 'studio' ? '' : d.v; salva(); disegna(true); }
  else if (d.ver) { const r = cur.verifiche[d.ver] || {}; cur.verifiche[d.ver] = { ...r, e: r.e === d.e ? '' : d.e }; salva(); disegna(true); }
  else if (d.persona) schedaPersona(+d.persona);
  else if (d.azione) schedaAzione(+d.azione);
  else if (d.firma) schedaFirma(cur.presenti[d.firma]);
  else if (d.pianta) schedaPianta(cur.piante[d.pianta]);
  else if (d.pdel) { if (confirm(`Elimino «${cur.piante[d.pdel].nome}» con i suoi ambienti?`)) { cur.piante.splice(+d.pdel, 1); salva(); disegna(true); } }
  else if (d.foto) schedaFoto(foto.find(f => f.id === d.foto));
  else if (d.inv) invia(d.inv);
});
$('#vista').addEventListener('input', e => {
  const d = e.target.dataset;
  if (d.k) { cur[d.k] = e.target.value; salva(); }
  if (d.vernota) { cur.verifiche[d.vernota].nota = e.target.value; salva(); }
  if (d.pn) { cur.piante[d.pn].nome = e.target.value; salva(); }
});

disegna().catch(e => { console.error(e); $('#vista').innerHTML = '<p class="vuoto">Questo browser non permette di salvare i dati. Apri l’app in Safari, non in navigazione privata.</p>'; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
