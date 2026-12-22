// Ödeme Takibi inside Claude (artifact viewer), with a stand-in for window.claude.
// Checks that file buttons show only when the downloads capability is granted, and that a declined or failed save says nothing false.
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
  await b.close(); srv.close();
  for (const r of res) console.log(r.join('  '));
  const bad = res.filter(r => r[0] === 'FAIL').length; console.log(bad ? bad + ' FAIL' : 'ALL OK (' + res.length + ')'); process.exit(bad ? 1 : 0);
})();
