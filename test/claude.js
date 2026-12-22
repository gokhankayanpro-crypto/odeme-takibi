// Ödeme Takibi inside Claude (artifact viewer), with a stand-in for window.claude.
// Checks that file buttons show only when the downloads capability is granted, that a declined or failed save says nothing false,
// and that the account's records are read, shown and written back only after a change.
// Usage: NODE_PATH=$(npm root -g) node test/claude.js [app-folder]
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const root = path.resolve(process.argv[2] || '.');
const serve = () => new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }); s.listen(0, '127.0.0.1', () => res(s)); });
const res = []; const ok = (n, c, i) => res.push([c ? 'OK  ' : 'FAIL', n, i == null ? '' : String(i)]);
(async () => {
  const srv = await serve(), url = 'http://127.0.0.1:' + srv.address().port + '/', b = await chromium.launch();
  for (const mode of ['yok', 'izin', 'vazgeçti', 'kaydedemez']) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 760 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', acceptDownloads: true });
    await ctx.clock.setFixedTime(new Date('2026-12-11T12:00:00+03:00').getTime());
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await ctx.addInitScript(m => {
      localStorage.setItem('odeme-takibi-v1-help', '1'); window.__saved = [];
      window.claude = { use: async n => n !== 'downloads' || m === 'yok' ? null : { save: async ({ filename, data }) => { if (m === 'vazgeçti') throw { code: 'declined' }; if (m === 'kaydedemez') throw { code: 'host_unavailable' }; window.__saved.push(filename); return { status: 'saved' }; } } };
    }, mode);
    const p = await ctx.newPage(), errs = []; let dl = 0;
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); }); p.on('download', () => dl++);
    await p.goto(url); await p.waitForTimeout(600);
    const vis = id => p.evaluate(i => { const e = /^[#.\[]/.test(i) ? document.querySelector(i) : document.getElementById(i); return !!e && e.checkVisibility(); }, id);
    const unfold = s => p.evaluate(q => document.querySelectorAll(q).forEach(d => { d.open = true; }), s);
    const msg = async () => (await p.textContent('#tMsg')).trim();
    await p.click('#tabs [data-tab=more]'); await unfold('#menu details'); await p.waitForTimeout(400);
    const on = mode !== 'yok';
    ok(mode + ': dosya düğmeleri ' + (on ? 'görünür' : 'gizli'), (await vis('bkDl')) === on && (await vis('calAll')) === on && !(await vis('bkSh')));
    ok(mode + ': kopyala ve dosyadan yükle her zaman var', (await vis('bCopy')) && (await vis('bkUp')));
    ok(mode + ': 360 px taşma yok', (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    if (!on) ok('yok: takvim için çalışan yol anlatılıyor', /Google Takvim/.test(await p.textContent('#calH')) && !!(await p.$('#calT a[href^="https://"]')));
    if (on) {
      await p.evaluate(() => { document.getElementById('tMsg').textContent = ''; });
      await p.click('#bkDl'); await p.waitForTimeout(300);
      const t1 = await msg(), last = await p.textContent('#bkLast');
      if (mode === 'izin') ok('izin: yedek kaydedildi ve tarihi yazıldı', /Yedek indirildi/.test(t1) && /11 Aralık 2026/.test(last), t1);
      if (mode === 'vazgeçti') ok('vazgeçti: "indirildi" denmiyor, tarih yazılmıyor', t1 === '' && /Henüz/.test(last), t1 + ' | ' + last);
      if (mode === 'kaydedemez') ok('kaydedemez: ne yapılacağı söyleniyor', /tarayıcıda/.test(t1) && /Henüz/.test(last), t1);
      await p.evaluate(() => { document.getElementById('tMsg').textContent = ''; });
      await p.click('#calAll'); await p.waitForTimeout(300); const t2 = await msg();
      ok(mode + ': tümünü takvime ekle', mode === 'izin' ? /takvim dosyasına yazıldı/.test(t2) : !/yazıldı/.test(t2), t2);
    }
    await p.click('#tabs [data-tab=pay]'); await p.waitForTimeout(200); await p.click('#up [data-due="s7|m2026-12"]'); await p.waitForTimeout(300); await unfold('#detB'); await p.waitForTimeout(350);
    ok(mode + ': ödeme penceresinde Takvime ekle ' + (on ? 'var' : 'yok') + ', Google Takvim her zaman var', (await vis('#sb [data-act=ics1]')) === on && (await vis('#sb a[href^="https://calendar.google.com"]')));
    if (mode === 'izin') { await p.click('#sb [data-act=ics1]'); await p.waitForTimeout(300); ok('izin: kaydedilen dosyalar', JSON.stringify(await p.evaluate(() => window.__saved)) === JSON.stringify(['odeme-takibi-yedek-2026-12-11.json', 'odemeler.ics', 'odeme-s7-m2026-12.ics']), JSON.stringify(await p.evaluate(() => window.__saved))); }
    ok(mode + ': tarayıcı indirmesi yok, hata yok', dl === 0 && !errs.length, dl + ' ' + errs.join(' | '));
    await ctx.close();
  }
  // the account's records: an old (version 13) document is shown as it is, kept until something changes, then saved in the new form
  { const old = JSON.stringify({ sample: false, items: [{ id: 'k1', name: 'A kredisi', kind: 'kredi', bank: 'A Bankası', amt: 1000, day: 20, start: '2026-11', n: 5, pocket: 'banka', note: '' }, { id: 'y1', name: 'B yapılandırma', kind: 'yap', bank: 'B Bankası', tot: 7500, totM: '2026-12', totB: 0, amt: 0, day: 0, start: '2026-12', n: 0, pocket: 'banka', note: '' }], adv: [], inc: {}, paid: { '2026-11': { k1: 1 } }, over: {}, exp: {}, bud: {}, carry: {}, part: {}, ekst: {}, since: '2026-11' });
    const ctx = await b.newContext({ viewport: { width: 360, height: 760 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
    await ctx.clock.setFixedTime(new Date('2026-12-11T12:00:00+03:00').getTime()); await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await ctx.addInitScript(o => {
      const S = sessionStorage; if (!S.doc) S.doc = JSON.stringify({ s: o, v: 2 }); S.w = S.w || '0'; window.confirm = () => { S.box = '1'; return false; };
      const doc = p => ({ get: async () => ({ exists: !!S.doc, data: () => JSON.parse(S.doc) }), set: async x => { S.doc = JSON.stringify(x); S.path = p; S.w = String(+S.w + 1); } });
      window.claude = { use: async n => n === 'db' ? { collection: c => ({ doc: d => doc(c + '/' + d) }) } : n === 'user' ? { id: async () => 'u_deneme' } : null,
        hot: { snapshot: f => { window.__snap = () => { S.hot = JSON.stringify(f()); }; }, ready: f => f(S.hot ? JSON.parse(S.hot) : {}) } };
    }, old);
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    const S = k => p.evaluate(x => sessionStorage[x], k), tx = async s => (await p.textContent(s)).replace(/\s+/g, ' ').trim(), W = ms => p.waitForTimeout(ms || 250);
    await p.goto(url); await W(700); if (await p.evaluate(() => document.querySelector('dialog[open]') !== null)) { await p.keyboard.press('Escape'); await W(); }
    ok('hesap: eski kayıtlar görünüyor', (await tx('#debtTot')) === '₺11.500' && /A Bankası/.test(await tx('#debts')) && /aylık tutarı yazılmamış/.test(await tx('#debts')) && !/₺0/.test(await tx('#debts')), await tx('#debts'));
    ok('hesap: açmak kaydı değiştirmiyor', (await S('w')) === '0' && JSON.parse(await S('doc')).v === 2);
    await p.click('#tabs [data-tab=pay]'); await W(); await p.click('#up [data-ck]'); await W(1100);
    const d = JSON.parse(await S('doc')), s = JSON.parse(d.s);
    ok('hesap: değişiklik yeni düzende kaydediliyor', (await S('w')) === '1' && d.v === 3 && s.v === 2 && s.items.length === 2 && (await S('path')) === 'data/users/u_deneme/odemeler' && Object.keys(s.pays.k1 || {}).length >= 1, JSON.stringify([await S('w'), await S('path'), s.pays]));
    await p.reload(); await W(700); ok('hesap: yeniden açılınca aynı', (await tx('#debtTot')) === '₺10.500', await tx('#debtTot'));
    await p.click('#add'); await W(300); await p.click('#sb [data-cat=kredi]'); await W(300); await p.fill('#fBank', 'C Bankası'); await p.fill('#fAmt', '750'); await p.evaluate(() => window.__snap()); await p.reload(); await W(700);
    ok('hesap: yeni sürüm sayfayı yenileyince yazılanlar duruyor', await p.evaluate(() => document.getElementById('sh').open && document.getElementById('fBank').value === 'C Bankası' && document.getElementById('fAmt').value === '750'));
    await p.keyboard.press('Escape'); await W(); await p.click('#tabs [data-tab=more]'); await W(); await p.evaluate(() => document.querySelectorAll('#menu details').forEach(e => { e.open = true; })); await W(400);
    await p.click('#wipeAll'); await W(300); await p.click('#askY'); await W(1100);
    ok('hesap: silme sorusu Claude içinde de çalışıyor', JSON.parse(JSON.parse(await S('doc')).s).items.length === 0 && !(await S('box')), await S('doc'));
    ok('hesap: hata yok', !errs.length, errs.join(' | ')); await ctx.close(); }

  await b.close(); srv.close();
  for (const r of res) console.log(r.join('  '));
  const bad = res.filter(r => r[0] === 'FAIL').length; console.log(bad ? bad + ' FAIL' : 'ALL OK (' + res.length + ')'); process.exit(bad ? 1 : 0);
})();
