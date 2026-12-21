// Legge data di scatto e posizione GPS scritte dall'iPhone dentro la foto (JPEG o HEIC).
async function leggiExif(file) {
  const out = { ts: null, lat: null, lon: null, acc: null };
  try {
    const buf = await file.slice(0, 1024 * 1024).arrayBuffer();
    const b = new Uint8Array(buf), v = new DataView(buf);
    let t = -1; // inizio blocco TIFF: subito dopo "Exif\0\0"
    for (let i = 0; i < b.length - 14; i++) {
      if (b[i] === 69 && b[i + 1] === 120 && b[i + 2] === 105 && b[i + 3] === 102 && !b[i + 4] && !b[i + 5]) {
        const o = v.getUint16(i + 6);
        if (o === 0x4949 || o === 0x4d4d) { t = i + 6; break; }
      }
    }
    if (t < 0) return out;
    const le = v.getUint16(t) === 0x4949;
    const u16 = p => v.getUint16(p, le), u32 = p => v.getUint32(p, le);
    const DIM = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
    const ifd = p => {
      const m = {};
      for (let n = u16(p), i = 0; i < n; i++) {
        const e = p + 2 + i * 12, tipo = u16(e + 2), num = u32(e + 4);
        m[u16(e)] = { tipo, num, pos: (DIM[tipo] || 1) * num > 4 ? t + u32(e + 8) : e + 8 };
      }
      return m;
    };
    const testo = e => e ? String.fromCharCode(...b.subarray(e.pos, e.pos + e.num)).replace(/\0.*$/, '') : '';
    const raz = (e, i = 0) => {
      const p = e.pos + i * (DIM[e.tipo] || 8);
      if (e.tipo === 3) return u16(p);
      if (e.tipo === 4) return u32(p);
      if (e.tipo === 11) return v.getFloat32(p, le);
      if (e.tipo === 12) return v.getFloat64(p, le);
      return (e.tipo === 10 ? v.getInt32(p, le) : u32(p)) / ((e.tipo === 10 ? v.getInt32(p + 4, le) : u32(p + 4)) || 1);
    };
    const main = ifd(t + u32(t + 4));
    if (main[0x8769]) {
      const ex = ifd(t + u32(main[0x8769].pos));
      const m = testo(ex[0x9003] || ex[0x9004]).match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
      if (m && +m[1] > 1990) out.ts = new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
    }
    if (main[0x8825]) {
      const g = ifd(t + u32(main[0x8825].pos));
      if (g[2] && g[4]) {
        const gradi = e => raz(e) + raz(e, 1) / 60 + raz(e, 2) / 3600;
        const lat = gradi(g[2]) * (testo(g[1])[0] === 'S' ? -1 : 1);
        const lon = gradi(g[4]) * (testo(g[3])[0] === 'W' ? -1 : 1);
        if (isFinite(lat) && isFinite(lon) && (lat || lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
          out.lat = lat; out.lon = lon;
          if (g[31]) out.acc = Math.round(raz(g[31]));
        }
      }
    }
  } catch (e) { /* foto senza dati leggibili: si resta con i campi vuoti */ }
  return out;
}
