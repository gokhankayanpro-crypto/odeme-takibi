// Ödeme Takibi in a real browser (Playwright, Chromium), with a fixed date (21 Aralık 2026 14:30, Istanbul).
// Usage: NODE_PATH=$(npm root -g) node test/smoke.js <app-folder> [version-1-folder|-] [screenshot-folder]
// With a version 1 folder (git show 35fd563:index.html > old/index.html), records written by version 1 are opened in both
// versions and the total debt and the month's figures must be the same.
// ONLY=A,B runs only those parts, so the parts can run side by side.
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
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), run = k => !ONLY.length || ONLY.includes(k);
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
  page.on('dialog', d => { errs.push('tarayıcı kutusu: ' + d.message()); d.dismiss(); });
  await page.goto(url); await page.waitForTimeout(o.wait || 700);
  return { page, errs, close: () => ctx.close() };
};
const txt = (page, sel) => page.evaluate(q => { const e = document.querySelector(q); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
const vis = (page, sel) => page.evaluate(q => { const e = document.querySelector(q); return !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'; }, sel);
const state = page => page.evaluate(() => JSON.parse(localStorage.getItem('odeme-takibi-v2') || 'null'));
const sheet = page => page.evaluate(() => document.getElementById('sh').open);
const tab = async (page, t) => { await page.click('#tabs [data-tab=' + t + ']'); await page.waitForTimeout(150); };
const esc = async page => { await page.keyboard.press('Escape'); await page.waitForTimeout(150); };
const W = (page, ms) => page.waitForTimeout(ms || 260);
const openAll = (page, sel) => page.evaluate(s => document.querySelectorAll(s + ' details').forEach(d => { d.open = true; }), sel);
const month = async (page, m) => { await tab(page, 'pay'); await page.click('#chips [data-pm="' + m + '"]'); await W(page); };
const item = async (page, id) => { await tab(page, 'home'); await openAll(page, '#v-home'); await page.click('#v-home [data-item="' + id + '"]'); await W(page); };
const menu = async page => { await tab(page, 'more'); await openAll(page, '#menu'); await W(page, 350); };
// the + window: open the group that holds this kind, then choose it
const pick = async (page, cat) => { await page.click('#add'); await W(page); await page.evaluate(c => { document.querySelector('#sb [data-cat=' + c + ']').closest('details').open = true; }, cat); await W(page, 330); await page.click('#sb [data-cat=' + cat + ']'); await W(page); };
const unfold = (page, sel) => page.evaluate(s => { const d = document.querySelector(s); if (d) d.open = true; }, sel);
const overflow = page => page.evaluate(() => {
  const W = document.documentElement.clientWidth, out = [];
  const inScroll = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const ox = getComputedStyle(p).overflowX; if (ox === 'auto' || ox === 'scroll' || ox === 'hidden') return true; } return false; };
  for (const e of document.querySelectorAll('body *')) {
    if (!e.getClientRects().length || e.closest('.confetti')) continue;
    const r = e.getBoundingClientRect(); if (r.width < 0.5 || r.height < 0.5) continue;
    if ((r.right > W + 1 || r.left < -1) && !inScroll(e)) out.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : '')) + ' ' + Math.round(r.left) + '…' + Math.round(r.right));
  }
  const clip = [...document.querySelectorAll('.l1,.l2 .a,.big,.rc b,.n b,.acd .v,.mnu .v,.itm b,.prow b,.chp,.plan .pv,.seg span,.tile span,.btn,.tabs button span,.bh b,.kv dd,.cmp b')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => (e.id || e.className) + ':' + e.textContent.slice(0, 24));
  return { doc: document.documentElement.scrollWidth - W, els: out.slice(0, 6), clip: clip.slice(0, 6) };
});
const ovOK = o => o.doc <= 0 && !o.els.length && !o.clip.length;
const debtAndMonth = async (page, v1) => {
  if (v1) {
    await page.click('#tabs [data-tab=debt]'); await page.waitForTimeout(200);
    const debt = await txt(page, '#debtTot');
    await page.click('#tabs [data-tab=home]'); await page.waitForTimeout(200);
    return { debt, left: await txt(page, '#left'), open: await txt(page, '#pgOpen') };
  }
  await tab(page, 'pay');
  return { debt: await txt(page, '#debtTot'), left: await txt(page, '#wSum .big'), open: await txt(page, '#left') };
};

(async () => {
  const srv = await serve(root), url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  b = await chromium.launch();
  const pseed = { 'odeme-takibi-v2': JSON.stringify({ v: 2, items: PAYLOAD.items }), 'odeme-takibi-v1-help': '1', 'odeme-takibi-v1-bk': String(NOW) };

  /* ---------- A. first visit ---------- */
  if (run('A')) { const { page, errs, close } = await open(url);
    ok('A ilk açılışta “Nasıl kullanılır?” açılıyor', await page.evaluate(() => document.getElementById('hdlg').open));
    if (shots) await page.screenshot({ path: path.join(shots, 'o0-rehber.png') });
    await page.click('#hOk'); await W(page, 150);
    ok('A rehber bir kez açılıyor', (await page.evaluate(() => localStorage.getItem('odeme-takibi-v1-help'))) === '1');
    ok('A sürüm ve tarihi yazıyor', /Sürüm \d+ · \d+ \S+ 20\d\d/.test(await txt(page, '#verT')), await txt(page, '#verT'));
    ok('A ortada net borç, altında kime borçlu olduğu', /^₺[\d.]+$/.test(await txt(page, '#debtTot')) && /Net borcun/.test(await txt(page, '#ring')) && (await page.$$('#debts details')).length >= 3 && /Kime borcun var\?/.test(await txt(page, '#debts')));
    ok('A ilk ekranda ödenmiş ödeme yok', !(await page.$('#v-home .due.ok, #v-home .prow')) && !/ödendi/i.test(await txt(page, '#debts')));
    ok('A örneklerde gecikmiş ödeme ve yedek hatırlatması yok', !(await page.$('.due.late')) && !(await vis(page, '#bkN')) && await vis(page, '#sampleNote'));
    ok('A başlıkta bugün', (await txt(page, '#ttlSub')) === '21 Aralık Pazartesi', await txt(page, '#ttlSub'));
    if (shots) await page.screenshot({ path: path.join(shots, 'o1-borcum.png'), fullPage: true });
    await page.click('#debts summary'); await W(page, 400);
    ok('A bir banka açılınca borçları görünüyor', await page.evaluate(() => { const d = document.querySelector('#debts details[open]'); return !!d && d.querySelectorAll('.itm').length > 0 && d.querySelector('.itm').getClientRects().length > 0; }));
    await tab(page, 'pay'); ok('A Ödemeler: aylar ve ödenecekler, ödenmiş yok', (await page.$$('#chips .chp')).length === 12 && (await page.$$('#up .due')).length > 0 && !(await page.$('#up .due.ok')));
    await tab(page, 'done'); ok('A Ödenenler ayrı sayfada, ay ay', (await page.$$('#done details')).length >= 2 && await vis(page, '#done .prow'));
    await tab(page, 'more'); await page.click('#menu [data-page=ana]'); await W(page);
    ok('A Menü › Borç analizi: cevap satırda, ayrıntı kapalı', await vis(page, '#v-ana') && await vis(page, '#back') && (await page.$$('#v-ana details:not([hidden])')).length >= 3 && !(await page.$('#v-ana details[open]')) && /Son taksit [A-ZÇĞİÖŞÜa-zçğıöşü]+ \d{4}/.test(await txt(page, '#endS')), await txt(page, '#v-ana'));
    await page.click('#planD summary'); await W(page, 400); ok('A satıra dokununca 12 ay açılıyor', await vis(page, '#plan li') && (await page.$$('#plan li')).length === 12);
    const pbs = await page.evaluate(() => [...document.querySelectorAll('#plan .pb')].map(e => Math.round(e.getBoundingClientRect().width))); ok('A 12 ayın çubukları aynı ölçekte', new Set(pbs).size === 1 && pbs[0] > 60, pbs.join(' '));
    await page.click('#back'); await W(page); ok('A geri düğmesi Menü’ye dönüyor', await vis(page, '#v-more') && (await txt(page, '#ttl')) === 'Menü');
    ok('A Menü üç başlık altında', (await page.evaluate(() => [...document.querySelectorAll('#menu .mg')].map(h => h.textContent).join(','))) === 'Param,Ayarlar,Yardım');
    await page.click('#menu [data-page=cash]'); await W(page); ok('A Menü › Gelir ve harcama', await vis(page, '#v-cash') && (await txt(page, '#mon')) === 'Aralık 2026');
    ok('A Gaz Takip bağlantısı', (await page.getAttribute('#gtLink', 'href')) === 'https://gokhankayanpro-crypto.github.io/gaz-takip/');
    ok('A sözlük dolu', (await page.$$('#glList details')).length >= 25);
    await page.reload(); await W(page, 500);
    ok('A yeniden açılınca rehber açılmıyor', !(await page.evaluate(() => document.getElementById('hdlg').open)));
    await page.click('#helpB'); await W(page, 100); ok('A üstteki ? rehberi açıyor', await page.evaluate(() => document.getElementById('hdlg').open)); await page.click('#hX');
    ok('A hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- B. records of version 1 move over without loss ---------- */
  if (run('B')) { const v1seed = { 'odeme-takibi-v1': JSON.stringify(V1), 'odeme-takibi-v1-help': '1', 'odeme-takibi-v1-ver': '13' };
    const { page, errs, close } = await open(url, { seed: v1seed });
    const s = await state(page), v1 = await page.evaluate(() => localStorage.getItem('odeme-takibi-v1'));
    ok('B sürüm 2 kaydı yazıldı, eskisi duruyor', !!s && s.v === 2 && s.items.length === 8 && v1 === JSON.stringify(V1), s && s.items.length);
    const ty = Object.fromEntries(s.items.map(i => [i.id, i.type + ':' + i.cat]));
    ok('B türler', JSON.stringify(ty) === JSON.stringify({ k1: 'taksit:yap', kr: 'aylik:kira', el: 'aylik:elektrik', tt: 'taksit:alis', ab: 'taksit:aile', kk: 'kart:kart', km: 'kmh:kmh', tk: 'tek:tek' }), JSON.stringify(ty));
    const k1 = s.items.find(i => i.id === 'k1'), tt = s.items.find(i => i.id === 'tt'), kk = s.items.find(i => i.id === 'kk');
    ok('B önceden ödenmiş taksitler', k1.done === 8 && tt.done === 6 && s.since === '2026-11', k1.done + ' ' + tt.done + ' ' + s.since);
    ok('B kısmi ödeme ve tarihli ödeme taşındı', JSON.stringify(s.pays.tt.k7) === JSON.stringify([{ a: 1000, d: '2026-12-10' }]) && s.pays.k1.k9[0].t === 1 && s.pays.k1.k9[0].d === '2026-12-05', JSON.stringify(s.pays.tt));
    ok('B kart ekstreleri ve ödemesi', kk.st.length === 2 && kk.st[1].due === '2026-12-18' && kk.st[1].a === 1800 && kk.bal === 9000 && s.pays.kk['s2026-11-18'][0].a === 1600, JSON.stringify(kk));
    ok('B ek hesap borcu ve bu aya özel fatura', s.items.find(i => i.id === 'km').bal === 6000 && s.items.find(i => i.id === 'el').per['2026-12'].a === 910);
    const f = await debtAndMonth(page);
    ok('B net borç ' + V1DEBT, f.debt === V1DEBT, JSON.stringify(f));
    ok('B önceki aylardan gecikmiş görünmüyor', (await page.evaluate(() => [...document.querySelectorAll('#up .due.late [data-due]')].every(e => /2026-12|k\d+$/.test(e.dataset.due)))));
    if (old) {
      const srv2 = await serve(old), url2 = 'http://127.0.0.1:' + srv2.address().port + '/index.html';
      const A = await open(url2, { seed: v1seed }); const fa = await debtAndMonth(A.page, true); await A.close(); srv2.close();
      ok('B sürüm 1 ile aynı rakamlar (borç, ay sonu, kalan)', JSON.stringify(fa) === JSON.stringify(f), JSON.stringify(fa) + ' ≠ ' + JSON.stringify(f));
    }
    await page.reload(); await W(page, 400);
    ok('B ikinci açılışta sürüm 2 kaydından', JSON.stringify(await state(page)) === JSON.stringify(s));
    ok('B hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- C. records from a link: shown first, then added; undo ---------- */
  if (run('C')) { const seed = { 'odeme-takibi-v2': JSON.stringify({ v: 2, items: [
      { id: 'eski1', type: 'kart', cat: 'kart', name: 'Eski A kartı', bank: 'A bankası', lim: 1000, bal: 500 },
      { id: 'eski2', type: 'aylik', cat: 'telefon', name: 'Telefon faturası', amt: 600, day: 20, from: '2026-12' },
      { id: 'eski3', type: 'aylik', cat: 'kira', name: 'Kira', amt: 9000, day: 5, from: '2026-12' }], pays: { eski3: { 'm2026-12': [{ a: 9000, d: '2026-12-05', t: 1 }] } } }), 'odeme-takibi-v1-help': '1' };
    const { page, errs, close } = await open(url + '#veri=' + b64(PAYLOAD), { seed });
    ok('C bağlantı açılınca önce gösteriliyor', await sheet(page) && (await page.$$('#impL li')).length === 5 && (await page.evaluate(() => location.hash)) === '');
    const sim = await page.evaluate(() => [...document.querySelectorAll('#sb input[data-rm]')].map(i => i.dataset.rm + ':' + i.checked));
    ok('C aynı bankadaki ve aynı türdeki eski kayıtlar işaretli, kira yok', JSON.stringify(sim) === JSON.stringify(['eski1:true', 'eski2:true']), JSON.stringify(sim));
    ok('C dokunulmayacak kayıt söyleniyor', /Diğer 1 kaydına \(Kira\) dokunulmaz/.test(await txt(page, '#sb')));
    await page.click('#impOk'); await W(page, 300);
    let s = await state(page);
    ok('C eklendi, eskiler kaldırıldı, kira kaldı', s.items.map(i => i.id).sort().join(',') === 'eski3,t-fatura,t-kart,t-kmh,t-kredi,t-yap' && /5 kayıt eklendi, 2 eski kayıt kaldırıldı/.test(await txt(page, '#tMsg')), s.items.map(i => i.id).join(','));
    ok('C net borç ' + PDEBT + ', 3 yere', (await txt(page, '#debtTot')) === PDEBT && /3 yere borcun var/.test(await txt(page, '#ring')), await txt(page, '#ring'));
    ok('C borçlular büyükten küçüğe', (await page.evaluate(() => [...document.querySelectorAll('#debts summary .n b')].map(b => b.textContent).join(','))) === 'C Bankası,A Bankası,B Bankası', await txt(page, '#debts'));
    ok('C banka altında adı tekrar etmiyor', /Ek hesap ₺19\.900/.test(await page.evaluate(() => document.querySelector('[data-item="t-kmh"]').innerText.replace(/\s+/g, ' '))) || /Ek hesap/.test(await txt(page, '[data-item="t-kmh"] b')), await txt(page, '[data-item="t-kmh"]'));
    const al = await txt(page, '#alerts');
    ok('C uyarılar kısa ve rakamlı', /^A Bankası ek hesap: para yatır30 Aralık’a kadar en az ₺680 yatır, yoksa limit aşılır$/.test(al), al);
    ok('C uyarı borçluların altında', await page.evaluate(() => document.getElementById('alerts').getBoundingClientRect().top > document.getElementById('debts').getBoundingClientRect().top));
    ok('C yapılandırılan kartta fazladan borç kendi satırında', /Kartta ₺1\.490 daha görünüyor, ekstreni kontrol et/.test(await txt(page, '[data-item="t-yap"]')), await txt(page, '[data-item="t-yap"]'));
    ok('C halkada üç renk, toplamı borçluların toplamı', (await page.$$('#ring .sg')).length === 3 && (await page.evaluate(() => [...document.querySelectorAll('#debts summary .v')].reduce((t, e) => t + +e.textContent.replace(/[^\d]/g, ''), 0))) === 72409);
    await page.click('#ring .rc'); await W(page);
    ok('C net borç nasıl hesaplandı', await sheet(page) && /Bugün hepsini kapatsan yaklaşık ₺62\.410/.test(await txt(page, '#sb')), await txt(page, '#sb')); await esc(page);
    ok('C bu ay kalan: 950 + 780', (await txt(page, '#left')) === '₺1.730', await txt(page, '#left'));
    ok('C en pahalı borç sırası', (await page.evaluate(() => [...document.querySelectorAll('#cost b')].map(b => b.textContent).join(','))) === 'A Bankası ek hesap,C Bankası kredi,A Bankası kartı');
    ok('C kapatma farkı ve bitişler', /fark ₺9\.999/.test(await txt(page, '#cost')) && /9 Kasım 2027, ₺510/.test(await txt(page, '#ends')) && /Ağu 2028/.test(await txt(page, '#ends')), await txt(page, '#ends'));
    await month(page, '2027-01');
    ok('C Ocak: kira 9000 + 1000 + 2000 + 1000 + ≈800 + ≈1034,80', (await txt(page, '#left')) === '≈ ₺14.834,80', await txt(page, '#left'));
    ok('C Ocak sırası', (await page.evaluate(() => [...document.querySelectorAll('#up .dh b')].map(b => b.textContent).join(','))) === '5 Ocak Salı,11 Ocak Pazartesi,18 Ocak Pazartesi,28 Ocak Perşembe,29 Ocak Cuma');
    await page.evaluate(() => document.getElementById('tUndo').click()); await W(page, 300);
    s = await state(page);
    ok('C geri al eski hale döndürüyor', s.items.map(i => i.id).sort().join(',') === 'eski1,eski2,eski3', s.items.map(i => i.id).join(','));
    await page.goto(url + '#veri=' + b64(PAYLOAD)); await W(page, 600); await page.click('#impOk'); await W(page, 300);
    await menu(page); ok('C önceki hal kutusu görünüyor', await vis(page, '#prevBox'));
    await page.click('#prevB'); await W(page, 200); ok('C önceki hal uygulamanın kendi penceresinde soruluyor', await sheet(page) && /Önceki hale dönülsün mü\?/.test(await txt(page, '#sb')), await txt(page, '#sb'));
    await page.click('#askY'); await W(page, 300);
    ok('C önceki hali geri yükle', (await state(page)).items.map(i => i.id).sort().join(',') === 'eski1,eski2,eski3');
    await page.goto(url + '#ekle=' + b64({ ekle: [{ id: 'yeni1', name: 'Spor salonu', kind: 'abone', amt: 900, day: 7, start: '2026-12', n: 0, pocket: 'banka' }, { id: 'yeni2', name: 'D kredisi', kind: 'kredi', bank: 'D Bankası', amt: 1000, day: 3, start: '2026-10', n: 10, pocket: 'banka' }] })); await W(page, 600);
    await page.click('#impOk'); await W(page, 300); s = await state(page);
    const y2 = s.items.find(i => i.id === 'yeni2');
    ok('C sürüm 1 bağlantısı: bu aydan önceki taksitler ödenmiş', s.items.some(i => i.id === 'yeni1' && i.cat === 'abone') && y2 && y2.type === 'taksit' && y2.done === 2, JSON.stringify(y2));
    await page.goto(url + '#veri=bozuk!!'); await W(page, 500);
    ok('C bozuk bağlantı bir şey değiştirmiyor', !(await sheet(page)) && (await state(page)).items.length === s.items.length);
    const gz = o => require('zlib').gzipSync(JSON.stringify(o), { level: 9 }).toString('base64url'), pk = gz(PAYLOAD), before = JSON.stringify(await state(page));
    await page.goto(url + '#veri=' + b64(PAYLOAD)); await W(page, 500); const list = await txt(page, '#impL'); await esc(page);
    await page.goto(url + '#veri=' + pk); await W(page, 600);
    ok('C kısa (paketli) bağlantı aynı kayıtları gösteriyor', await sheet(page) && (await txt(page, '#impL')) === list && pk.length < b64(PAYLOAD).length, pk.length + ' / ' + b64(PAYLOAD).length); await esc(page);
    let wrong = 0; for (const at of [0.2, 0.45, 0.7, 0.93]) { const i = Math.floor(pk.length * at), x = pk.slice(0, i) + (pk[i] === 'A' ? 'B' : 'A') + pk.slice(i + 1);
      await page.goto(url + '#veri=' + x); await W(page, 350); if (await sheet(page) || !/okunamadı/.test(await txt(page, '#tMsg'))) wrong++; }
    await page.goto(url + '#veri=' + pk.slice(0, -20)); await W(page, 350); if (await sheet(page)) wrong++;
    ok('C bir harfi bozuk ya da eksik kısa bağlantı eklenmiyor', !wrong && JSON.stringify(await state(page)) === before, wrong);
    ok('C hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- D. paying; paid ones move to Ödenenler ---------- */
  if (run('D')) { const { page, errs, close } = await open(url, { seed: pseed });
    await tab(page, 'pay'); await page.click('#up [data-ck="t-fatura|m2026-12"]'); await W(page, 450);
    let s = await state(page);
    ok('D tek dokunuşla ödendi', s.pays['t-fatura']['m2026-12'][0].a === 950 && s.pays['t-fatura']['m2026-12'][0].t === 1 && /D Telekom faturası ödendi, Ödenenler’e geçti/.test(await txt(page, '#tMsg')) && (await page.evaluate(() => window.__vib.length)) > 0);
    ok('D ödenen Ödemeler’den kalktı, Ödenenler’e geçti', !(await page.$('#up [data-due="t-fatura|m2026-12"]')) && !!(await page.$('#done [data-due="t-fatura|m2026-12"]')) && (await txt(page, '#left')) === '₺780', await txt(page, '#left'));
    await page.click('#tUndo'); await W(page);
    ok('D geri al', (await txt(page, '#left')) === '₺1.730' && !(await state(page)).pays['t-fatura']);
    await page.click('#up [data-due="t-fatura|m2026-12"]'); await W(page);
    ok('D ödeme penceresi: tutar, gün, tek düğme', /₺950/.test(await txt(page, '#sb .dtop')) && /28 Aralık Pazartesi/.test(await txt(page, '#sb .dtop')) && await vis(page, '#sb [data-act=payfull]') && /Son gün gece yarısı/.test(await txt(page, '#sb')));
    await unfold(page, '#othD'); await W(page); await page.fill('#pAmt', '500'); await page.click('#othD [data-act=pay]'); await W(page, 400);
    ok('D bir kısmı ödendi', /₺500 ödendi, ₺450 kaldı/.test(await txt(page, '#up [data-due="t-fatura|m2026-12"]')), await txt(page, '#up [data-due="t-fatura|m2026-12"]'));
    await page.click('#up [data-due="t-fatura|m2026-12"]'); await W(page); await page.click('#sb [data-act=payfull]'); await W(page, 400);
    ok('D kalanı da ödendi', !(await page.$('#up [data-due="t-fatura|m2026-12"]')) && /₺950/.test(await txt(page, '#done [data-due="t-fatura|m2026-12"]')));
    await tab(page, 'done'); await page.click('#done [data-due="t-fatura|m2026-12"]'); await W(page); await page.click('#sb [data-act=unpay]'); await W(page, 400); await esc(page);
    ok('D Ödenenler’den geri alınabiliyor', !!(await page.$('#up [data-due="t-fatura|m2026-12"]')));
    await tab(page, 'pay'); await page.click('#up [data-due="t-kmh|m2026-12"]'); await W(page);
    ok('D ek hesap penceresi limit uyarısı', /Yatırmazsan limit ₺680 aşılır/.test(await txt(page, '#sb')), await txt(page, '#sb .nt'));
    await page.fill('#pAmt', '2.000'); await W(page, 100);
    ok('D fazlası borçtan düşer ipucu', /fazladan ₺1\.220 avans borcundan düşer/.test(await txt(page, '#pHint')), await txt(page, '#pHint'));
    await page.click('#payBox [data-act=pay]'); await W(page, 400);
    ok('D ek hesap borcu 19.900 − 1.220', /₺18\.680/.test(await txt(page, '[data-item="t-kmh"]')), await txt(page, '[data-item="t-kmh"]'));
    await month(page, '2027-01'); await page.click('#up [data-ck="t-kart|s2027-01-18"]'); await W(page);
    ok('D kart: dokununca ödeme penceresi', await sheet(page) && /Asgari ₺1\.000/.test(await txt(page, '#sb')));
    await page.click('#payBox [data-act=pay]'); await W(page, 400);
    ok('D kart asgarisi ödendi, borç düştü', /asgari karşılandı/.test(await txt(page, '#tMsg')) && (await state(page)).pays['t-kart']['s2027-01-18'][0].a === 1000 && /₺4\.000/.test(await txt(page, '[data-item="t-kart"]')), await txt(page, '[data-item="t-kart"]'));
    await month(page, '2027-02');
    ok('D şubat tahmini asgari', /≈ ₺1\.000/.test(await txt(page, '#up [data-due="t-kart|e2027-02"]')), await txt(page, '#up [data-due="t-kart|e2027-02"]'));
    await page.click('#up [data-due="t-kart|e2027-02"]'); await W(page); await unfold(page, '#fixB'); await W(page);
    await page.fill('#xE', '4.200'); await page.fill('#xA', '840'); await page.fill('#xD', '2027-02-18'); await page.fill('#xC', '2027-02-08'); await page.click('#sb [data-act=fix]'); await W(page);
    s = await state(page);
    ok('D gerçek ekstre yazıldı', JSON.stringify(s.items.find(i => i.id === 't-kart').st[1]) === JSON.stringify({ due: '2027-02-18', cut: '2027-02-08', e: 4200, a: 840 }) && /dönem borcu ₺4\.200/.test(await txt(page, '#sb')));
    await esc(page);
    await item(page, 't-yap'); await unfold(page, '#schedB'); await W(page);
    ok('D önceden ödenmiş taksit', /Önceden ödendi/.test(await txt(page, '#sb [data-due="t-yap|k1"]')));
    await page.click('#sb [data-due="t-yap|k3"]'); await W(page); await unfold(page, '#fixB'); await W(page);
    await page.fill('#xD', '2027-02-09'); await page.click('#sb [data-act=fix]'); await W(page);
    ok('D taksit tarihi değişti', (await state(page)).items.find(i => i.id === 't-yap').ov['3'].d === '2027-02-09');
    await esc(page);
    ok('D hata yok', !errs.length, errs.join(' | ')); await close(); }
  if (run('D')) { const { page, errs, close } = await open(url, { seed: pseed });
    await tab(page, 'pay'); for (const id of ['t-fatura|m2026-12', 't-kmh|m2026-12']) { await page.click('#up [data-ck="' + id + '"]'); await W(page, 450); }
    const st = await page.evaluate(() => ({ conf: !!document.querySelector('.confetti'), toast: document.getElementById('tMsg').textContent, up: document.getElementById('up').textContent }));
    ok('D ay bitince kutlama', st.conf && /Tebrikler! Bu ayın bütün ödemeleri yapıldı\./.test(st.toast) && /Bu ay bitti/.test(st.up), JSON.stringify(st));
    ok('D hata yok (kutlama)', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- E. adding and editing with the forms ---------- */
  if (run('E')) { const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v1-help': '1' } });
    await page.click('#add'); await W(page);
    ok('E + düğmesi: dört başlık, ilki açık, 17 tür', (await page.$$('#sb .pk')).length === 4 && (await page.$$('#sb .pk[open]')).length === 1 && (await page.$$('#sb .tile')).length === 17 && await vis(page, '#sb [data-cat=kart]') && !(await page.evaluate(() => document.querySelector('#sb [data-cat=telefon]').checkVisibility({ contentVisibilityAuto: true }))));
    await page.click('#sb .pk:nth-of-type(3) summary'); await W(page, 400);
    ok('E bir başlık açılınca öbürü kapanıyor', (await page.$$('#sb .pk[open]')).length === 1 && await page.evaluate(() => document.querySelector('#sb .pk[open] [data-cat=telefon]') !== null)); await esc(page);
    await pick(page, 'yap');
    ok('E banka borcunda önce banka soruluyor', await page.evaluate(() => document.querySelector('#sb .fg input').id === 'fBank') && !(await page.evaluate(() => document.getElementById('fName').checkVisibility({ contentVisibilityAuto: true }))));
    await page.click('#sb [data-act=save]'); await W(page);
    ok('E bankasız kaydedilmiyor', /Hangi banka/.test(await txt(page, '#fErr')) && await sheet(page));
    await page.fill('#fBank', 'B Bankası'); await page.fill('#fAmt', '1.100'); await page.fill('#fN', '24'); await page.fill('#fDone', '24'); await page.fill('#fNext', '2027-01-06');
    await page.click('#sb [data-act=save]'); await W(page);
    ok('E hata: ödenmiş taksit toplamdan az olmalı', /toplamdan az olmalı/.test(await txt(page, '#fErr')));
    await page.fill('#fDone', '1'); await openAll(page, '#sb'); await W(page); await page.fill('#fStepK', '7'); await page.fill('#fStepA', '800'); await page.fill('#fLast', '805'); await W(page, 100);
    ok('E hesap: 23 taksit, 5 × 1100 + 17 × 800 + 805, Kasım 2028', /23 taksit kalıyor · kalan toplam ₺19\.905 · son taksit Kasım 2028/.test(await txt(page, '#fCalc')), await txt(page, '#fCalc'));
    await page.click('#sb [data-act=save]'); await W(page);
    let s = await state(page);
    ok('E eklendi, örnekler silindi', !s.sample && s.items.length === 1 && /Örnek kayıtlar silindi/.test(await txt(page, '#tMsg')));
    const y = s.items[0];
    ok('E adı kendiliğinden yazıldı', y.name === 'B Bankası yapılandırma' && y.bank === 'B Bankası', y.name);
    ok('E yapılandırma kaydı', y.type === 'taksit' && y.n === 24 && y.done === 1 && y.firstM === '2026-12' && y.day === 6 && JSON.stringify(y.steps) === '[{"k":7,"a":800}]' && y.ov['24'].a === 805, JSON.stringify(y));
    await pick(page, 'kart');
    await page.click('#sb [data-b="Akbank"]'); await W(page, 100);
    ok('E banka düğmesi seçiliyor, adı öneriliyor', (await page.inputValue('#fBank')) === 'Akbank' && (await page.getAttribute('#sb [data-b="Akbank"]', 'aria-pressed')) === 'true' && (await page.getAttribute('#fName', 'placeholder')) === 'Akbank kredi kartı', await page.getAttribute('#fName', 'placeholder'));
    await openAll(page, '#sb'); await W(page);
    await page.fill('#fName', 'Deneme kartı'); await page.fill('#fBank', 'A Bankası'); await page.fill('#fLim', '12.000'); await page.fill('#fAvail', '3.000,50'); await page.fill('#fCut', '8'); await page.fill('#fDueDay', '18'); await page.fill('#fA', '1.800'); await page.fill('#fSD', '2027-01-18'); await W(page, 100);
    ok('E kart: borç hesabı', /Borcun: ₺8\.999,50/.test(await txt(page, '#fCalc')), await txt(page, '#fCalc'));
    await page.click('#sb [data-act=save]'); await W(page);
    await pick(page, 'kmh'); await openAll(page, '#sb'); await W(page);
    await page.fill('#fBank', 'A Bankası'); await page.fill('#fLim', '20000'); await page.fill('#fAvail', '500'); await page.fill('#fRate', '4'); await page.fill('#fI', '600'); await page.fill('#fT', '180'); await page.fill('#fND', '2026-12-30');
    await page.click('#sb [data-act=save]'); await W(page);
    await pick(page, 'telefon'); await openAll(page, '#sb'); await W(page);
    ok('E fatura: adı ve tahmini hazır', (await page.inputValue('#fName')) === 'Telefon faturası' && await page.isChecked('#fEst'));
    await page.fill('#fBank', 'D Telekom'); await page.fill('#fAmt', '800'); await page.fill('#fDay', '28'); await page.fill('#fCurA', '950,40');
    await page.click('#sb [data-act=save]'); await W(page);
    await pick(page, 'tek');
    await page.fill('#fName', 'Arkadaşa borç'); await page.click('#sb [data-act=save]'); await W(page);
    ok('E tek seferlik: tutar istenir', /Tutarı yaz/.test(await txt(page, '#fErr')));
    await page.fill('#fAmt', '500'); await page.fill('#fDue', '2026-12-25'); await page.click('#sb [data-act=save]'); await W(page);
    s = await state(page);
    ok('E beş kayıt', s.items.map(i => i.type).join(',') === 'taksit,kart,kmh,aylik,tek', s.items.map(i => i.type).join(','));
    const k = s.items.find(i => i.type === 'kmh'), c = s.items.find(i => i.type === 'kart');
    ok('E adlar', s.items.map(i => i.name).join(',') === 'B Bankası yapılandırma,Deneme kartı,A Bankası avans hesap,Telefon faturası,Arkadaşa borç', s.items.map(i => i.name).join(','));
    ok('E avans hesap ve kart', k.bal === 19500 && k.rate === 4 && k.per['2026-12'].i === 600 && c.bal === 8999.5 && c.st[0].cut === '2027-01-08', JSON.stringify([k, c]));
    ok('E bu ay kalan: 950,40 + 780 + 500', (await txt(page, '#left')) === '₺2.230,40', await txt(page, '#left'));
    ok('E net borç: 19.905 + 8.999,50 + 19.500 + 500', (await txt(page, '#debtTot')) === '₺48.905', await txt(page, '#debtTot'));
    await item(page, y.id); await page.click('#sb [data-act=edit]'); await W(page);
    ok('E düzenleme formu dolu', (await page.inputValue('#fNext')) === '2027-01-06' && (await page.inputValue('#fStepA')) === '800');
    await page.fill('#fAmt', '1.300'); await page.click('#sb [data-act=save]'); await W(page);
    s = await state(page);
    ok('E düzenlendi, plan korunuyor', s.items[0].amt === 1300 && s.items[0].ov['24'].a === 805 && s.items[0].firstM === '2026-12');
    await item(page, y.id); await page.click('#sb [data-act=del]'); await W(page);
    ok('E silindi', (await state(page)).items.length === 4 && /silindi/.test(await txt(page, '#tMsg')));
    await page.click('#tUndo'); await W(page);
    ok('E silme geri alındı', (await state(page)).items.length === 5);
    ok('E hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- F. backup ---------- */
  if (run('F')) { const own = { v: 2, items: PAYLOAD.items };
    const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v2': JSON.stringify(own), 'odeme-takibi-v1-help': '1' } });
    ok('F kendi kayıtlarında yedek hatırlatması', await vis(page, '#bkN') && /Henüz yedek almadın/.test(await txt(page, '#bkNt')), await txt(page, '#bkNt'));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkNdl')]);
    const f = path.join(tmp, 'yedek.json'); await dl.saveAs(f);
    const bk = JSON.parse(fs.readFileSync(f, 'utf8'));
    ok('F yedek dosyası', bk.app === 'odeme-takibi' && bk.v === 2 && bk.at === NOW && bk.s.items.length === 5 && /odeme-takibi-yedek-2026-12-21\.json/.test(dl.suggestedFilename()), dl.suggestedFilename());
    ok('F yedekten sonra hatırlatma kalkıyor', !(await vis(page, '#bkN')));
    ok('F son yedek tarihi menüde', /Son yedek: 21 Aralık 2026/.test(await txt(page, '#bkLast')), await txt(page, '#bkLast'));
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('odeme-takibi-v2')); s.items = s.items.slice(0, 2); localStorage.setItem('odeme-takibi-v2', JSON.stringify(s)); });
    await page.reload(); await W(page, 400); await menu(page);
    await page.setInputFiles('#bkFile', f); await W(page, 400);
    ok('F yedek yüklemeden önce soruyor', await sheet(page) && /Yedek yüklensin mi\?/.test(await txt(page, '#sb')) && (await state(page)).items.length === 2, await txt(page, '#sb'));
    await page.click('#askY'); await W(page, 300);
    ok('F dosyadan yükleme', (await state(page)).items.length === 5 && /Yedek yüklendi/.test(await txt(page, '#tMsg')));
    const bad = path.join(tmp, 'baska.json'); fs.writeFileSync(bad, '{"x":1}');
    await page.setInputFiles('#bkFile', bad); await W(page, 300);
    ok('F başka dosya kayıtları silmiyor', (await state(page)).items.length === 5 && /yedeği değil/.test(await txt(page, '#tMsg')));
    const v1file = path.join(tmp, 'v1.json'); fs.writeFileSync(v1file, JSON.stringify({ app: 'odeme-takibi', v: 1, at: 1, s: V1 }));
    await page.setInputFiles('#bkFile', v1file); await W(page, 400); await page.click('#askY'); await W(page, 300);
    ok('F sürüm 1 yedek dosyası yükleniyor', (await state(page)).items.length === 8);
    await openAll(page, '#menu'); await page.fill('#bTxt', JSON.stringify(own)); await page.click('#bLoad'); await W(page, 300); await page.click('#askY'); await W(page, 300);
    ok('F metinle yedek', (await state(page)).items.length === 5 && (await page.inputValue('#bTxt')) === '');
    await openAll(page, '#menu'); await page.fill('#bTxt', JSON.stringify({ ekle: [{ id: 'yeni1', name: 'Spor salonu', kind: 'abone', amt: 900, day: 7, start: '2026-12', n: 0, pocket: 'banka' }] })); await page.click('#bLoad'); await W(page, 300);
    ok('F ekleme metni önce gösteriliyor', await sheet(page) && (await page.$$('#impL li')).length === 1);
    await page.click('#impOk'); await W(page, 300);
    ok('F ekleme metni ekliyor, diğerleri duruyor', (await state(page)).items.length === 6);
    await page.evaluate(() => localStorage.removeItem('odeme-takibi-v1-bk')); await page.reload(); await W(page, 400);
    await page.click('#bkNx'); await W(page, 150);
    ok('F “Sonra” bir hafta erteliyor', !(await vis(page, '#bkN')) && +(await page.evaluate(() => localStorage.getItem('odeme-takibi-v1-bks'))) === NOW + 7 * 864e5);
    await menu(page); await page.click('#wipeAll'); await W(page, 250); await page.click('#sb .acts [data-act=close]'); await W(page, 250);
    ok('F bütün kayıtları sil: Vazgeç hiçbir şey silmiyor', !(await sheet(page)) && (await state(page)).items.length === 6);
    await page.click('#wipeAll'); await W(page, 250); await page.click('#askY'); await W(page, 250);
    const w = (await state(page)).items.length; await page.click('#tUndo'); await W(page, 250);
    ok('F bütün kayıtları sil ve geri al', w === 0 && (await state(page)).items.length === 6);
    ok('F hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- G. calendar ---------- */
  if (run('G')) { const { page, errs, close } = await open(url, { seed: pseed });
    const read = async dl => { const f = path.join(tmp, dl.suggestedFilename()); await dl.saveAs(f); return fs.readFileSync(f, 'utf8'); };
    await tab(page, 'pay'); await page.click('#up [data-due="t-kmh|m2026-12"]'); await W(page); await unfold(page, '#detB'); await W(page);
    const gc = await page.getAttribute('#sb a[href^="https://calendar.google.com"]', 'href');
    ok('G Google Takvim bağlantısı', /action=TEMPLATE/.test(gc) && /dates=20261230T070000Z\/20261230T073000Z/.test(gc) && /ctz=Europe%2FIstanbul/.test(gc), gc);
    let [dl] = await Promise.all([page.waitForEvent('download'), page.click('#sb [data-act=ics1]')]);
    let ics = await read(dl);
    ok('G tek ödeme: 30 Aralık 10:00, bir gün önce ve o gün', /DTSTART:20261230T070000Z/.test(ics) && /TRIGGER:-P1D/.test(ics) && /TRIGGER:PT0M/.test(ics) && /SUMMARY:Son ödeme günü: A Bankası ek hesap ₺780/.test(ics) && (ics.match(/BEGIN:VEVENT/g) || []).length === 1);
    await esc(page); await item(page, 't-yap');
    [dl] = await Promise.all([page.waitForEvent('download'), page.click('#sb [data-act=icsI]')]); ics = await read(dl);
    ok('G bir borcun bütün taksitleri', (ics.match(/BEGIN:VEVENT/g) || []).length === 11 && /DTSTART:20270105T070000Z/.test(ics) && /DTSTART:20271109T070000Z/.test(ics), (ics.match(/DTSTART[^\r]*/g) || []).join(' '));
    await esc(page); await menu(page);
    [dl] = await Promise.all([page.waitForEvent('download'), page.click('#calAll')]); ics = await read(dl);
    const n = (ics.match(/BEGIN:VEVENT/g) || []).length;
    ok('G tümünü takvime ekle: 12 ayın ödemeleri', n >= 40 && n <= 70 && /END:VCALENDAR\r\n$/.test(ics), n);
    ok('G satırlar 75 baytı geçmiyor', ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
    ok('G hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- H. look ---------- */
  if (run('H')) { const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v1-help': '1' } });
    await menu(page);
    await page.check('input[name=gRenk][value=d]', { force: true }); await page.check('input[name=gYazi][value=b]', { force: true }); await W(page, 150);
    await page.reload(); await W(page, 400);
    let L = await page.evaluate(() => ({ t: document.documentElement.dataset.theme, y: document.documentElement.dataset.yazi, bg: getComputedStyle(document.body).backgroundColor, tc: document.querySelector('meta[name=theme-color]').content }));
    ok('H koyu ve büyük yazı kalıyor', L.t === 'dark' && L.y === 'b' && L.bg === 'rgb(12, 13, 19)' && L.tc === '#0c0d13', JSON.stringify(L));
    await menu(page);
    await page.check('input[name=gRenk][value=a]', { force: true }); await page.check('input[name=gYazi][value=n]', { force: true }); await W(page, 150);
    L = await page.evaluate(() => ({ t: document.documentElement.dataset.theme || '', y: document.documentElement.dataset.yazi || '', k: ['renk', 'yazi'].map(k => localStorage.getItem('odeme-takibi-v1-' + k)) }));
    ok('H varsayılana dönünce ayarlar siliniyor', !L.t && !L.y && L.k.every(x => x === null), JSON.stringify(L));
    ok('H hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- I. 360 px in every look: nothing overflows or is cut ---------- */
  for (const [part, dark, yz, data] of [['I1', false, false, 'örnek'], ['I2', true, true, 'örnek'], ['I3', false, true, 'bağlantı'], ['I4', true, false, 'bağlantı']]) if (run(part)) {
    const seed = { 'odeme-takibi-v1-help': '1' }; if (yz) seed['odeme-takibi-v1-yazi'] = 'b'; if (data === 'bağlantı') seed['odeme-takibi-v2'] = JSON.stringify({ v: 2, items: PAYLOAD.items });
    const { page, errs, close } = await open(url, { seed, viewport: { width: 360, height: 760 }, dark, rm: true });
    const tag = (dark ? 'koyu' : 'açık') + ' ' + (yz ? 'büyük' : 'normal') + ' ' + data;
    for (const t of ['home', 'pay', 'done', 'more', 'ana', 'cash']) {
      if (t === 'ana' || t === 'cash') { await tab(page, 'more'); await page.click('#menu [data-page=' + t + ']'); } else await tab(page, t);
      await page.evaluate(() => document.querySelectorAll('main details').forEach(d => { d.open = true; })); await W(page, 120);
      const o = await overflow(page); ok('I 360 px ' + tag + ' ' + t + ': taşma yok', ovOK(o), JSON.stringify(o));
      if (shots && t === 'home') await page.screenshot({ path: path.join(shots, 'o5-360-' + part + '.png'), fullPage: true });
    }
    await month(page, '2027-08'); let o = await overflow(page); ok('I 360 px ' + tag + ' Ağustos 2027: taşma yok', ovOK(o) && /Ağustos 2027 ayında/.test(await txt(page, '#payH')), JSON.stringify(o));
    const due = data === 'örnek' ? '#up .due [data-due]' : '#up [data-due="t-kmh|m2026-12"]', it = data === 'örnek' ? 's4' : 't-kredi';
    for (const [what, go] of [['net borç', async () => { await tab(page, 'home'); await page.click('#ring .rc'); }], ['tür seçme', async () => page.click('#add')], ['kart formu', async () => { await page.click('#add'); await W(page, 150); await page.click('[data-cat=kart]'); }], ['taksit formu', async () => { await page.click('#add'); await W(page, 150); await page.click('[data-cat=kredi]'); }], ['ödeme', async () => { await tab(page, 'pay'); await page.click(due); }], ['borç', async () => item(page, it)], ['rehber', async () => { await tab(page, 'home'); await page.click('#helpB'); }]]) {
      await go(); await W(page, 200); await openAll(page, 'dialog[open]'); await W(page, 80);
      o = await overflow(page); const d = await page.evaluate(() => { const e = document.querySelector('dialog[open]'); return e ? e.scrollWidth - e.clientWidth : -1; });
      ok('I 360 px ' + tag + ' ' + what + ' penceresi taşmıyor', d === 0 && ovOK(o), d + ' ' + JSON.stringify(o));
      await esc(page);
    }
    ok('I 360 px ' + tag + ': hata yok', !errs.length, errs.join(' | ')); await close();
  }
  if (run('I1')) { const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v1-help': '1' }, viewport: { width: 1280, height: 860 } });
    const o = await overflow(page); ok('I geniş ekran: taşma yok', ovOK(o), JSON.stringify(o));
    if (shots) await page.screenshot({ path: path.join(shots, 'o6-genis.png') });
    ok('I geniş ekran: hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- J. late payments, many creditors, long history, salary, nothing owed ---------- */
  if (run('J')) {
    const seed = items => ({ ...pseed, 'odeme-takibi-v2': JSON.stringify({ v: 2, items }) });
    let r = await open(url, { seed: pseed, now: new Date('2026-12-29T14:30:00+03:00').getTime() }), p = r.page;
    ok('J geciken ödeme borçluların üstünde uyarılıyor', await p.evaluate(() => document.getElementById('v-home').classList.contains('urg') && document.getElementById('alerts').getBoundingClientRect().top < document.getElementById('debts').getBoundingClientRect().top) && /D Telekom faturası gecikti/.test(await txt(p, '#alerts')) && /1 ödeme gecikti/.test(await txt(p, '#monC')), await txt(p, '#alerts'));
    await tab(p, 'pay'); ok('J Ödemeler’de Gecikmiş başlığı', /Gecikmiş ?₺950/.test(await txt(p, '#up .bh')) && (await txt(p, '#left')) === '₺1.730', await txt(p, '#up'));
    ok('J gecikme: hata yok', !r.errs.length, r.errs.join(' | ')); await r.close();

    const loan = (i, amt, done) => ({ id: 'b' + i, type: 'taksit', cat: 'kredi', name: i + '. Banka kredisi', bank: i + '. Banka', n: 40, done, firstM: '2025-01', day: 5, amt });
    r = await open(url, { seed: seed([...Array(8)].map((_, i) => loan(i + 1, i ? 1000 * (9 - i) : 90000, 23))) }); p = r.page;
    const g = await p.evaluate(() => ({ n: document.querySelectorAll('#ring .sg').length, len: [...document.querySelectorAll('#ring .sg')].map(e => parseFloat(e.getAttribute('stroke-dasharray'))), names: document.querySelectorAll('#debts summary').length, last: document.querySelector('#ring .sg:last-of-type').style.getPropertyValue('--c'), cols: new Set([...document.querySelectorAll('#debts summary .bd')].map(e => e.style.getPropertyValue('--c'))).size }));
    ok('J sekiz borçlu: listede sekizi de, halkada en çok altı parça, en küçükleri gri ve görünür', g.names === 8 && g.n === 6 && g.len.every(x => x > 0) && g.last === '#94a3b8' && /8 yere borcun var/.test(await txt(p, '#ring')), JSON.stringify(g));
    ok('J her borçlunun rengi ayrı', g.cols === 8, g.cols);
    await tab(p, 'done'); ok('J Ödenenler: son 12 ay, daha eskiler tek satırda', (await p.$$('#done details')).length === 12 && /Daha eskiler ?11 ay daha/.test(await txt(p, '#done [data-act=old]')), await txt(p, '#done [data-act=old]'));
    await p.click('#done [data-act=old]'); await W(p); ok('J dokununca hepsi', (await p.$$('#done details')).length === 23 && !(await p.$('#done [data-act=old]')) && /Ocak 2025/.test(await txt(p, '#done details:last-of-type')));
    ok('J çok borçlu: hata yok', !r.errs.length, r.errs.join(' | ')); await r.close();

    r = await open(url, { seed: pseed }); p = r.page;
    await tab(p, 'more'); await p.click('#menu [data-page=cash]'); await W(p);
    ok('J maaş yokken yazma yeri açık, nakit-kart gizli', await vis(p, '#iCash') && !(await vis(p, '#walD')) && /maaşını yaz/.test(await txt(p, '#wSum')), await txt(p, '#wSum'));
    await p.fill('#iCash', '20.000'); await p.fill('#iBank', '5.000'); await W(p, 150);
    ok('J maaş yazınca ay sonunda kalan: 25.000 − (1.730 + bu ay ödenmiş 3.000)', (await txt(p, '#wSum .big')) === '₺20.270' && (await txt(p, '#incV')) === '₺25.000' && await vis(p, '#walD'), await txt(p, '#wSum'));
    await p.click('#expD summary'); await W(p, 400); await p.fill('#eAmt', '270'); await p.click('#eAdd'); await W(p);
    ok('J harcama düşüyor', (await txt(p, '#wSum .big')) === '₺20.000' && (await txt(p, '#eSpent')) === '₺270', await txt(p, '#wSum'));
    ok('J maaş: hata yok', !r.errs.length, r.errs.join(' | ')); await r.close();

    r = await open(url, { seed: seed([]) }); p = r.page;
    ok('J kayıt yokken: Borcunu ekle', /Henüz borç yok/.test(await txt(p, '#ring')) && /Borcunu ekle/.test(await txt(p, '#debts')) && !(await vis(p, '#bills')) && !(await vis(p, '#alerts')));
    await p.click('#debts [data-act=add]'); await W(p); ok('J düğme ekleme penceresini açıyor', await sheet(p) && /Ne eklemek istiyorsun/.test(await txt(p, '#sb'))); await esc(p);
    await tab(p, 'done'); ok('J ödeme yokken Ödenenler anlatıyor', /Henüz ödeme yok/.test(await txt(p, '#free')) && !(await vis(p, '#done')));
    await tab(p, 'more'); await p.click('#menu [data-page=ana]'); await W(p); ok('J borç yokken analiz anlatıyor', await vis(p, '#anaE') && !(await vis(p, '#v-ana .mls')));
    ok('J boş: hata yok', !r.errs.length, r.errs.join(' | ')); await r.close();

    r = await open(url, { seed: seed([PAYLOAD.items[4]]) }); p = r.page;
    ok('J yalnız fatura varken borç yok', (await txt(p, '#debtTot')) === '₺0' && /Borcun yok/.test(await txt(p, '#ring')) && !(await p.$('#debts details')) && /Düzenli ödemeler/.test(await txt(p, '#bills')), await txt(p, '#v-home'));
    ok('J yalnız fatura: hata yok', !r.errs.length, r.errs.join(' | ')); await r.close();
  }

  /* ---------- K. the next payment on the first screen; paying more every month ---------- */
  if (run('K')) {
    const seed = items => ({ ...pseed, 'odeme-takibi-v2': JSON.stringify({ v: 2, items }) });
    let r = await open(url, { seed: pseed, viewport: { width: 390, height: 844 } }), p = r.page;
    const pos = await p.evaluate(() => ({ n: document.getElementById('nxC').getBoundingClientRect(), t: document.getElementById('tabs').getBoundingClientRect().top, d: document.getElementById('debts').getBoundingClientRect().top }));
    ok('K sıradaki ödeme kaydırmadan görünüyor', pos.n.bottom < pos.t && pos.n.bottom <= pos.d, JSON.stringify(pos));
    ok('K sıradaki ödeme: gün, ad, kalan süre, tutar', /28 ?Ara ?D Telekom faturası ?Sıradaki, ?7 gün kaldı ?₺950/.test(await txt(p, '#nxC')), await txt(p, '#nxC'));
    ok('K altında bu ay ödenecek toplam', /Bu ay ödeyeceğin ?2 ödeme kaldı ?₺1\.730/.test(await txt(p, '#monC')), await txt(p, '#monC'));
    await p.click('#nxC'); await W(p); ok('K dokununca o ödeme açılıyor', await sheet(p) && /D Telekom faturası/.test(await txt(p, '#sb'))); await esc(p);
    ok('K hata yok', !r.errs.length, r.errs.join(' | ')); await r.close();

    r = await open(url, { seed: pseed, now: new Date('2026-12-29T14:30:00+03:00').getTime() }); p = r.page;
    ok('K geciken varken sıradaki yine gelecek ödeme', /30 ?Ara ?A Bankası ek hesap/.test(await txt(p, '#nxC')) && /1 ödeme gecikti/.test(await txt(p, '#monC')), await txt(p, '#nxt'));
    ok('K yaklaşan ödeme bir kez yazıyor (uyarılarda yinelenmiyor)', !/A Bankası ek hesap: yarın/.test(await txt(p, '#alerts')), await txt(p, '#alerts')); await r.close();

    // an overdraft pays only its interest; 1.000 more a month closes 20.000 in 20 months, from January 2027 to August 2028
    const kmh = { id: 'z1', type: 'kmh', cat: 'kmh', name: 'Ek hesap', bank: 'A Bankası', lim: 25000, bal: 20000, balD: '2026-12-21', rate: 4, tax: 30, day: 30, from: '2026-12' };
    r = await open(url, { seed: seed([kmh]) }); p = r.page;
    const ana = async () => { await tab(p, 'more'); await p.click('#menu [data-page=ana]'); await p.click('#fazC summary'); await W(p, 400); };
    await ana();
    ok('K avans hesap: şimdiki gibi ödersen bitmiyor, 1.000 fazlayla 20 ayda bitiyor', /Şimdiki gibi ödersen ?Bitmiyor/.test(await txt(p, '#fazK')) && /Ağustos 2028/.test(await txt(p, '#fazK')), await txt(p, '#fazK'));
    let faiz = 0; for (let t = 0; t <= 20; t++) faiz += (20000 - (20000 - Math.max(0, t - 1) * 1000)) * .052;
    const yaz = +(await txt(p, '#fazP')).match(/≈\s*₺([\d.]+)/)[1].replace(/\./g, '');
    ok('K faiz farkı elle hesapla aynı', Math.abs(yaz - faiz) <= 1, yaz + ' / ' + faiz.toFixed(2));
    await p.fill('#fazT', '20.000'); await W(p, 150); ok('K başka tutar: 20.000 ile gelecek ay bitiyor', /Ocak 2027/.test(await txt(p, '#fazK')), await txt(p, '#fazK')); await r.close();

    // a loan of 100.000 at a real monthly 3 %, 24 equal instalments; with 2.000 more the closed formula gives the number of months
    const e = .03, n = 24, P = Math.round(100000 * e / (1 - Math.pow(1 + e, -n)) * 100) / 100, left = P * (1 - Math.pow(1 + e, -(n - 1))) / e;
    const loan = { id: 'z2', type: 'taksit', cat: 'kredi', name: 'Kredi', bank: 'C Bankası', n: 25, done: 1, firstM: '2026-12', day: 5, amt: P, apr: (Math.pow(1 + e, 12) - 1) * 100 };
    r = await open(url, { seed: seed([loan]) }); p = r.page; await ana(); await p.click('#fazSeg input[value="2000"]', { force: true }); await W(p, 150);
    const need = Math.ceil(Math.log((P + 2000) / (P + 2000 - 100000 * e)) / Math.log(1 + e)), M2 = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], ym = k => { const x = 2026 * 12 + 11 + k; return M2[x % 12] + ' ' + Math.floor(x / 12); };
    ok('K kredi: bitiş ayı formülle aynı', new RegExp('Şimdiki gibi ödersen ?' + ym(24)).test(await txt(p, '#fazK')) && (await txt(p, '#fazK')).endsWith(ym(need)), need + ' ay, ' + ym(need) + ' · ' + await txt(p, '#fazK'));
    ok('K kredi: erken bitiş ve daha az faiz yazıyor', /erken biter/.test(await txt(p, '#fazP')) && /daha az faiz/.test(await txt(p, '#fazP')), await txt(p, '#fazP'));
    ok('K fazla ödeme: hata yok', !r.errs.length, r.errs.join(' | ')); await r.close();
  }

  /* ---------- L. the other apps at the same address keep their offline files ---------- */
  if (run('L')) {
    const ctx = await b.newContext(), page = await ctx.newPage(); await page.goto(url);
    // the new version reloads the open page by itself, so the result is read after that
    await page.evaluate(async () => { for (const n of ['mesai-takip-v3', 'gaz-takip-v8', 'maas-v2-1', 'odeme-takibi-v15b']) await (await caches.open(n)).put('x', new Response('x')); setTimeout(() => navigator.serviceWorker.register('sw.js'), 0); });
    let keys = []; for (let i = 0; i < 40 && (!keys.length || keys.includes('odeme-takibi-v15b')); i++) { await W(page, 150); keys = await page.evaluate(() => caches.keys()).catch(() => []); }
    ok('L öbür uygulamaların dosyaları duruyor, yalnız kendi eskisi siliniyor', ['mesai-takip-v3', 'gaz-takip-v8', 'maas-v2-1'].every(k => keys.includes(k)) && !keys.includes('odeme-takibi-v15b'), keys.join(', '));
    ok('L “Güncellemeyi denetle” yalnız kendi kaydını siliyor', !/getRegistrations\(/.test(fs.readFileSync(path.join(root, 'index.html'), 'utf8')));
    await ctx.close();
  }

  /* ---------- M. statements, old overdue payments, the month arrows ---------- */
  if (run('M')) {
    const seed = (items, x) => ({ ...pseed, 'odeme-takibi-v2': JSON.stringify(Object.assign({ v: 2, items }, x || {})) }), at = d => new Date(d + 'T10:00:00+03:00').getTime();
    const kart = x => Object.assign({ id: 'k', type: 'kart', cat: 'kart', name: 'Kart', bank: 'A Bankası', lim: 60000, bal: 35000, balAt: 1, balD: '2026-12-20', cutDay: 5, dueDay: 15, st: [{ due: '2026-12-15', cut: '2026-12-05', e: 35000, a: 7000 }] }, x);
    const S = async (o, f) => { const r = await open(url, o); await f(r.page); ok('M hata yok', !r.errs.length, r.errs.join(' | ')); await r.close(); };
    await Promise.all([
      S({ seed: pseed }, async p => {
        const cash = async () => { await tab(p, 'more'); await p.click('#menu [data-page=cash]'); await W(p); return txt(p, '#mon'); }, ids = await p.evaluate(() => { const n = {}; document.querySelectorAll('[id]').forEach(e => { n[e.id] = (n[e.id] || 0) + 1; }); return Object.keys(n).filter(k => n[k] > 1); });
        ok('M sayfada aynı kimlikten iki tane yok', !ids.length, ids.join(', '));
        const m0 = await cash(); await p.click('#v-cash [aria-label="Sonraki ay"]'); const m1 = await txt(p, '#mon'); await p.click('#v-cash [aria-label="Önceki ay"]'); const m2 = await txt(p, '#mon');
        ok('M gelir sayfasında ay ileri ve geri gidiyor', [m0, m1, m2].join() === 'Aralık 2026,Ocak 2027,Aralık 2026', [m0, m1, m2].join());
        await tab(p, 'home'); await p.click('#nxC'); await W(p); await esc(p); await tab(p, 'home');
        ok('M sıradaki ödemeye dokunmak gelir sayfasının ayını değiştirmiyor', (await cash()) === 'Aralık 2026');
      }),
      S({ seed: seed([kart({ bal: 41500, st: [{ due: '2026-12-15', cut: '2026-12-05', e: 35000, a: 7000 }, { due: '2027-01-15', cut: '2027-01-05', e: 41500, a: 15300 }] })]), now: at('2027-01-04') }, async p => {
        await tab(p, 'pay'); ok('M yeni ekstre kesilmeden: ödenmeyen asgari gecikmiş', /Gecikmiş ?₺7\.000/.test(await txt(p, '#up')), await txt(p, '#up'));
      }),
      S({ seed: seed([kart({ bal: 41500, st: [{ due: '2026-12-15', cut: '2026-12-05', e: 35000, a: 7000 }, { due: '2027-01-15', cut: '2027-01-05', e: 41500, a: 15300 }] })]), now: at('2027-01-20') }, async p => {
        await tab(p, 'pay'); ok('M yeni ekstre kesilince eski asgari ikinci kez istenmiyor', /Gecikmiş ?₺15\.300/.test(await txt(p, '#up')) && (await p.$$('#up .due')).length === 1, await txt(p, '#up'));
        await item(p, 'k'); await unfold(p, '#schedB'); ok('M eski ekstrede “Sonraki ekstreye geçti” yazıyor', /15 Aralık 2026 ?₺7\.000 ?Sonraki ekstreye geçti/.test(await txt(p, '#schedB')), await txt(p, '#schedB'));
        await p.click('#schedB [data-due="k|s2026-12-15"]'); await W(p); ok('M eski ekstrenin penceresi ne olduğunu söylüyor, ödeme yine yazılabiliyor', /sonraki ekstreye geçti/.test(await txt(p, '#sb .stx')) && await vis(p, '#payBox'), await txt(p, '#sb'));
      }),
      S({ seed: seed([{ id: 't', type: 'taksit', cat: 'kredi', name: 'Kredi', bank: 'C Bankası', n: 12, done: 0, firstM: '2026-12', day: 11, amt: 2000 }], { since: '2026-12' }), now: at('2027-05-20') }, async p => {
        await tab(p, 'pay'); ok('M üç aydan eski gecikmeler de listede', /Gecikmiş ?₺12\.000/.test(await txt(p, '#up')) && /11 Aralık/.test(await txt(p, '#up')), await txt(p, '#up'));
        await tab(p, 'home'); ok('M Borcum da hepsini sayıyor', /6 ödeme gecikti/.test(await txt(p, '#monC')) && /6 ödeme gecikti/.test(await txt(p, '#alerts')), await txt(p, '#monC'));
      }),
      ...['2026-12-28', '2027-02-28'].map(d => S({ seed: seed([kart({ bal: 30000, st: ['03', '04', '05', '07'].map(m => ({ due: '2026-' + m + '-15', cut: '', e: 9000, a: 1800 })).concat(d < '2027' ? [{ due: '2027-01-15', cut: '2027-01-05', e: 30000, a: 6000 }] : [{ due: '2027-01-15', cut: '', e: 9000, a: 1800 }, { due: '2027-02-15', cut: '', e: 9000, a: 1800 }, { due: '2027-03-15', cut: '2027-02-05', e: 30000, a: 6000 }]) })], { pays: { k: { 's2026-04-15': [{ a: 1800, d: '2026-04-14' }], 's2026-07-15': [{ a: 1800, d: '2026-07-14' }] } } }), now: at(d) }, async p => {
        await p.click('#nxC'); await W(p); const w = (await p.locator('#sb .nt').allTextContents()).join(' / ');
        if (d < '2027') ok('M geçen yılın ödenmeyen asgarileri gelecek yılın ekstresine sayılmıyor', !/kez asgari/.test(w), w); else ok('M üst üste iki kez ödenmeyince uyarı geliyor', /Son 2 ekstrenin asgarisi ödenmedi/.test(w), w);
      })),
      S({ seed: seed([kart({ bal: 28000, balD: '2026-12-16' })], { pays: { k: { 's2026-12-15': [{ a: 7000, d: '2026-12-14' }] } } }), now: at('2027-01-06') }, async p => {
        ok('M kesim günü geçti, ekstre yazılmadı: hatırlatıyor', /Kart: ekstre kesildi/.test(await txt(p, '#alerts')), await txt(p, '#alerts'));
        const once = await txt(p, '#debtTot'); await p.click('#alerts [data-due]'); await W(p, 350); ok('M hatırlatmadan açılınca ekstre alanları açık', await vis(p, '#xE'));
        await p.fill('#xE', '41.500'); await p.fill('#xA', '8.300'); await p.click('#sb [data-act=fix]'); await W(p); await esc(p);
        ok('M yeni ekstrede borç fazlaysa net borç güncelleniyor', once === '₺28.000' && (await txt(p, '#debtTot')) === '₺41.500' && /borcun ₺41\.500 oldu/.test(await txt(p, '#tMsg')), once + ' ' + await txt(p, '#debtTot') + ' ' + await txt(p, '#tMsg'));
        await p.click('#tUndo'); await W(p); ok('M geri alınca eski borç geliyor', (await txt(p, '#debtTot')) === '₺28.000', await txt(p, '#debtTot'));
      }),
      S({ seed: seed([kart({ bal: 28000 })], { pays: {} }), now: at('2027-01-06') }, async p => {
        await item(p, 'k'); await p.click('#sb [data-act=edit]'); await W(p); await p.fill('#fE', '41.500'); await p.fill('#fA', '8.300'); await p.fill('#fSD', '2027-01-15'); await W(p, 100);
        ok('M formda dönem borcu eski borçtan fazlaysa söylüyor', /yukarıdaki borçtan fazla/.test(await txt(p, '#fCalc2')), await txt(p, '#fCalc2')); await p.click('#sb [data-act=save]'); await W(p);
        ok('M formdan yazınca da net borç ekstreye uyuyor', (await txt(p, '#debtTot')) === '₺41.500', await txt(p, '#debtTot'));
        await item(p, 'k'); await p.click('#sb [data-act=edit]'); await W(p); await p.fill('#fAvail', '30.000'); await p.click('#sb [data-act=save]'); await W(p);
        ok('M kullanılabilir limit yazılınca borç ondan hesaplanıyor', (await txt(p, '#debtTot')) === '₺30.000', await txt(p, '#debtTot'));
      }),
      S({ seed: seed([kart({ id: 'z', name: 'Eski', bal: 1000, st: [] })]), now: at('2026-12-28') }, async p => {
        await pick(p, 'kart'); await p.fill('#fBank', 'Akbank'); await p.fill('#fE', '12.000'); await p.fill('#fA', '2.400'); await p.fill('#fSD', '2027-01-15'); await p.click('#sb [data-act=save]'); await W(p);
        ok('M yalnız ekstresi yazılan yeni kartın borcu net borca giriyor', (await txt(p, '#debtTot')) === '₺13.000', await txt(p, '#debtTot'));
      }),
      ...[['2026-12-28', '%4,65'], ['2027-01-02', '%4']].map(([d, f]) => S({ seed: seed([kart()]), now: at(d) }, async p => {
        await item(p, 'k'); await unfold(p, '#factB'); const t = await txt(p, '#factB'); ok('M kart faizi üst sınırı tarihe göre: ' + d + ' günü 35.000 TL için aylık ≈ ' + f, new RegExp('aylık ≈\\s*' + f + '(?!,?\\d)').test(t), t);
      }))
    ]);
    const V = /const VER='(\d+)'/.exec(fs.readFileSync(path.join(root, 'index.html'), 'utf8'))[1], C = /odeme-takibi-v(\d+)'/.exec(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'))[1];
    ok('M sayfanın ve sw.js’nin sürümü aynı', V === C, V + ' / ' + C);
  }

  await b.close(); srv.close(); fs.rmSync(tmp, { recursive: true });
  for (const r of res) console.log(r[0], r[1], r[2] ? '— ' + r[2].replace(/\s+/g, ' ').slice(0, 300) : '');
  const bad = res.filter(r => r[0] !== 'OK  ').length;
  console.log(bad ? bad + ' FAILED' : 'ALL OK (' + res.length + ')');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
