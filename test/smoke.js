// Ödeme Takibi in a real browser (Playwright, Chromium), with a fixed date (21 Aralık 2026 14:30, Istanbul).
// Usage: NODE_PATH=$(npm root -g) node test/smoke.js <app-folder> [version-1-folder|-] [screenshot-folder]
// With a version 1 folder (git show 35fd563:index.html > old/index.html), records written by version 1 are opened in both
// versions and the total debt and the month's figures must be the same.
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { chromium } = require('playwright');

const root = path.resolve(process.argv[2] || '.'), old = process.argv[3] && process.argv[3] !== '-' ? path.resolve(process.argv[3]) : null, shots = process.argv[4];
const NOW = new Date('2026-12-21T14:30:00+03:00').getTime();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const serve = dir => new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dir, p); if (!f.startsWith(dir) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(r); }); s.listen(0, '127.0.0.1', () => res(s)); });
const res = []; const ok = (n, c, i) => res.push([c ? 'OK  ' : 'FAIL', n, i == null ? '' : String(i)]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ot-test-'));
const b64 = o => Buffer.from(JSON.stringify(o), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// records written by version 1 (made up)
const months = (a, b) => { const o = []; let [y, m] = a.split('-').map(Number); for (;;) { const s = y + '-' + String(m).padStart(2, '0'); o.push(s); if (s === b) return o; if (++m > 12) { m = 1; y++; } } };
const V1 = { sample: false, items: [
  { id: 'k1', name: 'Kart 1 yapılandırma', kind: 'yap', bank: 'A Bankası', amt: 3420, day: 5, start: '2026-04', n: 24, pocket: 'banka', note: '' },
  { id: 'kr', name: 'Kira', kind: 'kira', cat: 'kira', amt: 12000, day: 5, start: '2026-01', n: 0, pocket: 'elden', note: '' },
  { id: 'el', name: 'Elektrik faturası', kind: 'fatura', cat: 'elektrik', amt: 840, day: 22, start: '2026-01', n: 0, pocket: 'banka', note: '' },
  { id: 'tt', name: 'Telefon taksidi', kind: 'taksit', bank: 'Operatör', amt: 2250, day: 10, start: '2026-06', n: 12, pocket: 'banka', note: '' },
  { id: 'ab', name: 'Ablama borç', kind: 'aile', bank: 'Ablam', amt: 1500, day: 15, start: '2026-11', n: 6, pocket: 'elden', note: '' },
  { id: 'kk', name: 'B kartı', kind: 'kart', bank: 'B Bankası', amt: 0, day: 18, start: '2026-11', n: 0, lim: 20000, pocket: 'banka', note: '' },
  { id: 'km', name: 'Artı Para', kind: 'kmh', bank: 'C Bankası', amt: 500, day: 20, start: '2026-10', n: 0, tot: 6000, totM: '2026-12', totB: 0, pocket: 'banka', note: '' },
  { id: 'tk', name: 'Tek ödeme', kind: 'diger', bank: '', amt: 700, day: 28, start: '2026-12', n: 1, pocket: 'banka', note: '' }],
  adv: [{ id: 'v1', amt: 6000, month: '2026-11', n: 2, pocket: 'elden' }],
  inc: { '2026-11': { cash: 22000, bank: 28000, extra: 0 }, '2026-12': { cash: 22000, bank: 28000, extra: 0 } },
  paid: {}, part: { '2026-11': { kk: [{ a: 1600, d: '2026-11-18' }] }, '2026-12': { tt: [{ a: 1000, d: '2026-12-10' }] } },
  over: { '2026-11': { kk: 1600 }, '2026-12': { el: 910 } }, ekst: { '2026-11': { kk: { e: 8000, a: 1600 } }, '2026-12': { kk: { e: 9000, a: 1800 } } },
  exp: { '2026-12': [{ id: 'e1', a: 850, c: 'Market', p: 'elden', d: '2026-12-02' }] }, bud: { '2026-12': 9000 }, carry: { '2026-12': { cash: 600, bank: 1450 } } };
for (const m of months('2026-04', '2026-11')) V1.paid[m] = { k1: 1 };
for (const m of months('2026-06', '2026-11')) V1.paid[m].tt = 1;
Object.assign(V1.paid['2026-11'], { kr: '2026-11-05', el: '2026-11-22', ab: '2026-11-15', kk: '2026-11-18', km: '2026-11-20' });
V1.paid['2026-12'] = { k1: '2026-12-05', kr: '2026-12-05' };
// 15 × 3420 + (1250 + 5 × 2250) + 5 × 1500 + 9000 + 6000 + 700 + 6000
const V1DEBT = '₺93.000';

// records sent from Claude through a link (made up)
const PAYLOAD = { app: 'odeme-takibi', v: 2, items: [
  { id: 't-kmh', type: 'kmh', cat: 'kmh', name: 'A Bankası ek hesap', bank: 'A Bankası', lim: 20000, bal: 19900, balD: '2026-12-21', rate: 4, tax: 30, day: 30, from: '2026-12', per: { '2026-12': { d: '2026-12-30', i: 600, t: 180 } } },
  { id: 't-kart', type: 'kart', cat: 'kart', name: 'A Bankası kartı', bank: 'A Bankası', lim: 8000, bal: 5000, balD: '2026-12-21', cutDay: 8, dueDay: 18, st: [{ due: '2027-01-18', cut: '2027-01-08', e: 0, a: 1000 }] },
  { id: 't-yap', type: 'taksit', cat: 'yap', name: 'B Bankası yapılandırma', bank: 'B Bankası', n: 12, done: 1, firstM: '2026-12', day: 6, amt: 1000, steps: [{ k: 6, a: 500 }], ov: { 2: { d: '2027-01-05' }, 12: { a: 510, d: '2027-11-09' } }, approx: true, lim: 5000, avail: -4000 },
  { id: 't-kredi', type: 'taksit', cat: 'kredi', name: 'C Bankası kredi', bank: 'C Bankası', n: 24, done: 4, firstM: '2026-09', day: 11, amt: 2000, ov: { 24: { a: 1999 } }, rate: 4, apr: 80, payoff: 30000, payoffD: '2026-12-21' },
  { id: 't-fatura', type: 'aylik', cat: 'telefon', name: 'D Telekom faturası', bank: 'D Telekom', amt: 800, est: true, day: 28, from: '2026-12', per: { '2026-12': { a: 950 } }, note: 'Son gün gece yarısı.' }] };
// 19900 + 5000 + (4 × 1000 + 6 × 500 + 510) + (19 × 2000 + 1999)
const PDEBT = '₺72.409';

let b;
const open = async (url, o) => {
  o = o || {};
  const ctx = await b.newContext({ viewport: o.viewport || { width: 412, height: 900 }, deviceScaleFactor: o.dsf || 1, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', colorScheme: o.dark ? 'dark' : 'light', reducedMotion: o.rm ? 'reduce' : 'no-preference', acceptDownloads: true });
  await ctx.clock.setFixedTime(o.now || NOW);
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.addInitScript(s => {
    window.__vib = []; navigator.vibrate = p => { window.__vib.push(p); return true; };
    if (!sessionStorage.getItem('seeded')) { for (const k in s) localStorage.setItem(k, s[k]); sessionStorage.setItem('seeded', '1'); }
  }, o.seed || {});
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.|ERR_FAILED|net::/.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(url); await page.waitForTimeout(o.wait || 700);
  return { page, errs, close: () => ctx.close() };
};
const txt = (page, sel) => page.evaluate(q => { const e = document.querySelector(q); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
const vis = (page, sel) => page.evaluate(q => { const e = document.querySelector(q); return !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'; }, sel);
const state = page => page.evaluate(() => JSON.parse(localStorage.getItem('odeme-takibi-v2') || 'null'));
const sheet = page => page.evaluate(() => document.getElementById('sh').open);
const tab = async (page, t) => { await page.click('#tabs [data-tab=' + t + ']'); await page.waitForTimeout(150); };
const esc = async page => { await page.keyboard.press('Escape'); await page.waitForTimeout(150); };
const W = (page, ms) => page.waitForTimeout(ms || 200);
const overflow = page => page.evaluate(() => {
  const W = document.documentElement.clientWidth, out = [];
  const inScroll = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const ox = getComputedStyle(p).overflowX; if (ox === 'auto' || ox === 'scroll' || ox === 'hidden') return true; } return false; };
  for (const e of document.querySelectorAll('body *')) {
    if (!e.getClientRects().length || e.closest('.confetti')) continue;
    const r = e.getBoundingClientRect(); if (r.width < 0.5 || r.height < 0.5) continue;
    if ((r.right > W + 1 || r.left < -1) && !inScroll(e)) out.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : '')) + ' ' + Math.round(r.left) + '…' + Math.round(r.right));
  }
  const clip = [...document.querySelectorAll('.l1 b,.l1 .a,.big,.st b,.bank h3,.bank .t,.acc .v,.plan .pv,.seg span,.tile span,.btn,.fab,.tabs button span,#mon,.dh .t,.bh b,.sum b,.kv dd')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => (e.id || e.className) + ':' + e.textContent.slice(0, 24));
  return { doc: document.documentElement.scrollWidth - W, els: out.slice(0, 6), clip: clip.slice(0, 6) };
});
const ovOK = o => o.doc <= 0 && !o.els.length && !o.clip.length;
const debtAndMonth = async (page, v1) => {
  if (v1) {
    await page.click('#tabs [data-tab=debt]'); await page.waitForTimeout(200);
    const debt = await txt(page, '#debtTot');
    await page.click('#tabs [data-tab=home]'); await page.waitForTimeout(200);
    return { debt, left: await txt(page, '#left'), paid: await txt(page, '#pgPaid'), open: await txt(page, '#pgOpen') };
  }
  await tab(page, 'debt'); const debt = await txt(page, '#debtTot');
  await tab(page, 'cash'); const left = await page.evaluate(() => document.querySelector('#wSum .big').textContent.trim());
  await tab(page, 'plan'); const leg = await page.evaluate(() => [...document.querySelectorAll('#mSum .leg b')].map(b => b.textContent.trim()));
  await tab(page, 'home');
  return { debt, left, paid: leg[0], open: leg[1] };
};

(async () => {
  const srv = await serve(root), url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  b = await chromium.launch();

  /* ---------- A. first visit: made-up records, the guide once ---------- */
  { const { page, errs, close } = await open(url);
    ok('A ilk açılışta “Nasıl kullanılır?” açılıyor', await page.evaluate(() => document.getElementById('hdlg').open));
    if (shots) await page.screenshot({ path: path.join(shots, 'o0-rehber.png') });
    await page.click('#hOk'); await W(page, 150);
    ok('A rehber bir kez açılıyor', (await page.evaluate(() => localStorage.getItem('odeme-takibi-v1-help'))) === '1');
    ok('A sürüm 14', /Sürüm 14 · 21 Aralık 2026/.test(await txt(page, '#verT')), await txt(page, '#verT'));
    ok('A örnek kayıtlar, notu ve gecikmiş ödeme yok', await vis(page, '#sampleNote') && !(await page.$('.due.late')) && (await page.$$('#up .due')).length >= 8);
    ok('A örneklerde yedek hatırlatması yok', !(await vis(page, '#bkN')));
    ok('A başlıkta bugün', (await txt(page, '#ttlSub')) === '21 Aralık Pazartesi', await txt(page, '#ttlSub'));
    if (shots) await page.screenshot({ path: path.join(shots, 'o1-ozet.png'), fullPage: true });
    for (const t of ['plan', 'debt', 'cash', 'more']) { await tab(page, t); ok('A ' + t + ' sekmesi açılıyor', await vis(page, '#v-' + t)); }
    ok('A Gaz Takip bağlantısı', (await page.getAttribute('#gtLink', 'href')) === 'https://gokhankayanpro-crypto.github.io/gaz-takip/');
    ok('A sözlük dolu', (await page.$$('#glList div')).length >= 25);
    await page.reload(); await W(page, 500);
    ok('A yeniden açılınca rehber açılmıyor', !(await page.evaluate(() => document.getElementById('hdlg').open)));
    await page.click('#helpB'); await W(page, 100);
    ok('A üstteki ? rehberi açıyor', await page.evaluate(() => document.getElementById('hdlg').open)); await page.click('#hX');
    ok('A hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- B. records of version 1 move to version 2 without loss ---------- */
  const v1seed = { 'odeme-takibi-v1': JSON.stringify(V1), 'odeme-takibi-v1-help': '1', 'odeme-takibi-v1-ver': '13' };
  { const { page, errs, close } = await open(url, { seed: v1seed });
    const s = await state(page), v1 = await page.evaluate(() => localStorage.getItem('odeme-takibi-v1'));
    ok('B sürüm 2 kaydı yazıldı, eskisi duruyor', !!s && s.v === 2 && s.items.length === 8 && v1 === JSON.stringify(V1), s && s.items.length);
    ok('B güncelleme mesajı yok (adres github değil)', !/güncellendi/.test(await txt(page, '#tMsg')));
    const ty = Object.fromEntries(s.items.map(i => [i.id, i.type + ':' + i.cat]));
    ok('B türler', JSON.stringify(ty) === JSON.stringify({ k1: 'taksit:yap', kr: 'aylik:kira', el: 'aylik:elektrik', tt: 'taksit:alis', ab: 'taksit:aile', kk: 'kart:kart', km: 'kmh:kmh', tk: 'tek:tek' }), JSON.stringify(ty));
    const k1 = s.items.find(i => i.id === 'k1'), tt = s.items.find(i => i.id === 'tt'), kk = s.items.find(i => i.id === 'kk');
    ok('B önceden ödenmiş taksitler', k1.done === 8 && tt.done === 6 && s.since === '2026-11', k1.done + ' ' + tt.done + ' ' + s.since);
    ok('B kısmi ödeme ve tarihli ödeme taşındı', JSON.stringify(s.pays.tt.k7) === JSON.stringify([{ a: 1000, d: '2026-12-10' }]) && s.pays.k1.k9[0].t === 1 && s.pays.k1.k9[0].d === '2026-12-05', JSON.stringify(s.pays.tt));
    ok('B kart ekstreleri ve ödemesi', kk.st.length === 2 && kk.st[1].due === '2026-12-18' && kk.st[1].a === 1800 && kk.bal === 9000 && s.pays.kk['s2026-11-18'][0].a === 1600, JSON.stringify(kk));
    ok('B ek hesap toplam borcu', s.items.find(i => i.id === 'km').bal === 6000);
    ok('B bu aya özel fatura tutarı', s.items.find(i => i.id === 'el').per['2026-12'].a === 910);
    const f = await debtAndMonth(page);
    ok('B toplam borç ' + V1DEBT, f.debt === V1DEBT, JSON.stringify(f));
    ok('B takipten önceki aylar gecikmiş görünmüyor', !/Önceki aylardan gecikmiş/.test(await txt(page, '#hero')) && (await page.evaluate(() => [...document.querySelectorAll('#up .bh.late ~ .dh b, #up .blk:first-child .dh b')].every(b => /Aralık/.test(b.textContent)))), await txt(page, '#hero'));
    if (old) {
      const srv2 = await serve(old), url2 = 'http://127.0.0.1:' + srv2.address().port + '/index.html';
      const A = await open(url2, { seed: v1seed }); const fa = await debtAndMonth(A.page, true); await A.close(); srv2.close();
      ok('B sürüm 1 ile aynı rakamlar (borç, ay sonu, ödenen, kalan)', JSON.stringify(fa) === JSON.stringify(f), JSON.stringify(fa) + ' ≠ ' + JSON.stringify(f));
    }
    await page.reload(); await W(page, 400);
    ok('B ikinci açılışta sürüm 2 kaydından', JSON.stringify(await state(page)) === JSON.stringify(s));
    ok('B hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- C. records from a link: shown first, then added; undo ---------- */
  { const seed = { 'odeme-takibi-v2': JSON.stringify({ v: 2, items: [
      { id: 'eski1', type: 'kart', cat: 'kart', name: 'Eski A kartı', bank: 'A bankası', lim: 1000, bal: 500 },
      { id: 'eski2', type: 'aylik', cat: 'telefon', name: 'Telefon faturası', amt: 600, day: 20, from: '2026-12' },
      { id: 'eski3', type: 'aylik', cat: 'kira', name: 'Kira', amt: 9000, day: 5, from: '2026-12' }], pays: { eski3: { 'm2026-12': [{ a: 9000, d: '2026-12-05', t: 1 }] } } }), 'odeme-takibi-v1-help': '1' };
    const { page, errs, close } = await open(url + '#veri=' + b64(PAYLOAD), { seed });
    ok('C bağlantı açılınca önce gösteriliyor', await sheet(page) && (await page.$$('#impL li')).length === 5 && (await page.evaluate(() => location.hash)) === '');
    const sim = await page.evaluate(() => [...document.querySelectorAll('#sb input[data-rm]')].map(i => i.dataset.rm + ':' + i.checked));
    ok('C aynı bankadaki ve aynı türdeki eski kayıtlar işaretli, kira yok', JSON.stringify(sim) === JSON.stringify(['eski1:true', 'eski2:true']), JSON.stringify(sim));
    ok('C dokunulmayacak kayıt söyleniyor', /Diğer 1 kaydına \(Kira\) dokunulmaz/.test(await txt(page, '#sb')));
    if (shots) await page.screenshot({ path: path.join(shots, 'o2-bagland.png') });
    await page.click('#impOk'); await W(page, 300);
    let s = await state(page);
    ok('C eklendi, eskiler kaldırıldı, kira kaldı', s.items.map(i => i.id).sort().join(',') === 'eski3,t-fatura,t-kart,t-kmh,t-kredi,t-yap' && /5 kayıt eklendi, 2 eski kayıt kaldırıldı/.test(await txt(page, '#tMsg')), s.items.map(i => i.id).join(','));
    ok('C Aralık’ta kalan: 950 + 780', (await txt(page, '#left')) === '₺1.730', await txt(page, '#left'));
    const al = await txt(page, '#alerts');
    ok('C ek hesap uyarısı rakamlarıyla', /A Bankası ek hesap: 30 Aralık gelmeden para yatır/.test(al) && /₺780 faiz ve vergi/.test(al) && /Kullanılabilir limitin ₺100/.test(al) && /borcun ₺20\.680 olur, limit ₺680 aşılır/.test(al), al);
    await tab(page, 'debt');
    ok('C toplam borç ' + PDEBT, (await txt(page, '#debtTot')) === PDEBT, await txt(page, '#debtTot'));
    ok('C yapılandırma: kullanılan limit fazlası uyarısı', /kalan taksitlerden ₺1\.490 fazla/.test(await txt(page, '[data-item="t-yap"]')), await txt(page, '[data-item="t-yap"]'));
    ok('C en pahalı borç sırası', (await page.evaluate(() => [...document.querySelectorAll('#cost b')].map(b => b.textContent).join(','))) === 'A Bankası ek hesap,C Bankası kredi,A Bankası kartı');
    ok('C erken kapama farkı', /fark ₺9\.999/.test(await txt(page, '#cost')), await txt(page, '#cost'));
    ok('C bitiş takvimi', /Kas 2027.*B Bankası yapılandırma.*son taksit 9 Kasım 2027, ₺510/.test(await txt(page, '#ends')) && /Ağu 2028/.test(await txt(page, '#ends')), await txt(page, '#ends'));
    await tab(page, 'plan'); await page.click('#next'); await W(page);
    ok('C Ocak: kira 9000 + 1000 + 2000 + 1000 + ≈800 + ≈1034,80', /≈ ₺14\.834,80/.test(await txt(page, '#mSum')), await txt(page, '#mSum'));
    ok('C Ocak sırası', (await page.evaluate(() => [...document.querySelectorAll('#mList .dh b')].map(b => b.textContent).join(','))) === '5 Ocak Salı,11 Ocak Pazartesi,18 Ocak Pazartesi,28 Ocak Perşembe,29 Ocak Cuma');
    // undo, then the saved earlier state
    await page.click('#today'); await tab(page, 'home');
    await page.evaluate(() => document.getElementById('tUndo').click()); await W(page, 300);
    s = await state(page);
    ok('C geri al eski hale döndürüyor', s.items.map(i => i.id).sort().join(',') === 'eski1,eski2,eski3', s.items.map(i => i.id).join(','));
    await page.goto(url + '#veri=' + b64(PAYLOAD)); await W(page, 600); await page.click('#impOk'); await W(page, 300);
    await tab(page, 'more');
    ok('C önceki hal kutusu görünüyor', await vis(page, '#prevBox'));
    await page.click('#prevB'); await W(page, 300);
    ok('C önceki hali geri yükle', (await state(page)).items.map(i => i.id).sort().join(',') === 'eski1,eski2,eski3');
    // a link of version 1 (#ekle=) still adds
    await page.goto(url + '#ekle=' + b64({ ekle: [{ id: 'yeni1', name: 'Spor salonu', kind: 'abone', amt: 900, day: 7, start: '2026-12', n: 0, pocket: 'banka' }, { id: 'yeni2', name: 'D kredisi', kind: 'kredi', bank: 'D Bankası', amt: 1000, day: 3, start: '2026-10', n: 10, pocket: 'banka' }] })); await W(page, 600);
    await page.click('#impOk'); await W(page, 300); s = await state(page);
    const y2 = s.items.find(i => i.id === 'yeni2');
    ok('C sürüm 1 bağlantısı: eklendi, bu aydan önceki taksitler ödenmiş', s.items.some(i => i.id === 'yeni1' && i.type === 'aylik' && i.cat === 'abone') && y2 && y2.type === 'taksit' && y2.done === 2, JSON.stringify(y2));
    await page.goto(url + '#veri=bozuk!!'); await W(page, 500);
    ok('C bozuk bağlantı bir şey değiştirmiyor', !(await sheet(page)) && (await state(page)).items.length === s.items.length);
    ok('C hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- D. paying: one tap, part, card minimum, overdraft over the interest; the month done ---------- */
  const pseed = { 'odeme-takibi-v2': JSON.stringify({ v: 2, items: PAYLOAD.items }), 'odeme-takibi-v1-help': '1', 'odeme-takibi-v1-bk': String(NOW) };
  { const { page, errs, close } = await open(url, { seed: pseed });
    await page.click('#v-home [data-ck="t-fatura|m2026-12"]'); await W(page);
    let s = await state(page);
    ok('D tek dokunuşla ödendi', s.pays['t-fatura']['m2026-12'][0].a === 950 && s.pays['t-fatura']['m2026-12'][0].t === 1 && /D Telekom faturası: ödendi/.test(await txt(page, '#tMsg')) && (await page.evaluate(() => window.__vib.length)) > 0);
    ok('D kalan azaldı', (await txt(page, '#left')) === '₺780', await txt(page, '#left'));
    await page.click('#tUndo'); await W(page);
    ok('D geri al', (await txt(page, '#left')) === '₺1.730' && !(await state(page)).pays['t-fatura']);
    await page.click('#v-home [data-due="t-fatura|m2026-12"]'); await W(page);
    ok('D ödeme penceresinde not', /Son gün gece yarısı/.test(await txt(page, '#sb')));
    await page.check('#sb input[name=pMode][value=part]', { force: true }); await page.fill('#pAmt', '500'); await page.click('#sb [data-act=pay]'); await W(page);
    ok('D bir kısmı ödendi', /₺500 ödendi, ₺450 kaldı/.test(await txt(page, '#up [data-due="t-fatura|m2026-12"]')), await txt(page, '#up [data-due="t-fatura|m2026-12"]'));
    // overdraft: more than the interest goes to the debt
    await page.click('#v-home [data-due="t-kmh|m2026-12"]'); await W(page);
    ok('D ek hesap penceresi limit uyarısı', /Yatırmazsan limit ₺680 aşılır/.test(await txt(page, '#sb')), await txt(page, '#sb .nt'));
    await page.fill('#pAmt', '2.000'); await W(page, 100);
    ok('D fazlası borçtan düşer ipucu', /fazladan ₺1\.220 avans borcundan düşer/.test(await txt(page, '#pHint')), await txt(page, '#pHint'));
    await page.click('#sb [data-act=pay]'); await W(page);
    await tab(page, 'debt');
    ok('D ek hesap borcu 19.900 − 1.220', /₺18\.680/.test(await txt(page, '[data-item="t-kmh"]')), await txt(page, '[data-item="t-kmh"]'));
    // card: the minimum, then the estimate of February becomes a real statement
    await tab(page, 'plan'); await page.click('#next'); await W(page);
    await page.click('#v-plan [data-ck="t-kart|s2027-01-18"]'); await W(page);
    ok('D kart: dokununca ödeme penceresi', await sheet(page) && /Asgariyi \(₺1\.000\)/.test(await txt(page, '#sb')));
    await page.click('#sb [data-act=pay]'); await W(page);
    ok('D kart asgarisi ödendi, borç düştü', /asgari karşılandı/.test(await txt(page, '#tMsg')) && (await state(page)).pays['t-kart']['s2027-01-18'][0].a === 1000);
    await page.click('#next'); await W(page);
    ok('D şubat tahmini asgari', /≈ ₺1\.000/.test(await txt(page, '#v-plan [data-due="t-kart|e2027-02"]')), await txt(page, '#v-plan [data-due="t-kart|e2027-02"]'));
    await page.click('#v-plan [data-due="t-kart|e2027-02"]'); await W(page);
    await page.click('#fixB summary'); await page.fill('#xE', '4.200'); await page.fill('#xA', '840'); await page.fill('#xD', '2027-02-18'); await page.fill('#xC', '2027-02-08'); await page.click('#sb [data-act=fix]'); await W(page);
    s = await state(page);
    ok('D gerçek ekstre yazıldı', JSON.stringify(s.items.find(i => i.id === 't-kart').st[1]) === JSON.stringify({ due: '2027-02-18', cut: '2027-02-08', e: 4200, a: 840 }) && /dönem borcu ₺4\.200/.test(await txt(page, '#sb')));
    await esc(page);
    // an instalment paid before tracking cannot be ticked
    await tab(page, 'debt'); await page.click('[data-item="t-yap"]'); await W(page);
    await page.evaluate(() => { document.getElementById('schedB').open = true; });
    ok('D önceden ödenmiş taksit', /Önceden ödendi/.test(await txt(page, '#sb [data-due="t-yap|k1"]')));
    await page.click('#sb [data-due="t-yap|k3"]'); await W(page);
    await page.click('#fixB summary'); await page.fill('#xD', '2027-02-09'); await page.click('#sb [data-act=fix]'); await W(page);
    ok('D taksit tarihi değişti', (await state(page)).items.find(i => i.id === 't-yap').ov['3'].d === '2027-02-09');
    await esc(page);
    ok('D hata yok', !errs.length, errs.join(' | ')); await close(); }
  { const { page, errs, close } = await open(url, { seed: pseed });
    for (const id of ['t-fatura|m2026-12', 't-kmh|m2026-12']) { await page.click('#v-home [data-ck="' + id + '"]'); await W(page, 250); }
    const st = await page.evaluate(() => ({ conf: !!document.querySelector('.confetti'), toast: document.getElementById('tMsg').textContent, done: !!document.querySelector('.done') }));
    ok('D ay bitince kutlama', st.conf && /Tebrikler! Bu ayın bütün ödemeleri yapıldı\./.test(st.toast) && st.done, JSON.stringify(st));
    if (shots) await page.screenshot({ path: path.join(shots, 'o3-kutlama.png') });
    await page.waitForTimeout(3600);
    ok('D konfeti kalkıyor', !(await page.$('.confetti')));
    ok('D hata yok (kutlama)', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- E. adding and editing with the forms ---------- */
  { const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v1-help': '1' } });
    await page.click('#add'); await W(page);
    ok('E Ekle: tür seçme penceresi', (await page.$$('#sb .tile')).length === 17);
    await page.click('[data-cat=yap]'); await W(page);
    await page.fill('#fName', 'Deneme yapılandırma'); await page.fill('#fBank', 'B Bankası'); await page.fill('#fAmt', '1.100'); await page.fill('#fN', '24'); await page.fill('#fDone', '24'); await page.fill('#fNext', '2027-01-06');
    await page.click('#sb [data-act=save]'); await W(page);
    ok('E hata: ödenmiş taksit toplamdan az olmalı', /toplamdan az olmalı/.test(await txt(page, '#fErr')));
    await page.fill('#fDone', '1'); await page.click('#sb .more summary'); await page.fill('#fStepK', '7'); await page.fill('#fStepA', '800'); await page.fill('#fLast', '805'); await W(page, 100);
    ok('E hesap: 23 taksit, 5 × 1100 + 17 × 800 + 805, Kasım 2028', /23 taksit kalıyor · kalan toplam ₺19\.905 · son taksit Kasım 2028/.test(await txt(page, '#fCalc')), await txt(page, '#fCalc'));
    await page.click('#sb [data-act=save]'); await W(page);
    let s = await state(page);
    ok('E eklendi, örnekler silindi', !s.sample && s.items.length === 1 && /Örnek kayıtlar silindi/.test(await txt(page, '#tMsg')));
    const y = s.items[0];
    ok('E yapılandırma kaydı', y.type === 'taksit' && y.n === 24 && y.done === 1 && y.firstM === '2026-12' && y.day === 6 && JSON.stringify(y.steps) === '[{"k":7,"a":800}]' && y.ov['24'].a === 805, JSON.stringify(y));
    await page.click('#add'); await page.click('[data-cat=kart]'); await W(page);
    await page.fill('#fName', 'Deneme kartı'); await page.fill('#fBank', 'A Bankası'); await page.fill('#fLim', '12.000'); await page.fill('#fAvail', '3.000,50'); await page.fill('#fCut', '8'); await page.fill('#fDueDay', '18'); await page.fill('#fA', '1.800'); await page.fill('#fSD', '2027-01-18'); await W(page, 100);
    ok('E kart: borç hesabı', /Borcun: ₺8\.999,50/.test(await txt(page, '#fCalc')), await txt(page, '#fCalc'));
    await page.click('#sb [data-act=save]'); await W(page);
    await page.click('#add'); await page.click('[data-cat=kmh]'); await W(page);
    await page.fill('#fBank', 'A Bankası'); await page.fill('#fLim', '20000'); await page.fill('#fAvail', '500'); await page.fill('#fRate', '4'); await page.fill('#fI', '600'); await page.fill('#fT', '180'); await page.fill('#fND', '2026-12-30');
    await page.click('#sb [data-act=save]'); await W(page);
    await page.click('#add'); await page.click('[data-cat=telefon]'); await W(page);
    ok('E fatura: adı ve tahmini hazır', (await page.inputValue('#fName')) === 'Telefon faturası' && await page.isChecked('#fEst'));
    await page.fill('#fBank', 'D Telekom'); await page.fill('#fAmt', '800'); await page.fill('#fDay', '28'); await page.fill('#fCurA', '950,40');
    await page.click('#sb [data-act=save]'); await W(page);
    await page.click('#add'); await page.click('[data-cat=tek]'); await W(page);
    await page.fill('#fName', 'Arkadaşa borç'); await page.click('#sb [data-act=save]'); await W(page);
    ok('E tek seferlik: tutar istenir', /Tutarı yaz/.test(await txt(page, '#fErr')));
    await page.fill('#fAmt', '500'); await page.fill('#fDue', '2026-12-25'); await page.click('#sb [data-act=save]'); await W(page);
    s = await state(page);
    ok('E beş kayıt', s.items.map(i => i.type).join(',') === 'taksit,kart,kmh,aylik,tek', s.items.map(i => i.type).join(','));
    const k = s.items.find(i => i.type === 'kmh'), c = s.items.find(i => i.type === 'kart');
    ok('E avans hesap ve kart', k.bal === 19500 && k.rate === 4 && k.per['2026-12'].i === 600 && c.bal === 8999.5 && c.st[0].cut === '2027-01-08', JSON.stringify([k, c]));
    ok('E bu ay kalan: 950,40 + 780 + 500', (await txt(page, '#left')) === '₺2.230,40', await txt(page, '#left'));
    await tab(page, 'debt'); await page.click('[data-item="' + y.id + '"]'); await W(page);
    await page.click('#sb [data-act=edit]'); await W(page);
    ok('E düzenleme formu dolu', (await page.inputValue('#fNext')) === '2027-01-06' && (await page.inputValue('#fStepA')) === '800');
    await page.fill('#fAmt', '1.300'); await page.click('#sb [data-act=save]'); await W(page);
    s = await state(page);
    ok('E düzenlendi, plan korunuyor', s.items[0].amt === 1300 && s.items[0].ov['24'].a === 805 && s.items[0].firstM === '2026-12');
    await page.click('[data-item="' + y.id + '"]'); await W(page); await page.click('#sb [data-act=del]'); await W(page);
    ok('E silindi', (await state(page)).items.length === 4 && /silindi/.test(await txt(page, '#tMsg')));
    await page.click('#tUndo'); await W(page);
    ok('E silme geri alındı', (await state(page)).items.length === 5);
    ok('E hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- F. backup: a file out and back in, text, version 1 files, the reminder ---------- */
  { const own = { v: 2, items: PAYLOAD.items };
    const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v2': JSON.stringify(own), 'odeme-takibi-v1-help': '1' } });
    ok('F kendi kayıtlarında yedek hatırlatması', await vis(page, '#bkN') && /Henüz yedek almadın/.test(await txt(page, '#bkNt')));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkNdl')]);
    const f = path.join(tmp, 'yedek.json'); await dl.saveAs(f);
    const bk = JSON.parse(fs.readFileSync(f, 'utf8'));
    ok('F yedek dosyası', bk.app === 'odeme-takibi' && bk.v === 2 && bk.at === NOW && bk.s.items.length === 5 && /odeme-takibi-yedek-2026-12-21\.json/.test(dl.suggestedFilename()), dl.suggestedFilename());
    ok('F yedekten sonra hatırlatma kalkıyor', !(await vis(page, '#bkN')));
    await tab(page, 'more');
    ok('F son yedek tarihi', /Son yedek: 21 Aralık 2026/.test(await txt(page, '#bkLast')), await txt(page, '#bkLast'));
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('odeme-takibi-v2')); s.items = s.items.slice(0, 2); localStorage.setItem('odeme-takibi-v2', JSON.stringify(s)); });
    await page.reload(); await W(page, 400); await tab(page, 'more');
    await page.setInputFiles('#bkFile', f); await W(page, 400);
    ok('F dosyadan yükleme', (await state(page)).items.length === 5 && /Yedek yüklendi/.test(await txt(page, '#tMsg')));
    const bad = path.join(tmp, 'baska.json'); fs.writeFileSync(bad, '{"x":1}');
    await page.setInputFiles('#bkFile', bad); await W(page, 300);
    ok('F başka dosya kayıtları silmiyor', (await state(page)).items.length === 5 && /yedeği değil/.test(await txt(page, '#tMsg')));
    const v1file = path.join(tmp, 'v1.json'); fs.writeFileSync(v1file, JSON.stringify({ app: 'odeme-takibi', v: 1, at: 1, s: V1 }));
    await page.setInputFiles('#bkFile', v1file); await W(page, 400);
    ok('F sürüm 1 yedek dosyası yükleniyor', (await state(page)).items.length === 8);
    await page.fill('#bTxt', JSON.stringify(own)); await page.click('#bLoad'); await W(page, 300);
    ok('F metinle yedek', (await state(page)).items.length === 5);
    await page.fill('#bTxt', JSON.stringify({ ekle: [{ id: 'yeni1', name: 'Spor salonu', kind: 'abone', amt: 900, day: 7, start: '2026-12', n: 0, pocket: 'banka' }] })); await page.click('#bLoad'); await W(page, 300);
    ok('F ekleme metni önce gösteriliyor', await sheet(page) && (await page.$$('#impL li')).length === 1);
    await page.click('#impOk'); await W(page, 300);
    ok('F ekleme metni ekliyor, diğerleri duruyor', (await state(page)).items.length === 6);
    await tab(page, 'home'); await page.evaluate(() => localStorage.removeItem('odeme-takibi-v1-bk')); await page.reload(); await W(page, 400);
    await page.click('#bkNx'); await W(page, 150);
    ok('F “Sonra” bir hafta erteliyor', !(await vis(page, '#bkN')) && +(await page.evaluate(() => localStorage.getItem('odeme-takibi-v1-bks'))) === NOW + 7 * 864e5);
    await tab(page, 'more'); await page.click('#wipeAll'); await W(page, 250);
    const w = (await state(page)).items.length; await page.click('#tUndo'); await W(page, 250);
    ok('F bütün kayıtları sil ve geri al', w === 0 && (await state(page)).items.length === 6);
    ok('F hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- G. calendar ---------- */
  { const { page, errs, close } = await open(url, { seed: pseed });
    const read = async dl => { const f = path.join(tmp, dl.suggestedFilename()); await dl.saveAs(f); return fs.readFileSync(f, 'utf8'); };
    await page.click('#v-home [data-due="t-kmh|m2026-12"]'); await W(page);
    const gc = await page.getAttribute('#sb a[href^="https://calendar.google.com"]', 'href');
    ok('G Google Takvim bağlantısı', /action=TEMPLATE/.test(gc) && /dates=20261230T070000Z\/20261230T073000Z/.test(gc) && /ctz=Europe%2FIstanbul/.test(gc), gc);
    let [dl] = await Promise.all([page.waitForEvent('download'), page.click('#sb [data-act=ics1]')]);
    let ics = await read(dl);
    ok('G tek ödeme: 30 Aralık 10:00, bir gün önce ve o gün', /DTSTART:20261230T070000Z/.test(ics) && /TRIGGER:-P1D/.test(ics) && /TRIGGER:PT0M/.test(ics) && /SUMMARY:Son ödeme günü: A Bankası ek hesap ₺780/.test(ics) && (ics.match(/BEGIN:VEVENT/g) || []).length === 1, ics.slice(0, 500));
    await esc(page);
    await tab(page, 'debt'); await page.click('[data-item="t-yap"]'); await W(page);
    [dl] = await Promise.all([page.waitForEvent('download'), page.click('#sb [data-act=icsI]')]); ics = await read(dl);
    ok('G bir borcun bütün taksitleri', (ics.match(/BEGIN:VEVENT/g) || []).length === 11 && /DTSTART:20270105T070000Z/.test(ics) && /DTSTART:20271109T070000Z/.test(ics), (ics.match(/DTSTART[^\r]*/g) || []).join(' '));
    await esc(page); await tab(page, 'more');
    [dl] = await Promise.all([page.waitForEvent('download'), page.click('#calAll')]); ics = await read(dl);
    const n = (ics.match(/BEGIN:VEVENT/g) || []).length;
    ok('G tümünü takvime ekle: 12 ayın ödemeleri', n >= 40 && n <= 70 && /END:VCALENDAR\r\n$/.test(ics), n);
    ok('G satırlar 75 baytı geçmiyor', ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
    ok('G hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- H. look: colours and text size ---------- */
  { const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v1-help': '1' } });
    await tab(page, 'more');
    await page.check('input[name=gRenk][value=d]', { force: true }); await page.check('input[name=gYazi][value=b]', { force: true }); await W(page, 150);
    await page.reload(); await W(page, 400);
    let L = await page.evaluate(() => ({ t: document.documentElement.dataset.theme, y: document.documentElement.dataset.yazi, bg: getComputedStyle(document.body).backgroundColor, tc: document.querySelector('meta[name=theme-color]').content }));
    ok('H koyu ve büyük yazı kalıyor', L.t === 'dark' && L.y === 'b' && L.bg === 'rgb(11, 15, 22)' && L.tc === '#0b0f16', JSON.stringify(L));
    await tab(page, 'more');
    await page.check('input[name=gRenk][value=a]', { force: true }); await page.check('input[name=gYazi][value=n]', { force: true }); await W(page, 150);
    L = await page.evaluate(() => ({ t: document.documentElement.dataset.theme || '', y: document.documentElement.dataset.yazi || '', k: ['renk', 'yazi'].map(k => localStorage.getItem('odeme-takibi-v1-' + k)) }));
    ok('H varsayılana dönünce ayarlar siliniyor', !L.t && !L.y && L.k.every(x => x === null), JSON.stringify(L));
    ok('H hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- I. 360 px in every look: nothing overflows or is cut ---------- */
  for (const [dark, yz, data] of [[false, false, 'örnek'], [true, true, 'örnek'], [false, true, 'bağlantı'], [true, false, 'bağlantı']]) {
    const seed = { 'odeme-takibi-v1-help': '1' }; if (yz) seed['odeme-takibi-v1-yazi'] = 'b'; if (data === 'bağlantı') seed['odeme-takibi-v2'] = JSON.stringify({ v: 2, items: PAYLOAD.items });
    const { page, errs, close } = await open(url, { seed, viewport: { width: 360, height: 760 }, dark });
    const tag = (dark ? 'koyu' : 'açık') + ' ' + (yz ? 'büyük' : 'normal') + ' ' + data;
    for (const t of ['home', 'plan', 'debt', 'cash', 'more']) {
      await tab(page, t); await page.evaluate(() => document.querySelectorAll('main details').forEach(d => d.open = true)); await W(page, 100);
      const o = await overflow(page); ok('I 360 px ' + tag + ' ' + t + ': taşma yok', ovOK(o), JSON.stringify(o));
    }
    await tab(page, 'plan'); for (let i = 0; i < 8; i++) await page.click('#next'); await W(page, 100);
    let o = await overflow(page); ok('I 360 px ' + tag + ' Ağustos 2027: taşma yok', ovOK(o) && (await txt(page, '#mon')) === 'Ağustos 2027' && await vis(page, '#today'), JSON.stringify(o));
    await page.click('#today'); await tab(page, 'home');
    const due = data === 'örnek' ? '#v-home .due:not(.ok) [data-due]' : '#v-home [data-due="t-kmh|m2026-12"]', item = data === 'örnek' ? '[data-item="s4"]' : '[data-item="t-kredi"]';
    for (const [what, go] of [['tür seçme', async () => page.click('#add')], ['kart formu', async () => { await page.click('#add'); await W(page, 150); await page.click('[data-cat=kart]'); }], ['taksit formu', async () => { await page.click('#add'); await W(page, 150); await page.click('[data-cat=kredi]'); await W(page, 100); await page.click('#sb .more summary'); }], ['ödeme', async () => { await page.click(due); await W(page, 100); await page.evaluate(() => { const d = document.getElementById('fixB'); if (d) d.open = true; }); }], ['borç', async () => { await tab(page, 'debt'); await page.click(item); await W(page, 100); await page.evaluate(() => { const d = document.getElementById('schedB'); if (d) d.open = true; }); }], ['rehber', async () => page.click('#helpB')]]) {
      await go(); await W(page, 200);
      o = await overflow(page); const d = await page.evaluate(() => { const e = document.querySelector('dialog[open]'); return e ? e.scrollWidth - e.clientWidth : -1; });
      ok('I 360 px ' + tag + ' ' + what + ' penceresi taşmıyor', d === 0 && ovOK(o), d + ' ' + JSON.stringify(o));
      if (shots && dark && yz && what === 'ödeme') await page.screenshot({ path: path.join(shots, 'o4-odeme-penceresi.png') });
      await esc(page); await tab(page, 'home');
    }
    if (shots && !dark && !yz) await page.screenshot({ path: path.join(shots, 'o5-360.png') });
    ok('I 360 px ' + tag + ': hata yok', !errs.length, errs.join(' | ')); await close();
  }
  { const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v1-help': '1' }, viewport: { width: 1280, height: 860 } });
    const o = await overflow(page); ok('I geniş ekran: taşma yok, menü solda', ovOK(o) && (await page.evaluate(() => document.getElementById('tabs').getBoundingClientRect().width)) < 120, JSON.stringify(o));
    if (shots) await page.screenshot({ path: path.join(shots, 'o6-genis.png') });
    ok('I geniş ekran: hata yok', !errs.length, errs.join(' | ')); await close(); }

  await b.close(); srv.close(); fs.rmSync(tmp, { recursive: true });
  for (const r of res) console.log(r[0], r[1], r[2] ? '— ' + r[2].slice(0, 300) : '');
  const bad = res.filter(r => r[0] !== 'OK  ').length;
  console.log(bad ? bad + ' FAILED' : 'ALL OK (' + res.length + ')');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
