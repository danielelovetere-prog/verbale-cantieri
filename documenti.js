// Crea il verbale in PDF e in Word partendo dallo stesso elenco di blocchi.
// Nessuna libreria esterna: funziona anche senza rete.
// Blocchi: {t:'titolo'|'h'|'p', testo} {t:'kv', righe:[[k,v]]} {t:'tab', testa, righe, largh}
//          {t:'foto', img:{bytes,w,h}, titolo, righe:[..], testo} {t:'firme', elenco:[{nome,sotto,img}]}

const byteDi = s => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };

/* ---------- PDF ---------- */
const CP = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153, 'Š': 138, 'š': 154, 'Ž': 142, 'ž': 158, 'Œ': 140, 'œ': 156 };
function pulisci(s) {
  return [...String(s ?? '').normalize('NFC').replace(/\t/g, ' ').replace(/\r/g, '')].map(c => {
    if (c === '\n' || CP[c] || (c >= ' ' && c <= '~') || (c >= '\u00a0' && c <= '\u00ff')) return c;
    const base = c.normalize('NFD')[0];
    return base >= ' ' && base <= '~' ? base : '';
  }).join('');
}
const mis = document.createElement('canvas').getContext('2d');
function largo(s, corpo, bold) {
  mis.font = (bold ? 'bold ' : '') + '100px Helvetica, Arial, sans-serif';
  if ('fontKerning' in mis) mis.fontKerning = 'none';
  return mis.measureText(s).width * corpo / 100;
}
function aCapo(testo, corpo, max, bold) {
  const out = [];
  for (const par of pulisci(testo).split('\n')) {
    let r = '';
    for (let p of par.split(' ')) {
      if (largo(r ? r + ' ' + p : p, corpo, bold) <= max) { r = r ? r + ' ' + p : p; continue; }
      if (r) out.push(r);
      while (largo(p, corpo, bold) > max && p.length > 1) {
        let n = p.length - 1;
        while (n > 1 && largo(p.slice(0, n), corpo, bold) > max) n--;
        out.push(p.slice(0, n)); p = p.slice(n);
      }
      r = p;
    }
    out.push(r);
  }
  return out;
}
const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');

function creaPdf(blocchi, st) {
  const W = 595.28, H = 841.89, M = 56, LW = W - 2 * M, BASSO = 88;
  const INK = '#2B2018', GRIGIO = '#6b655e';
  const pagine = [], imgs = [];
  let pg, y;
  const op = s => pg.ops.push(s);
  const testo = (s, x, yy, corpo, o = {}) => {
    const w = [...pulisci(s)].map(c => String.fromCharCode(CP[c] || c.charCodeAt(0))).join('').replace(/[\\()]/g, '\\$&');
    op(`BT /F${o.b ? 2 : 1} ${corpo} Tf ${rgb(o.c || INK)} rg ${x.toFixed(2)} ${(H - yy).toFixed(2)} Td (${w}) Tj ET`);
  };
  const riga = (x1, yy, x2, c = '#cfcac3', sp = .6) => op(`${rgb(c)} RG ${sp} w ${x1} ${(H - yy).toFixed(2)} m ${x2} ${(H - yy).toFixed(2)} l S`);
  const rett = (x, yy, w, h, c) => op(`${rgb(c)} rg ${x} ${(H - yy - h).toFixed(2)} ${w} ${h} re f`);
  const immagine = (im, x, yy, w, h) => {
    let n = imgs.indexOf(im); if (n < 0) n = imgs.push(im) - 1;
    pg.usate.add(n);
    op(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${(H - yy - h).toFixed(2)} cm /I${n} Do Q`);
  };
  const nuova = () => {
    pagine.push(pg = { ops: [], usate: new Set() });
    if (pagine.length === 1) { const h = 34; immagine(st.logo, M, 34, h * st.logo.w / st.logo.h, h); y = 104; }
    else {
      let t = pulisci(st.corrente);
      while (largo(t, 8.5) > LW && t.length > 5) t = t.slice(0, -4) + '…';
      testo(t, M, 44, 8.5, { c: GRIGIO }); riga(M, 52, W - M); y = 76;
    }
  };
  const serve = h => { if (y + h > H - BASSO) nuova(); };
  const righe = (arr, x, corpo, o = {}) => { for (const r of arr) { serve(corpo * 1.38); y += corpo * 1.38; testo(r, x, y - corpo * .3, corpo, o); } };
  nuova();

  for (const [bi, b] of blocchi.entries()) {
    if (b.t === 'titolo') { righe(aCapo(b.testo, 21, LW, true), M, 21, { b: 1 }); y += 2; }
    else if (b.t === 'h') { y += 16; const nx = blocchi[bi + 1]; serve(nx?.t === 'pianta' ? 60 + Math.min(LW / nx.img.w, 520 / nx.img.h) * nx.img.h : nx?.t === 'foto' ? 50 + Math.min(250 / nx.img.w, 230 / nx.img.h) * nx.img.h : 70); righe([b.testo], M, 13, { b: 1, c: st.colore }); y += 5; }
    else if (b.t === 'p') { righe(aCapo(b.testo, 10, LW, b.b), M, 10, { b: b.b, c: b.grigio ? GRIGIO : INK }); y += 5; }
    else if (b.t === 'kv' || b.t === 'tab') {
      const tab = b.t === 'tab', lar = (tab ? b.largh : [27, 73]).map(p => p * LW / 100);
      const corpo = 9.5, lh = 13;
      const fila = (celle, testa) => {
        const cc = celle.map((c, i) => aCapo(c, corpo, lar[i] - 10, testa || (!tab && !i)));
        const n = Math.max(...cc.map(c => c.length));
        serve(Math.min(n * lh + 9, 200));
        if (testa) rett(M, y, LW, n * lh + 8, st.colore);
        y += 4;
        for (let k = 0; k < n; k++) {
          serve(lh); y += lh;
          let x = M;
          cc.forEach((c, i) => { if (c[k]) testo(c[k], x + (tab ? 5 : 0), y - 3.5, corpo, { b: testa || (!tab && !i), c: testa ? '#ffffff' : INK }); x += lar[i]; });
        }
        y += 4; if (!testa) riga(M, y, W - M);
      };
      if (tab) { serve(60); fila(b.testa, true); }
      b.righe.forEach(r => fila(r));
      y += 6;
    }
    else if (b.t === 'pianta') {
      const s = Math.min(LW / b.img.w, 520 / b.img.h), w = b.img.w * s, h = b.img.h * s;
      serve(h + 34);
      righe(aCapo(b.titolo, 11, LW, true), M, 11, { b: 1 }); y += 4;
      immagine(b.img, M + (LW - w) / 2, y, w, h); y += h + 10;
      for (const r of b.righe) righe(aCapo(r, 9.5, LW), M, 9.5);
      y += 16;
    }
    else if (b.t === 'foto') {
      const s = Math.min(250 / b.img.w, 230 / b.img.h), w = b.img.w * s, h = b.img.h * s;
      serve(h + 14);
      const p0 = pagine.length, y0 = y, x = M + 264, lt = LW - 264;
      immagine(b.img, M, y, w, h);
      righe(aCapo(b.titolo, 11, lt, true), x, 11, { b: 1 }); y += 2;
      for (const r of b.righe) righe(aCapo(r, 8.5, lt), x, 8.5, { c: GRIGIO });
      y += 5;
      if (b.testo) righe(aCapo(b.testo, 10, lt), x, 10);
      if (b.rosso) { y += 4; righe(aCapo(b.rosso, 10, lt, true), x, 10, { b: 1, c: '#A8342A' }); }
      if (pagine.length === p0) y = Math.max(y, y0 + h);
      y += 16;
    }
    else if (b.t === 'firme') {
      for (let i = 0; i < b.elenco.length; i += 2) {
        serve(112);
        const y0 = y; let ym = y;
        b.elenco.slice(i, i + 2).forEach((f, k) => {
          const x = M + k * (LW / 2 + 10), w = LW / 2 - 10;
          if (f.img) immagine(f.img, x, y0 + 4, 130, 130 * f.img.h / f.img.w);
          riga(x, y0 + 60, x + w, INK);
          y = y0 + 62;
          righe(aCapo(f.nome, 10, w, true), x, 10, { b: 1 });
          righe(aCapo(f.sotto, 8.5, w), x, 8.5, { c: GRIGIO });
          ym = Math.max(ym, y);
        });
        y = ym + 14;
      }
    }
  }
  pagine.forEach((p, i) => {
    pg = p;
    riga(M, H - 66, W - M);
    st.piede.forEach((r, k) => testo(r, M, H - 53 + k * 12, 8, { c: GRIGIO }));
    const n = `Pagina ${i + 1} di ${pagine.length}`;
    testo(n, W - M - largo(n, 8), H - 53 + (st.piede.length - 1) * 12, 8, { c: GRIGIO });
    rett(M, H - 34, LW, 4, st.colore);
  });

  // scrittura del file
  const pezzi = [], off = []; let pos = 0;
  const scrivi = d => { const x = typeof d === 'string' ? byteDi(d) : d; pezzi.push(x); pos += x.length; };
  const ogg = (n, dict, stream) => {
    off[n] = pos; scrivi(`${n} 0 obj\n${dict}\n`);
    if (stream) { scrivi('stream\n'); scrivi(stream); scrivi('\nendstream\n'); }
    scrivi('endobj\n');
  };
  const nI = k => 5 + k, nP = k => 5 + imgs.length + k * 2;
  scrivi('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  ogg(1, '<< /Type /Catalog /Pages 2 0 R /Lang (it-IT) >>');
  ogg(2, `<< /Type /Pages /Count ${pagine.length} /Kids [${pagine.map((_, k) => nP(k) + ' 0 R').join(' ')}] >>`);
  ogg(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  ogg(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  imgs.forEach((im, k) => ogg(nI(k), `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>`, im.bytes));
  pagine.forEach((p, k) => {
    const c = byteDi(p.ops.join('\n'));
    ogg(nP(k), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${nP(k) + 1} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${[...p.usate].map(i => `/I${i} ${nI(i)} 0 R`).join(' ')} >> >> >>`);
    ogg(nP(k) + 1, `<< /Length ${c.length} >>`, c);
  });
  const xref = pos;
  scrivi(`xref\n0 ${off.length}\n0000000000 65535 f \n` + off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
  scrivi(`trailer\n<< /Size ${off.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(pezzi, { type: 'application/pdf' });
}

/* ---------- WORD ---------- */
const TCRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = TCRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
function creaZip(file, tipo) {
  const pezzi = [], indice = []; let pos = 0;
  const testa = (sig, n, d, centr, off) => {
    const v = new DataView(new ArrayBuffer(centr ? 46 : 30)); let p = 0;
    const s = x => { v.setUint16(p, x, true); p += 2; }, l = x => { v.setUint32(p, x, true); p += 4; };
    l(sig); if (centr) s(20); s(20); s(0x800); s(0); s(0); s(0x5a21); l(crc(d)); l(d.length); l(d.length); s(n.length); s(0);
    if (centr) { s(0); s(0); s(0); l(0); l(off); }
    return new Uint8Array(v.buffer);
  };
  for (const [nome, dati] of file) {
    const n = byteDi(nome), d = typeof dati === 'string' ? new TextEncoder().encode(dati) : dati;
    indice.push(testa(0x02014b50, n, d, true, pos), n);
    const h = testa(0x04034b50, n, d); pezzi.push(h, n, d); pos += h.length + n.length + d.length;
  }
  const dim = indice.reduce((a, x) => a + x.length, 0), f = new DataView(new ArrayBuffer(22));
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, file.length, true); f.setUint16(10, file.length, true);
  f.setUint32(12, dim, true); f.setUint32(16, pos, true);
  return new Blob([...pezzi, ...indice, new Uint8Array(f.buffer)], { type: tipo });
}

function creaDocx(blocchi, st) {
  const x = s => String(s ?? '').replace(/[^\t\n\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TW = 9640, media = []; // larghezza utile in ventesimi di punto
  const col = st.colore.slice(1);
  const run = (s, o = {}) => `<w:r><w:rPr>${o.b ? '<w:b/>' : ''}${o.c ? `<w:color w:val="${o.c}"/>` : ''}${o.sz ? `<w:sz w:val="${o.sz * 2}"/>` : ''}</w:rPr>${x(s).split('\n').map(r => `<w:t xml:space="preserve">${r}</w:t>`).join('<w:br/>')}</w:r>`;
  const par = (dentro, pr = '') => `<w:p><w:pPr>${pr}</w:pPr>${dentro}</w:p>`;
  const img = (im, wpt) => {
    let n = media.indexOf(im); if (n < 0) n = media.push(im) - 1;
    const cx = Math.round(wpt * 12700), cy = Math.round(wpt * im.h / im.w * 12700), id = ++img.id;
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Immagine ${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="img${n}.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="im${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  };
  img.id = 0;
  const tabella = (lar, righe, bordi, testata) => {
    const g = lar.map(l => Math.round(l * TW / 100));
    const linea = n => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="CFCAC3"/>`;
    return `<w:tbl><w:tblPr><w:tblW w:w="${TW}" w:type="dxa"/>${bordi ? `<w:tblBorders>${linea('bottom')}${linea('insideH')}</w:tblBorders>` : ''}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${g.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${righe.map((r, k) => `<w:tr><w:trPr><w:cantSplit/>${testata && !k ? '<w:tblHeader/>' : ''}</w:trPr>${r.map((c, i) => `<w:tc><w:tcPr><w:tcW w:w="${g[i]}" w:type="dxa"/>${testata && !k ? `<w:shd w:val="clear" w:color="auto" w:fill="${col}"/>` : ''}</w:tcPr>${c}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>${par('', '<w:spacing w:after="60"/>')}`;
  };
  const cella = '<w:spacing w:before="50" w:after="50"/>';
  let corpo = par(img(st.logo, 34 * st.logo.w / st.logo.h), '<w:spacing w:after="360"/>');
  for (const b of blocchi) {
    if (b.t === 'titolo') corpo += par(run(b.testo), '<w:pStyle w:val="Title"/>');
    else if (b.t === 'h') corpo += par(run(b.testo), '<w:pStyle w:val="Heading1"/>');
    else if (b.t === 'p') corpo += par(run(b.testo, { b: b.b, c: b.grigio && '6B655E' }));
    else if (b.t === 'kv') corpo += tabella([27, 73], b.righe.map(r => [par(run(r[0], { b: 1 }), cella), par(run(r[1]), cella)]), true);
    else if (b.t === 'tab') corpo += tabella(b.largh, [b.testa.map(c => par(run(c, { b: 1, c: 'FFFFFF' }), cella)), ...b.righe.map(r => r.map(c => par(run(c), cella)))], true, true);
    else if (b.t === 'pianta') {
      corpo += par(run(b.titolo, { b: 1, sz: 11 })) + par(img(b.img, Math.min(480, 520 * b.img.w / b.img.h)), '<w:jc w:val="center"/>') + b.righe.map(r => par(run(r), '<w:spacing w:after="0"/>')).join('') + par('');
    }
    else if (b.t === 'foto') {
      const w = Math.min(240, 230 * b.img.w / b.img.h);
      corpo += tabella([53, 47], [[par(img(b.img, w)), par(run(b.titolo, { b: 1, sz: 11 })) + b.righe.map(r => par(run(r, { sz: 8.5, c: '6B655E' }), '<w:spacing w:after="0"/>')).join('') + par(run(b.testo || ''), '<w:spacing w:before="100"/>') + (b.rosso ? par(run(b.rosso, { b: 1, c: 'A8342A' })) : '')]]);
    }
    else if (b.t === 'firme') {
      const c = b.elenco.map(f => par(f.img ? img(f.img, 130) : run('\n\n'), '<w:spacing w:before="160" w:after="0"/>') + par(run('_'.repeat(34), { c: '6B655E' }), '<w:spacing w:after="0"/>') + par(run(f.nome, { b: 1 }), '<w:spacing w:after="0"/>') + par(run(f.sotto, { sz: 8.5, c: '6B655E' })));
      const rr = []; for (let i = 0; i < c.length; i += 2) rr.push([c[i], c[i + 1] || par('')]);
      corpo += tabella([50, 50], rr);
    }
  }
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/';
  const campo = f => `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${f} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;
  const stile = (id, nome, sz, c, prima, dopo) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nome}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="${prima}" w:after="${dopo}"/>${id === 'Heading1' ? '<w:outlineLvl w:val="0"/>' : ''}</w:pPr><w:rPr><w:b/><w:color w:val="${c}"/><w:sz w:val="${sz}"/></w:rPr></w:style>`;
  return creaZip([
    ['[Content_Types].xml', `${X}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="${P}relationships"><Relationship Id="r1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`],
    ['word/document.xml', `${X}<w:document ${NS}><w:body>${corpo}<w:sectPr><w:footerReference w:type="default" r:id="pie"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="1133" w:bottom="1300" w:left="1133" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ['word/_rels/document.xml.rels', `${X}<Relationships xmlns="${P}relationships"><Relationship Id="sty" Type="${R}/styles" Target="styles.xml"/><Relationship Id="pie" Type="${R}/footer" Target="footer1.xml"/>${media.map((_, i) => `<Relationship Id="im${i}" Type="${R}/image" Target="media/img${i}.jpg"/>`).join('')}</Relationships>`],
    ['word/styles.xml', `${X}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/><w:color w:val="2B2018"/><w:sz w:val="20"/><w:lang w:val="it-IT"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${stile('Title', 'Title', 42, '2B2018', 0, 60)}${stile('Heading1', 'heading 1', 26, col, 280, 100)}</w:styles>`],
    ['word/footer1.xml', `${X}<w:ftr ${NS}>${st.piede.map((r, i) => par(run(r, { sz: 8, c: '6B655E' }) + (i === st.piede.length - 1 ? `<w:r><w:tab/></w:r>${run('Pagina ', { sz: 8, c: '6B655E' })}${campo('PAGE')}${run(' di ', { sz: 8, c: '6B655E' })}${campo('NUMPAGES')}` : ''), `${i ? '' : '<w:pBdr><w:top w:val="single" w:sz="4" w:space="6" w:color="CFCAC3"/></w:pBdr>'}<w:tabs><w:tab w:val="right" w:pos="${TW}"/></w:tabs><w:spacing w:after="0"/>`)).join('')}</w:ftr>`],
    ...media.map((m, i) => [`word/media/img${i}.jpg`, m.bytes])
  ], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}
