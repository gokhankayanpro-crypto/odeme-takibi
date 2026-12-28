// On the app's real address (served from this folder) and inside Claude: "Telefona ekle" (the note on Borcum and the row in Menü),
// the phone's back key, the app left open overnight or in two windows, a full phone, updates and weak connections.
// Usage: NODE_PATH=$(npm root -g) node test/telefon.js <app-folder> [screenshot-folder]
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');

const root = path.resolve(process.argv[2] || '.'), shots = process.argv[3];
const NOW = new Date('2026-12-16T12:00:00+03:00').getTime();
const SITE = 'https://gokhankayanpro-crypto.github.io/odeme-takibi/';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const res = []; const ok = (n, c, i) => res.push([c ? 'OK  ' : 'FAIL', n, i == null ? '' : String(i)]);
const file = p => { if (p === '' || p.endsWith('/')) p += 'index.html'; const f = path.join(root, p); return f.startsWith(root) && fs.existsSync(f) ? f : null; };
const serve = () => new Promise(r => { const s = http.createServer((q, w) => { const f = file(decodeURIComponent(q.url.split('?')[0]).slice(1)); if (!f) { w.writeHead(404); w.end(); return; } w.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(w); }); s.listen(0, '127.0.0.1', () => r(s)); });

let b;
// site: open the real address (answered from this folder); otherwise the local copy, which acts as the copy inside Claude
const open = async (o) => {
  const ctx = await b.newContext(Object.assign({ viewport: { width: 390, height: 844 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', serviceWorkers: 'block' }, o.ctx || {}));
  await ctx.clock.setFixedTime(NOW);
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.route(u => u.href.startsWith(SITE), r => { const f = file(new URL(r.request().url()).pathname.replace('/odeme-takibi/', '')); return f ? r.fulfill({ path: f, contentType: TYPES[path.extname(f)] }) : r.fulfill({ status: 404 }); });
  await ctx.addInitScript(([sa, seed]) => {
    if (sa) Object.defineProperty(navigator, 'standalone', { get: () => true });
    if (!sessionStorage.getItem('seeded')) { for (const k in seed) localStorage.setItem(k, seed[k]); sessionStorage.setItem('seeded', '1'); }
  }, [!!o.standalone, Object.assign({ 'odeme-takibi-v1-ver': '15', 'odeme-takibi-v1-help': '1' }, o.seed || {})]);
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.|ERR_FAILED|net::|404/.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => { errs.push('tarayıcı kutusu: ' + d.message()); d.dismiss(); });
  await page.goto(o.url || SITE); await page.waitForTimeout(700);
  if (await page.evaluate(() => { const d = document.getElementById('hdlg'); return d && d.open; })) { await page.click('#hOk'); await page.waitForTimeout(100); }
  return { page, errs, close: () => ctx.close() };
};
const state = page => page.evaluate(() => {
  const g = id => document.getElementById(id), v = id => { const e = g(id); return !!e && !e.hidden && e.getClientRects().length > 0; };
  return {
    bar: v('inst'), barT: g('instT').textContent, barB: v('instB') ? g('instB').textContent : null,
    card: !g('instC').hidden, cardT: g('instCT').textContent, steps: g('instL').hidden ? [] : [...g('instL').children].map(l => l.textContent),
    away: g('instA').hidden ? '' : g('instA').textContent, chrome: g('instCh').hidden ? null : g('instCh').getAttribute('href'),
    go: g('instGo').hidden ? null : g('instGo').getAttribute('href'), btn: !g('instB2').hidden, note: g('instN').hidden ? '' : g('instN').textContent,
    tab: document.body.dataset.tab, first: document.querySelector('#menu details:not([hidden])')?.id || '', open: g('instC').open && g('instL').checkVisibility()
  };
});
const fire = (page, outcome) => page.evaluate(o => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted = (window.__prompted || 0) + 1; }; e.userChoice = Promise.resolve({ outcome: o }); dispatchEvent(e); }, outcome);
const tab = async (page, t) => { await page.click('#tabs [data-tab=' + t + ']'); await page.waitForTimeout(150); };
const openRow = async page => { if (!(await page.evaluate(() => document.getElementById('instC').open))) await page.click('#instC summary'); await page.waitForTimeout(350); };
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

(async () => {
  b = await chromium.launch();
  const srv = await serve(), local = 'http://127.0.0.1:' + srv.address().port + '/index.html';

  // A. Android, the browser has not offered to install (or the page is inside another app's browser)
  { const r = await open({ ctx: { userAgent: ANDROID, isMobile: true, hasTouch: true } }), p = r.page;
    let s = await state(p);
    ok('A ana sayfada bar var, düğme "Nasıl eklenir?"', s.bar && s.barB === 'Nasıl eklenir?' && /^Telefonuna ekle;/.test(s.barT), JSON.stringify([s.barT, s.barB]));
    if (shots) await p.screenshot({ path: path.join(shots, 'tel-bar.png') });
    await p.click('#instB'); await p.waitForTimeout(500);
    s = await state(p);
    ok('A "Nasıl eklenir?" Menü’deki bölümü açıyor', s.tab === 'more' && s.card && s.first === 'instC' && s.open, JSON.stringify([s.tab, s.first, s.open]));
    ok('A üç adım: ⋮ › Ana ekrana ekle › Yükle', s.steps.length === 3 && /⋮/.test(s.steps[0]) && /“Ana ekrana ekle” ya da “Uygulamayı yükle”/.test(s.steps[1]) && /Ödemeler simgesi/.test(s.steps[2]), s.steps.join(' / '));
    ok('A başka uygulamanın içindeyse "Chrome’da aç"', /\(Claude, WhatsApp, Gmail\)/.test(s.away) && /^intent:\/\/gokhankayanpro-crypto\.github\.io\/odeme-takibi\/#Intent;scheme=https;package=com\.android\.chrome;S\.browser_fallback_url=https%3A%2F%2Fgokhankayanpro-crypto\.github\.io%2Fodeme-takibi%2F;end$/.test(s.chrome || ''), s.chrome);
    ok('A Samsung İnternet ve "zaten yüklü" notu; tek dokunuş düğmesi ve tarayıcı bağlantısı yok', /Samsung İnternet’te/.test(s.note) && /zaten yüklü/.test(s.note) && !s.btn && s.go === null, s.note);
    ok('A taşma yok', (await overflow(p)) <= 0);
    if (shots) { await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(100); await p.screenshot({ path: path.join(shots, 'tel-kart.png') }); }
    // the browser offers to install
    await fire(p, 'dismissed'); await p.waitForTimeout(150);
    s = await state(p);
    ok('A teklif gelince bölümde tek düğme, adımlar gizli', s.btn && !s.steps.length && s.chrome === null && !s.away && !s.note && /^Tek dokunuşla/.test(s.cardT), JSON.stringify(s));
    await tab(p, 'home'); s = await state(p);
    ok('A teklif gelince bar düğmesi "Telefona ekle"', s.bar && s.barB === 'Telefona ekle', s.barB);
    await p.click('#instB'); await p.waitForTimeout(200);
    ok('A bar düğmesi kurma penceresini açıyor', (await p.evaluate(() => window.__prompted)) === 1);
    s = await state(p);
    ok('A vazgeçilince bar yine "Nasıl eklenir?"', s.bar && s.barB === 'Nasıl eklenir?', s.barB);
    await fire(p, 'accepted'); await p.waitForTimeout(100); await tab(p, 'more'); await openRow(p); await p.click('#instB2'); await p.waitForTimeout(200);
    ok('A bölümdeki düğme de kurma penceresini açıyor', (await p.evaluate(() => window.__prompted)) === 2);
    await p.evaluate(() => dispatchEvent(new Event('appinstalled'))); await p.waitForTimeout(150);
    s = await state(p);
    ok('A eklenince bar ve bölüm gizleniyor', !s.card && !(await p.evaluate(() => !document.getElementById('inst').hidden)) && /ana ekrana eklendi/.test(await p.evaluate(() => document.getElementById('tMsg').textContent)));
    ok('A hata yok', !r.errs.length, r.errs.join(' | ')); await r.close(); }

  // B. "Kapat" hides the note for good; the row in Menü stays
  { const r = await open({ ctx: { userAgent: ANDROID, isMobile: true, hasTouch: true } }), p = r.page;
    await p.click('#instX'); await p.waitForTimeout(150);
    ok('B Kapat: bar gizli, nerede olduğu söyleniyor', !(await state(p)).bar && /Menü › Telefona ekle/.test(await p.evaluate(() => document.getElementById('tMsg').textContent)));
    await p.reload(); await p.waitForTimeout(600);
    let s = await state(p);
    ok('B yeniden açınca bar yine gizli', !s.bar && (await p.evaluate(() => localStorage.getItem('odeme-takibi-v1-inst'))) === 'x');
    await tab(p, 'more'); s = await state(p);
    ok('B Menü’de bölüm duruyor', s.card && s.steps.length === 3 && s.first === 'instC');
    ok('B hata yok', !r.errs.length, r.errs.join(' | ')); await r.close(); }

  // C. opened from the home-screen icon
  { const r = await open({ standalone: true }), p = r.page;
    await tab(p, 'more'); const s = await state(p);
    ok('C simgeden açılınca bar ve bölüm yok', !s.bar && !s.card && s.first !== 'instC', s.first);
    ok('C hata yok', !r.errs.length, r.errs.join(' | ')); await r.close(); }

  // D. iPhone Safari
  { const r = await open({ ctx: { userAgent: IPHONE, isMobile: true, hasTouch: true } }), p = r.page;
    await tab(p, 'more'); const s = await state(p);
    ok('D iPhone: Paylaş › Ana Ekrana Ekle › Ekle', s.steps.length === 3 && /^Paylaş düğmesine dokun/.test(s.steps[0]) && /“Ana Ekrana Ekle”/.test(s.steps[1]) && /“Ekle”/.test(s.steps[2]), s.steps.join(' / '));
    ok('D iPhone: kayıtlar ayrı notu, Chrome düğmesi yok', /Safari’deki kayıtları görmez/.test(s.note) && s.chrome === null && !s.away, s.note);
    ok('D hata yok', !r.errs.length, r.errs.join(' | ')); await r.close(); }

  // E. the copy inside Claude (any other address): it cannot be added; open the real address
  for (const dark of [false, true]) {
    const r = await open({ url: local, ctx: { userAgent: ANDROID, isMobile: true, hasTouch: true, colorScheme: dark ? 'dark' : 'light' } }), p = r.page;
    let s = await state(p);
    ok('E' + (dark ? ' koyu' : '') + ' Claude içinde ana sayfada bar yok', !s.bar);
    await tab(p, 'more'); s = await state(p);
    ok('E' + (dark ? ' koyu' : '') + ' Claude içinde: eklenemez, "Tarayıcıda aç" uygulamanın adresine gidiyor', s.card && s.first === 'instC' && /^Claude içinde açılan bu sayfa telefona eklenemez/.test(s.cardT) && s.go === SITE && !s.steps.length && s.chrome === null && /“Yedeği indir”/.test(s.note), JSON.stringify([s.cardT, s.go, s.note]));
    ok('E' + (dark ? ' koyu' : '') + ' taşma yok', (await overflow(p)) <= 0);
    if (shots) await p.screenshot({ path: path.join(shots, 'tel-claude' + (dark ? '-koyu' : '') + '.png') });
    ok('E' + (dark ? ' koyu' : '') + ' hata yok', !r.errs.length, r.errs.join(' | ')); await r.close();
  }

  // F. narrow phone, big text: the section fits
  { const r = await open({ ctx: { userAgent: ANDROID, isMobile: true, hasTouch: true, viewport: { width: 360, height: 760 } }, seed: { 'odeme-takibi-v1-yazi': 'b' } }), p = r.page;
    await tab(p, 'more'); await openRow(p);
    ok('F 360 px: taşma yok', (await overflow(p)) <= 0, await overflow(p));
    if (shots) await p.screenshot({ path: path.join(shots, 'tel-360.png') });
    ok('F hata yok', !r.errs.length, r.errs.join(' | ')); await r.close(); }

  // G. the phone's back key: inner page, menu, Borcum, and only then out of the app
  { const r = await open({ ctx: { userAgent: ANDROID, isMobile: true, hasTouch: true } }), p = r.page;
    const at = () => p.evaluate(() => document.body.dataset.tab), back = async () => { await p.evaluate(() => history.back()); await p.waitForTimeout(250); return at(); };
    await tab(p, 'pay'); await tab(p, 'done');
    ok('G Ödemeler, Ödenenler, geri: Borcum', (await back()) === 'home', await at());
    await tab(p, 'more'); await p.click('#menu [data-page=ana]'); await p.waitForTimeout(200);
    const g1 = await at(), g2 = await back(), g3 = await back();
    ok('G Borç analizi, geri: Menü, geri: Borcum', [g1, g2, g3].join() === 'ana,more,home', [g1, g2, g3].join());
    await tab(p, 'more'); await p.click('#menu [data-page=cash]'); await p.waitForTimeout(200); await p.click('#back'); await p.waitForTimeout(700);
    const h1 = await at(), h2 = await back(); ok('G sayfadaki geri düğmesiyle karışmıyor', h1 === 'more' && h2 === 'home', h1 + ' ' + h2);
    await p.click('#ring .rc'); await p.waitForTimeout(300); await p.click('#sb [data-page=ana]'); await p.waitForTimeout(300);
    const k1 = await at(); await p.click('#back'); await p.waitForTimeout(700); ok('G net borç penceresinden analiz, geri: Borcum', k1 === 'ana' && (await at()) === 'home', k1 + ' ' + (await at()));
    await tab(p, 'more'); await p.click('#menu [data-page=ana]'); await p.waitForTimeout(200); await p.reload(); await p.waitForTimeout(600);
    const m1 = await at(), m2 = await back(); ok('G yenileyince aynı sayfada kalıyor, geri çalışıyor', m1 === 'ana' && m2 === 'more', m1 + ' ' + m2);
    await tab(p, 'pay'); await p.evaluate(() => { const c = document.querySelector('#up .due [data-due]'); c.click(); }); await p.waitForTimeout(300);
    const o1 = await p.evaluate(() => document.getElementById('sh').open); await back();
    ok('G pencere açıkken geri: pencere kapanıyor, sayfa kalıyor', o1 && !(await p.evaluate(() => document.getElementById('sh').open)) && (await at()) === 'pay', await at());
    ok('G sonra geri: Borcum', (await back()) === 'home', await at());
    const data = Buffer.from(JSON.stringify({ app: 'odeme-takibi', v: 2, items: [{ id: 'x1', type: 'tek', cat: 'tek', name: 'Deneme', amt: 100, due: '2026-12-20' }] })).toString('base64url');
    await tab(p, 'done'); await p.evaluate(h => { location.hash = '#veri=' + h; }, data); await p.waitForTimeout(500);
    ok('G açıkken gelen bağlantı: ekleme penceresi', await p.evaluate(() => document.getElementById('sh').open && document.querySelectorAll('#impL li').length === 1 && location.hash === ''));
    await p.click('#impOk'); await p.waitForTimeout(400); ok('G ekledikten sonra Borcum', (await at()) === 'home' && /1 yere borcun var/.test(await p.textContent('#ring')), await p.textContent('#ring'));
    ok('G hata yok', !r.errs.length, r.errs.join(' | ')); await r.close(); }
  { const r = await open({ ctx: { userAgent: ANDROID, isMobile: true, hasTouch: true } }), p = r.page;
    await tab(p, 'pay'); await p.goBack(); await p.waitForTimeout(250); const a = p.url(); await p.goBack().catch(() => {}); await p.waitForTimeout(250);
    ok('G Borcum’dayken geri uygulamadan çıkıyor', a === SITE && p.url() === 'about:blank', a + ' ' + p.url()); await r.close(); }

  const bills = { 'odeme-takibi-v2': JSON.stringify({ v: 2, items: ['a', 'b'].map(k => ({ id: k, type: 'aylik', cat: 'su', name: 'Fatura ' + k, amt: 300, day: 30, from: '2026-12' })) }) };
  const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('odeme-takibi-v2'))), pay = async (p, id) => { await tab(p, 'pay'); await p.locator('#up [data-ck^="' + id + '|"]').first().click(); await p.waitForTimeout(400); };

  // H. left open overnight: the day, the month and what is late are counted again
  { const r = await open({ seed: bills }), p = r.page;
    ok('H önce 16 Aralık', /^16 Aralık/.test(await p.textContent('#ttlSub')));
    await p.context().clock.setFixedTime(new Date('2027-01-05T09:00:00+03:00').getTime()); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(150);
    ok('H uygulama açıkken gün değişince yeni günden sayıyor', /^5 Ocak/.test(await p.textContent('#ttlSub')) && /2 ödeme gecikti/.test(await p.textContent('#monC')), await p.textContent('#v-home'));
    await pay(p, 'a'); const L = (await saved(p)).pays.a; ok('H ödeme yeni günün tarihiyle yazılıyor', L['m2026-12'][0].d === '2027-01-05', JSON.stringify(L));
    ok('H hata yok', !r.errs.length, r.errs.join(' | ')); await r.close(); }

  // I. open in two windows (the browser and the home screen icon): neither overwrites the other
  { const r = await open({ seed: bills }), p = r.page, q = await p.context().newPage(); await q.goto(SITE); await q.waitForTimeout(400);
    await pay(p, 'a'); await pay(q, 'b'); await p.waitForTimeout(200);
    ok('I iki pencerede yapılan işaretler birbirini silmiyor', Object.keys((await saved(p)).pays).sort().join() === 'a,b', JSON.stringify((await saved(p)).pays));
    await tab(p, 'home'); ok('I öbür pencerede yapılan burada da görünüyor', /Hepsi ödendi/.test(await p.textContent('#monC')), await p.textContent('#monC'));
    ok('I hata yok', !r.errs.length, r.errs.join(' | ')); await r.close(); }

  // J. the phone cannot keep the record: say so instead of “saved”
  { const r = await open({ seed: bills }), p = r.page;
    await p.evaluate(() => { const f = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'odeme-takibi-v2') throw new DOMException('dolu', 'QuotaExceededError'); return f.call(this, k, v); }; });
    await pay(p, 'a'); const m = await p.textContent('#tMsg'); await p.waitForTimeout(600);
    ok('J yer dolunca “Kaydedilemedi” diyor', /^Kaydedilemedi!/.test(m) && /^Kaydedilemedi!/.test(await p.textContent('#stat')), m);
    ok('J hata yok', !r.errs.length, r.errs.join(' | ')); await r.close(); }

  // K. updates and weak connections, with the real service worker; the copy served here takes 127.0.0.1 for its own site.
  // No ctx.route in this part: while it is on, Playwright installs the service worker again at every page load.
  { let ver = null, late = 0, fail = false, hits = 0;
    const s2 = http.createServer(async (q, w) => {
      const u = q.url.split('?')[0].slice(1), f = file(u); if (!f) { w.writeHead(404); w.end(); return; }
      if (f.endsWith('index.html')) { hits++; if (fail) { w.writeHead(503); w.end('bakım'); return; } if (late) await new Promise(r => setTimeout(r, late)); }
      let d = fs.readFileSync(f); if (/index\.html$|sw\.js$/.test(f)) { d = d.toString().replace('/github\\.io$/', '/127\\.0\\.0\\.1$/').replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]*>/g, ''); if (ver) d = d.replace(/const VER='\d+'/, "const VER='" + ver + "'").replace(/odeme-takibi-v\d+'/, 'odeme-takibi-v' + ver + "'"); }
      w.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }); w.end(d);
    });
    await new Promise(r => s2.listen(0, '127.0.0.1', r)); const A = 'http://127.0.0.1:' + s2.address().port + '/', ctx = await b.newContext({ locale: 'tr-TR', timezoneId: 'Europe/Istanbul', viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { if (!localStorage.getItem('odeme-takibi-v1-help')) { localStorage.setItem('odeme-takibi-v1-help', '1'); localStorage.setItem('odeme-takibi-v2', JSON.stringify({ v: 2, items: [] })); } });
    const p = await ctx.newPage(), errs = [], V = () => p.textContent('#verT').catch(() => ''); p.on('pageerror', e => errs.push(e.message)); let loads = 0; p.on('load', () => loads++);
    const until = async (f, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f()) return true; await p.waitForTimeout(100); } return false; };
    await p.goto(A); await p.evaluate(() => navigator.serviceWorker.ready); await until(() => p.evaluate(() => !!navigator.serviceWorker.controller), 5000);
    await p.click('#add'); await p.click('#sb [data-cat=kart]'); await p.fill('#fLim', '15.000');
    ver = '98'; const l0 = loads; await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
    const geldi = await until(() => p.evaluate(() => caches.keys().then(k => k.includes('odeme-takibi-v98') && k.length === 1)), 8000); await p.waitForTimeout(2200);
    ok('K yeni sürüm gelince yazılan form silinmiyor', geldi && loads === l0 && (await p.inputValue('#fLim')) === '15.000', [geldi, loads - l0].join());
    await p.keyboard.press('Escape'); ok('K pencere kapanınca yeni sürüm açılıyor', await until(async () => /Sürüm 98/.test(await V()), 6000), await V());
    ver = '99'; const l1 = loads; await p.goto(A); const y = await until(() => p.evaluate(() => caches.keys().then(k => k.includes('odeme-takibi-v99') && k.length === 1)).catch(() => false), 8000); await p.waitForTimeout(2200);
    ok('K sayfa zaten yeni sürümse bir daha yenilenmiyor', y && loads - l1 === 1 && /Sürüm 99/.test(await V()), [y, loads - l1, await V()].join());
    late = 9000; let t0 = Date.now(); await p.goto(A); const ms = Date.now() - t0; ok('K zayıf bağlantıda saklı kopya yaklaşık 4 saniyede açılıyor', ms > 3000 && ms < 7500 && /Sürüm 99/.test(await V()), ms + ' ms'); late = 0;
    fail = true; await p.goto(A); ok('K sunucu hata verince saklı kopya açılıyor', /Sürüm 99/.test(await V()), await V()); fail = false;
    await ctx.setOffline(true); await p.goto(A); ok('K internet yokken açılıyor', /Sürüm 99/.test(await V()), await V());
    ok('K hata yok', !errs.length, errs.join(' | ')); await ctx.close(); s2.close(); s2.closeAllConnections(); }

  await b.close(); srv.close();
  for (const [s, n, i] of res) console.log(s, n, i ? '— ' + i.slice(0, 300) : '');
  const bad = res.filter(r => r[0] === 'FAIL').length;
  console.log(bad ? bad + ' FAILED' : 'ALL OK (' + res.length + ')');
  process.exit(bad ? 1 : 0);
})();
