'use strict';
/* ---------- Dati fissi: qui si cambiano intestazioni, elenchi e verifiche ---------- */
const STUDI = {
  dlv: { nome: 'arch. Daniele Lo Vetere', colore: '#2F5D6B', logo: 'img/logo-dlv.jpg', piede: ['arch. Daniele Lo Vetere · Via Colle Lungo Prima Strada 5 — 00039 Zagarolo (RM)', 'daniele@naturaldomus.com · +39 328 906 8142'] },
  nd: { nome: 'Natural Domus s.r.l.s.', colore: '#708030', logo: 'img/logo-nd.jpg', piede: ['Natural Domus s.r.l.s. · Via Colle Lungo Prima Strada 5 — 00039 Zagarolo (RM) · P.IVA 14324931007', 'www.naturaldomus.com · info@naturaldomus.com · +39 320 260 3818 · +39 328 906 8142'] }
};
const TIPI = ['Rilievo stato di fatto', 'Avanzamento lavori', 'Controllo sicurezza', 'Verifica difformità', 'Consegna lavori', 'Collaudo / fine lavori', 'Danni / contenzioso', 'Preliminare per preventivo'];
const METEO = ['Sereno', 'Nuvoloso', 'Pioggia', 'Vento forte', 'Neve / gelo'];
const RUOLI = ['Direttore dei lavori', 'Coordinatore sicurezza', 'Progettista', 'Tecnico incaricato', 'Committente', 'Impresa', 'Capocantiere', 'Operaio / artigiano', 'Amministratore di condominio', 'Tecnico comunale', 'Altro'];
const CATEGORIE = ['Stato di fatto', 'Avanzamento', 'Criticità', 'Sicurezza', 'Dettaglio', 'Impianti', 'Materiali'];
const VERIFICHE = {
  'Sicurezza e organizzazione': ['Cartello di cantiere esposto e completo', 'Recinzione e accessi chiusi', 'Ordine, pulizia e passaggi liberi', 'Dispositivi di protezione indossati', 'Ponteggi, parapetti e opere provvisionali', 'Scavi e aperture protetti', 'Quadro elettrico di cantiere', 'Estintori e primo soccorso', 'Materiali e rifiuti stoccati bene'],
  'Documenti in cantiere': ['Titolo edilizio (CILA, SCIA, PdC)', 'Notifica preliminare', 'PSC', 'POS delle imprese', 'PiMUS (se c’è ponteggio)', 'DURC e patente a crediti', 'Giornale dei lavori'],
  'Esecuzione': ['Lavori conformi al progetto', 'Materiali conformi al capitolato', 'Tempi conformi al cronoprogramma']
};
const ESITI = { ok: 'Conforme', no: 'Non conforme', na: 'Non applicabile' };
const PASSI = ['Cantiere', 'Presenti', 'Foto', 'Verifiche', 'Note', 'Firme', 'Verbale'];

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
  const s = { id: nid(), creato: +d, mod: +d, passo: 0, studio: 'dlv', tipo: '', cantiere: '', indirizzo: '', pos: null, committente: '', impresa: '', pratica: '', data: giorno(d), inizio: ora(d), fine: '', meteo: '', temp: '', presenti: [{ nome: STUDI.dlv.nome, ruolo: 'Tecnico incaricato', ditta: '', tel: '' }], verifiche: {}, lavori: '', note: '', riservate: '', azioni: [], prossimo: '' };
  if (da) {
    for (const k of ['studio', 'tipo', 'cantiere', 'indirizzo', 'pos', 'committente', 'impresa', 'pratica']) s[k] = da[k];
    s.presenti = da.presenti.map(({ firma, ...p }) => p);
    s.azioni = da.azioni.filter(a => !a.fatto).map(a => ({ ...a, prec: a.prec || da.data }));
  }
  return s;
}
async function apri(s) {
  cur = s; pronti = null;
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
  cur.passo = 2; disegna();
  if (file.length === 1 && ultima) schedaFoto(ultima);
  avvisa(`Foto aggiunte: ${n} di ${file.length}.` + (senza ? ` Senza posizione: ${senza}.` : ''));
});
const prove = f => `${f.ts ? 'Scattata il ' + quando(f.ts) : 'Data non presente nella foto'}<br>` +
  (f.lat != null ? `<a href="${mappa(f)}" target="_blank" rel="noopener">${coord(f)}</a>` : f.gps === 'cerco' ? 'Cerco la posizione…' : 'Posizione non disponibile');
const opz = (l, v, vuota) => (vuota ? `<option value="">${vuota}</option>` : '') + l.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('');

function mostraFoglio(html) { const d = $('#foglio'); d.innerHTML = `<div class="fg">${html}</div>`; if (!d.open) d.showModal(); d.scrollTop = 0; }
function schedaFoto(f) {
  const n = foto.indexOf(f) + 1;
  mostraFoglio(`<img src="${f.url}" alt="Foto ${n}">
    <p class="prove" id="prove" data-id="${f.id}">${prove(f)}</p>
    <label for="fd">Descrizione della foto ${n}</label>
    <textarea id="fd" data-f="desc" placeholder="Cosa si vede? Tocca il microfono sulla tastiera per dettare.">${esc(f.desc)}</textarea>
    <span class="eti">Tipo di foto</span><div class="chips">${CATEGORIE.map(c => `<button data-cat="${c}" class="${c === f.cat ? 'si' : ''}">${c}</button>`).join('')}</div>
    <label for="fz">Zona o ambiente</label><input id="fz" data-f="zona" value="${esc(f.zona)}" list="zone" placeholder="Es. piano terra, bagno, facciata nord">
    <datalist id="zone">${[...new Set(foto.map(x => x.zona).filter(Boolean))].map(z => `<option value="${esc(z)}">`).join('')}</datalist>
    <div id="crit" ${/Criticità|Sicurezza/.test(f.cat) ? '' : 'hidden'}><label for="fc">Cosa va fatto</label><input id="fc" data-f="cosa" value="${esc(f.cosa)}" placeholder="Finisce tra le prescrizioni del verbale">
    <div class="due"><div><label for="fi">Chi</label><input id="fi" data-f="chi" value="${esc(f.chi)}"></div><div><label for="fe">Entro</label><input id="fe" type="date" data-f="entro" value="${esc(f.entro)}"></div></div></div>
    <button class="btn pieno" data-a="altra">${I.cam} Salva e scatta un’altra</button>
    <button class="btn" data-a="fine">Salva e chiudi</button>
    <button class="link via" data-a="via">Elimina questa foto</button>`);
  const d = $('#foglio .fg'); let t;
  const segna = () => { salva(); clearTimeout(t); t = setTimeout(() => salvaFoto(f), 300); };
  d.oninput = e => { if (e.target.dataset.f) { f[e.target.dataset.f] = e.target.value; segna(); } };
  d.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cat) { f.cat = f.cat === b.dataset.cat ? '' : b.dataset.cat; d.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('si', x.dataset.cat === f.cat)); $('#crit').hidden = !/Criticità|Sicurezza/.test(f.cat); return segna(); }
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

/* ---------- Schermate ---------- */
const campo = (k, et, o = {}) => `<div><label for="c-${k}">${et}</label><input id="c-${k}" data-k="${k}" type="${o.type || 'text'}" value="${esc(cur[k])}" placeholder="${o.ph || ''}" ${o.extra || ''}></div>`;
const area = (k, et, ph) => `<label for="c-${k}">${et}</label><textarea id="c-${k}" data-k="${k}" placeholder="${ph}">${esc(cur[k])}</textarea>`;
const scelte = (k, l) => `<div class="chips">${l.map(x => `<button data-scegli="${k}" data-v="${esc(x)}" class="${cur[k] === x ? 'si' : ''}">${esc(x)}</button>`).join('')}</div>`;

const VISTE = [
  () => `<h2>Dove sei?</h2><p class="guida">Premi il pulsante: trovo io la posizione del cantiere.</p>
    <button class="btn pieno" data-a="gps">${I.pin}<span> ${cur.pos ? 'Aggiorna la posizione' : 'Trova dove sono'}</span></button>
    ${cur.pos ? `<p class="nota">Posizione salvata: <a href="${mappa(cur.pos)}" target="_blank" rel="noopener">${coord(cur.pos)}</a></p>` : '<p class="nota">Per ricavare l’indirizzo, le coordinate vengono inviate al servizio mappe OpenStreetMap.</p>'}
    ${campo('indirizzo', 'Indirizzo')}${campo('cantiere', 'Nome del cantiere', { ph: 'Es. Ristrutturazione Rossi' })}
    <span class="eti">Tipo di sopralluogo</span>${scelte('tipo', TIPI)}
    <div class="due">${campo('data', 'Data', { type: 'date' })}${campo('inizio', 'Ora inizio', { type: 'time' })}</div>
    <h3>Dati della pratica</h3>${campo('committente', 'Committente')}${campo('impresa', 'Impresa esecutrice')}${campo('pratica', 'Titolo edilizio o pratica', { ph: 'Es. CILA prot. 1234/2026' })}
    <h3>Meteo</h3>${scelte('meteo', METEO)}${campo('temp', 'Temperatura (°C)', { extra: 'inputmode="text"' })}
    <h3>Intestazione del verbale</h3><div class="chips">${Object.entries(STUDI).map(([k, s]) => `<button data-scegli="studio" data-v="${k}" class="${cur.studio === k ? 'si' : ''}">${s.nome}</button>`).join('')}</div>`,

  () => `<h2>Chi è presente?</h2><p class="guida">Aggiungi tutte le persone: alla fine potranno firmare sullo schermo.</p>
    <button class="btn pieno" data-a="persona">Aggiungi una persona</button>
    <ul class="lista">${cur.presenti.map((p, i) => `<li><button class="apri" data-persona="${i}"><b>${esc(p.nome || 'Senza nome')}</b><small>${esc([p.ruolo, p.ditta].filter(Boolean).join(' · ') || 'Ruolo da indicare')}</small></button></li>`).join('')}</ul>
    <div id="rubrica"></div>`,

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
    ${pronti ? `<h3>Verbale pronto</h3><button class="btn pieno" data-inv="pdf">Invia o salva il PDF</button><button class="btn" data-inv="docx">Invia o salva il Word</button>${foto.length ? '<button class="btn" data-inv="foto">Salva le foto con data e luogo</button>' : ''}<p class="nota">Nel menu dell’iPhone scegli Mail, WhatsApp, «Salva su File» o Google Drive.</p>` : `<button class="btn pieno" data-a="crea">Crea PDF e Word</button>`}`;
  }
];
function mancanze() {
  const m = [], senza = foto.filter(f => !f.desc.trim()).length, nogps = foto.filter(f => f.lat == null).length, firme = cur.presenti.filter(p => p.firma);
  if (!cur.cantiere) m.push(['Manca il nome del cantiere', 0]);
  if (!cur.indirizzo) m.push(['Manca l’indirizzo', 0]);
  if (!cur.tipo) m.push(['Manca il tipo di sopralluogo', 0]);
  if (!foto.length) m.push(['Nessuna foto', 2]);
  if (senza) m.push([`Foto senza descrizione: ${senza}`, 2]);
  if (nogps) m.push([`Foto senza posizione: ${nogps}`, 2]);
  if (!cur.fine) m.push(['Manca l’ora di fine', 4]);
  if (firme.length < cur.presenti.length) m.push([`Firme mancanti: ${cur.presenti.length - firme.length}`, 5]);
  if (firme.some(p => p.firma.ts < cur.mod)) m.push(['Hai modificato i dati dopo le firme: valuta se farlo rifirmare', 5]);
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
    t.innerHTML = `<div class="cima"><button data-a="home">Chiudi</button><b>${cur.passo + 1} di 7 · ${PASSI[cur.passo]}</b></div><div class="passi">${PASSI.map((p, i) => `<button data-vai="${i}" aria-label="Vai a ${p}" class="${i === cur.passo ? 'ora' : i < cur.passo ? 'fatto' : ''}"></button>`).join('')}</div>`;
    v.innerHTML = VISTE[cur.passo]();
    b.innerHTML = `<button class="btn" data-a="indietro">${cur.passo ? 'Indietro' : 'Esci'}</button><button class="cam" data-a="scatta" aria-label="Scatta una foto">${I.cam}</button><button class="btn pieno" data-a="avanti">${cur.passo < 6 ? 'Avanti' : 'Fine'}</button>`;
    if (cur.passo === 1) rubrica();
  }
  scrollTo(0, fermo ? y : 0);
}
async function rubrica() {
  const s = cur, visti = new Set(s.presenti.map(p => p.nome.trim().toLowerCase())), l = [];
  for (const x of await dbo('sop', 'readonly', o => o.getAll())) for (const { firma, ...p } of x.presenti) { const k = p.nome.trim().toLowerCase(); if (k && !visti.has(k)) { visti.add(k); l.push(p); } }
  const r = $('#rubrica'); if (!r || cur !== s || !l.length) return;
  r.innerHTML = `<h3>Già incontrati</h3><div class="chips">${l.slice(0, 20).map((p, i) => `<button data-r="${i}">${esc(p.nome)}</button>`).join('')}</div>`;
  r.onclick = e => { const b = e.target.closest('[data-r]'); if (b) { s.presenti.push({ ...l[b.dataset.r] }); salva(); disegna(true); } };
}

/* ---------- Schede: persona, cosa da fare, firma ---------- */
function scheda(lista, i, titolo, html, vuoto) {
  const nuovo = i < 0, o = nuovo ? { ...vuoto } : { ...lista[i] };
  mostraFoglio(`<h2>${titolo}</h2>${html(o)}<button class="btn pieno" data-a="ok">Salva</button><button class="btn" data-a="no">Annulla</button>${nuovo ? '' : '<button class="link via" data-a="via">Elimina</button>'}`);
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
  mostraFoglio(`<h2>Firma di ${esc(p.nome)}</h2><p class="guida">Firma con il dito nel riquadro.</p><canvas class="firma" width="900" height="360" aria-label="Riquadro per la firma"></canvas><button class="btn pieno" data-a="ok">Conferma la firma</button><button class="btn" data-a="pulisci">Cancella e riprova</button><button class="btn" data-a="no">Annulla</button>`);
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
    b.push({ t: 'h', testo: 'Dati generali' }, { t: 'kv', righe: pieni([['Data', dataIt(s.data)], ['Orario', s.inizio && s.fine ? `dalle ${s.inizio} alle ${s.fine}` : s.inizio && `inizio ore ${s.inizio}`], ['Indirizzo', s.indirizzo], ['Coordinate', s.pos && coord(s.pos)], ['Committente', s.committente], ['Impresa esecutrice', s.impresa], ['Titolo edilizio', s.pratica], ['Meteo', [s.meteo, s.temp && s.temp + ' °C'].filter(Boolean).join(', ')], ['Redatto da', st.nome]]) });
    if (s.presenti.length) b.push({ t: 'h', testo: 'Persone presenti' }, { t: 'tab', testa: ['Nome', 'Ruolo', 'Impresa o ente'], largh: [36, 32, 32], righe: s.presenti.map(p => [p.nome, p.ruolo, p.ditta]) });
    if (s.lavori.trim()) b.push({ t: 'h', testo: 'Lavori in corso e avanzamento' }, { t: 'p', testo: s.lavori.trim() });
    const ver = Object.values(VERIFICHE).flat().filter(v => s.verifiche[v]?.e);
    if (ver.length) b.push({ t: 'h', testo: 'Verifiche eseguite' }, { t: 'tab', testa: ['Voce', 'Esito', 'Note'], largh: [44, 20, 36], righe: ver.map(v => [v, ESITI[s.verifiche[v].e], s.verifiche[v].e === 'no' ? s.verifiche[v].nota || '' : '']) });
    if (s.note.trim()) b.push({ t: 'h', testo: 'Osservazioni e dichiarazioni' }, { t: 'p', testo: s.note.trim() });
    const crit = f => f.cosa && /Criticità|Sicurezza/.test(f.cat);
    const az = [...s.azioni.map(a => [a.cosa + (a.prec ? ` (dalla visita del ${dataIt(a.prec)})` : ''), a.chi, a.fatto ? 'Risolta' : dataIt(a.entro)]), ...foto.flatMap((f, i) => crit(f) ? [[`${f.cosa} (foto ${i + 1})`, f.chi, dataIt(f.entro)]] : [])];
    if (az.length) b.push({ t: 'h', testo: 'Prescrizioni e azioni da svolgere' }, { t: 'tab', testa: ['Cosa', 'Chi', 'Entro'], largh: [58, 25, 17], righe: az });
    if (foto.length) b.push({ t: 'h', testo: 'Documentazione fotografica' });
    for (const [i, f] of foto.entries()) {
      btn.textContent = `Preparo la foto ${i + 1} di ${foto.length}…`;
      b.push({ t: 'foto', img: await timbrata(f, 1300), titolo: `Foto ${i + 1}${f.cat ? ' — ' + f.cat : ''}`, righe: [f.zona && 'Zona: ' + f.zona, f.ts ? 'Data: ' + quando(f.ts) : 'Data non presente nella foto', f.lat != null ? 'Posizione: ' + coord(f) : 'Posizione non disponibile'].filter(Boolean), testo: f.desc.trim(), rosso: crit(f) ? 'Da fare: ' + f.cosa : '' });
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
  home: chiudi, gps: trovaCantiere, crea,
  scatta: () => $('#scatta').click(), libreria: () => $('#libreria').click(),
  persona: () => schedaPersona(-1), azione: () => schedaAzione(-1),
  indietro: () => cur.passo ? vai(cur.passo - 1) : chiudi(),
  avanti: () => cur.passo < 6 ? vai(cur.passo + 1) : chiudi()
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
  else if (d.foto) schedaFoto(foto.find(f => f.id === d.foto));
  else if (d.inv) invia(d.inv);
});
$('#vista').addEventListener('input', e => {
  const d = e.target.dataset;
  if (d.k) { cur[d.k] = e.target.value; salva(); }
  if (d.vernota) { cur.verifiche[d.vernota].nota = e.target.value; salva(); }
});

disegna().catch(e => { console.error(e); $('#vista').innerHTML = '<p class="vuoto">Questo browser non permette di salvare i dati. Apri l’app in Safari, non in navigazione privata.</p>'; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
