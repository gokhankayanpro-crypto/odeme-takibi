// Ödeme Takibi in a real browser (Playwright, Chromium), with a fixed date (11 Aralık 2026, Istanbul).
// Usage: NODE_PATH=$(npm root -g) node test/smoke.js <app-folder> [old-version-folder] [screenshot-folder]
// With an old version folder, the figures on every tab are compared with it: they must be identical.
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { chromium } = require('playwright');

const root = path.resolve(process.argv[2] || '.'), old = process.argv[3] && process.argv[3] !== '-' ? path.resolve(process.argv[3]) : null, shots = process.argv[4];
const NOW = new Date('2026-12-11T12:00:00+03:00').getTime();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const serve = dir => new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dir, p); if (!f.startsWith(dir) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(r); }); s.listen(0, '127.0.0.1', () => res(s)); });
const res = []; const ok = (n, c, i) => res.push([c ? 'OK  ' : 'FAIL', n, i == null ? '' : String(i)]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ot-test-'));

let b;
const open = async (url, o) => {
  o = o || {};
  const ctx = await b.newContext({ viewport: o.viewport || { width: 412, height: 900 }, deviceScaleFactor: o.dsf || 1, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', colorScheme: o.dark ? 'dark' : 'light', reducedMotion: o.rm ? 'reduce' : 'no-preference', acceptDownloads: true });
  await ctx.clock.setFixedTime(NOW);
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.addInitScript(s => {
    window.__vib = []; navigator.vibrate = p => { window.__vib.push(p); return true; };
    if (!sessionStorage.getItem('seeded')) { for (const k in s) localStorage.setItem(k, s[k]); sessionStorage.setItem('seeded', '1'); }
  }, o.seed || {});
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.|ERR_FAILED|net::/.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(url); await page.waitForTimeout(o.wait || 800);
  return { page, errs, close: () => ctx.close() };
};
const txt = (page, sel) => page.evaluate(q => { const e = document.querySelector(q); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
const vis = (page, sel) => page.evaluate(q => { const e = document.querySelector(q); return !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'; }, sel);
const closeHelp = async page => { if (await page.evaluate(() => { const d = document.getElementById('hdlg'); return !!d && d.open; })) { await page.click('#hOk'); await page.waitForTimeout(100); } };
const payOpen = async (page, id) => { await page.evaluate(() => { const d = document.getElementById('pdg'); if (d) d.open = true; }); await page.click('#list [data-p="' + id + '"]'); await page.waitForTimeout(200); };
const tab = async (page, t) => { await page.click('#tabs [data-tab=' + t + ']'); await page.waitForTimeout(150); };
const overflow = page => page.evaluate(() => {
  const W = document.documentElement.clientWidth, out = [];
  const inScroll = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const ox = getComputedStyle(p).overflowX; if (ox === 'auto' || ox === 'scroll' || ox === 'hidden') return true; } return false; };
  for (const e of document.querySelectorAll('body *')) {
    if (!e.getClientRects().length || e.closest('.art,.confetti')) continue;
    const r = e.getBoundingClientRect(); if (r.width < 0.5 || r.height < 0.5) continue;
    if ((r.right > W + 1 || r.left < -1) && !inScroll(e)) out.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : '')) + ' ' + Math.round(r.left) + '…' + Math.round(r.right));
  }
  const clip = [...document.querySelectorAll('.l1 b,.l1 .a,.big,.pk b,.wk,.bks .amt,.plan .pv,.seg span,.tile span,.btn,.fab,.tabs button span,#mon')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => (e.id || e.className) + ':' + e.textContent.slice(0, 20));
  return { doc: document.documentElement.scrollWidth - W, els: out.slice(0, 6), clip: clip.slice(0, 6) };
});
const ovOK = o => o.doc <= 0 && !o.els.length && !o.clip.length;
// every figure the app shows, tab by tab
const figures = async page => {
  const out = {};
  for (const t of ['home', 'debt', 'cash', 'more']) {
    await tab(page, t);
    out[t] = await page.evaluate(t2 => {
      const q = s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => e.textContent.replace(/\s+/g, ' ').trim());
      if (t2 === 'home') return { left: q('#left'), lbl: q('#leftLbl'), sub: q('#sub'), pg: q('.pleg'), nxt: q('#nxt'), pk: q('#pk div'), gh: q('div.gh'), rows: q('.it .l1'), meta: q('.it .l2') };
      if (t2 === 'debt') return { tot: q('#debtTot'), hint: q('#debtHint'), banks: q('.bks summary'), plan: q('#plan li'), fixed: q('#fixed') };
      if (t2 === 'cash') return { inc: q('#incTot'), wal: q('.wal'), spent: q('#eSpent'), info: q('#eInfo'), list: q('#eList li'), adv: q('#advList li') };
      return { gl: q('#glList div').length };
    }, t);
  }
  await tab(page, 'home');
  return out;
};

(async () => {
  const srv = await serve(root), url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  b = await chromium.launch();

  /* ---------- first visit: sample data, guide, 3B look ---------- */
  let sampleS = null;
  { const { page, errs, close } = await open(url);
    ok('A ilk açılışta “Nasıl kullanılır?” açılıyor', await page.evaluate(() => document.getElementById('hdlg').open));
    if (shots) await page.screenshot({ path: path.join(shots, 'o0-rehber.png') });
    await page.click('#hOk'); await page.waitForTimeout(150);
    ok('A rehber bir kez açılıyor', (await page.evaluate(() => localStorage.getItem('odeme-takibi-v1-help'))) === '1');
    ok('A 3B varsayılan: çizim görünüyor, stil açık', await vis(page, '#hero .art') && (await page.evaluate(() => document.getElementById('t3b').media)) === 'all');
    ok('A sürüm 13', /Sürüm 13 · 16 Aralık 2026/.test(await txt(page, '#verT')), await txt(page, '#verT'));
    ok('A örnek veride yedek hatırlatması yok', !(await vis(page, '#bkN')));
    if (shots) await page.screenshot({ path: path.join(shots, 'o1-buay.png'), fullPage: true });
    // the samples are saved on the first change; an unchanged salary input saves them as they are
    await tab(page, 'cash'); await page.dispatchEvent('#iCash', 'input'); await page.waitForTimeout(100); await tab(page, 'home');
    sampleS = await page.evaluate(() => localStorage.getItem('odeme-takibi-v1'));
    ok('A örnekler kaydedilebildi', !!sampleS && JSON.parse(sampleS).sample === true && JSON.parse(sampleS).items.length === 10);
    await page.reload(); await page.waitForTimeout(500);
    ok('A yeniden açılınca rehber açılmıyor', !(await page.evaluate(() => document.getElementById('hdlg').open)));
    // the guide from the top bar and from Diğer
    await page.click('#helpB'); await page.waitForTimeout(100);
    ok('A üstteki ? rehberi açıyor', await page.evaluate(() => document.getElementById('hdlg').open)); await page.click('#hX');
    await tab(page, 'more'); await page.click('#helpB2'); await page.waitForTimeout(100);
    ok('A Diğer’deki düğme rehberi açıyor', await page.evaluate(() => document.getElementById('hdlg').open)); await page.click('#hOk');
    ok('A Gaz Takip bağlantısı', (await page.getAttribute('#gtLink', 'href')) === 'https://gokhankayanpro-crypto.github.io/gaz-takip/');
    if (shots) await page.screenshot({ path: path.join(shots, 'o2-diger.png'), fullPage: true });
    ok('A hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- the same figures as the old version ---------- */
  if (old) {
    const srv2 = await serve(old), url2 = 'http://127.0.0.1:' + srv2.address().port + '/index.html';
    const seeds = [['örnek', {}]];
    const S = JSON.parse(sampleS || '{}'); if (S && S.items) { S.sample = false; seeds.push(['kendi kayıtları', { 'odeme-takibi-v1': JSON.stringify(S), 'odeme-takibi-v1-help': '1' }]); }
    for (const [nm, seed] of seeds) {
      const A = await open(url2, { seed }), B = await open(url, { seed: Object.assign({ 'odeme-takibi-v1-help': '1' }, seed) });
      await closeHelp(A.page); await closeHelp(B.page);
      const fa = await figures(A.page), fb = await figures(B.page);
      const diff = []; for (const t in fa) for (const k in fa[t]) if (JSON.stringify(fa[t][k]) !== JSON.stringify(fb[t][k])) diff.push(t + '.' + k + ': ' + JSON.stringify(fa[t][k]).slice(0, 120) + ' ≠ ' + JSON.stringify(fb[t][k]).slice(0, 120));
      ok('B ' + nm + ': bütün sekmelerdeki rakamlar eski sürümle aynı', !diff.length, diff.join(' | '));
      // a ticked payment changes the same figures in both
      for (const p of [A.page, B.page]) { await p.click('.it:not(.ok) .ck'); await p.waitForTimeout(250); }
      const ga = await figures(A.page), gb = await figures(B.page);
      ok('B ' + nm + ': ödeme işaretlenince de aynı', JSON.stringify(ga) === JSON.stringify(gb));
      ok('B ' + nm + ': hata yok', !A.errs.length && !B.errs.length, A.errs.concat(B.errs).join(' | '));
      await A.close(); await B.close();
    }
    srv2.close();
  }

  /* ---------- the month fully paid: confetti and a message ---------- */
  { const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v1-help': '1' } });
    let n = 0; while (n++ < 30 && await page.$('#list li[data-m="2026-12"]:not(.ok) .ck')) { await page.click('#list li[data-m="2026-12"]:not(.ok) .ck'); await page.waitForTimeout(80); }
    // late ones from earlier months stay; this month's list is what counts
    const st = await page.evaluate(() => ({ conf: !!document.querySelector('.confetti'), toast: document.getElementById('tMsg').textContent, vib: window.__vib.length, done: !!document.querySelector('.done') }));
    ok('C ay bitince kutlama: konfeti, “Tebrikler” ve titreşim', st.conf && /Tebrikler! Bu ayın bütün ödemeleri yapıldı\./.test(st.toast) && st.vib > 0 && st.done, JSON.stringify(st));
    if (shots) await page.screenshot({ path: path.join(shots, 'o3-kutlama.png') });
    await page.waitForTimeout(3600);
    ok('C konfeti kalkıyor', !(await page.$('.confetti')));
    await page.click('#tUndo').catch(() => {}); await page.waitForTimeout(200);
    ok('C geri al çalışıyor', !(await page.$('.done')));
    ok('C hata yok', !errs.length, errs.join(' | ')); await close(); }
  { const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v1-help': '1', 'odeme-takibi-v1-gorunum': 'sade' } });
    let n = 0; while (n++ < 30 && await page.$('#list li[data-m="2026-12"]:not(.ok) .ck')) { await page.click('#list li[data-m="2026-12"]:not(.ok) .ck'); await page.waitForTimeout(60); }
    ok('C Sade görünümde konfeti yok, mesaj var', !(await page.$('.confetti')) && /Tebrikler/.test(await txt(page, '#tMsg')));
    await close(); }

  /* ---------- backup: file out and back in, reminder ---------- */
  { const own = JSON.parse(sampleS); own.sample = false;
    const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v1': JSON.stringify(own), 'odeme-takibi-v1-help': '1' } });
    ok('D kendi kayıtlarında yedek hatırlatması görünüyor', await vis(page, '#bkN') && /Henüz yedek almadın/.test(await txt(page, '#bkNt')));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bkNdl')]);
    const f = path.join(tmp, 'yedek.json'); await dl.saveAs(f);
    const bk = JSON.parse(fs.readFileSync(f, 'utf8'));
    ok('D yedek dosyası: uygulama adı, tarih ve kayıtlar', bk.app === 'odeme-takibi' && bk.v === 1 && bk.at === NOW && bk.s.items.length === own.items.length && /odeme-takibi-yedek-2026-12-11\.json/.test(dl.suggestedFilename()), dl.suggestedFilename());
    ok('D yedekten sonra hatırlatma kalkıyor', !(await vis(page, '#bkN')));
    await tab(page, 'more');
    ok('D son yedek tarihi yazıyor', /Son yedek: 11 Aralık 2026/.test(await txt(page, '#bkLast')), await txt(page, '#bkLast'));
    // change something, then restore the file
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('odeme-takibi-v1')); s.items = s.items.slice(0, 2); localStorage.setItem('odeme-takibi-v1', JSON.stringify(s)); });
    await page.reload(); await page.waitForTimeout(400); await tab(page, 'more');
    await page.setInputFiles('#bkFile', f); await page.waitForTimeout(400);
    const n1 = await page.evaluate(() => JSON.parse(localStorage.getItem('odeme-takibi-v1')).items.length);
    ok('D dosyadan yükleme geri getiriyor', n1 === own.items.length && /Yedek yüklendi/.test(await txt(page, '#tMsg')), n1);
    const bad = path.join(tmp, 'baska.json'); fs.writeFileSync(bad, '{"x":1}');
    await page.setInputFiles('#bkFile', bad); await page.waitForTimeout(300);
    ok('D başka bir dosya kayıtları silmiyor', (await page.evaluate(() => JSON.parse(localStorage.getItem('odeme-takibi-v1')).items.length)) === own.items.length && /yedeği değil/.test(await txt(page, '#tMsg')));
    // the old text backup still loads
    await page.fill('#bTxt', JSON.stringify(own)); await page.click('#bLoad'); await page.waitForTimeout(300);
    ok('D metinle yedek hâlâ çalışıyor', /Yedek yüklendi/.test(await txt(page, '#tMsg')));
    await page.fill('#bTxt', JSON.stringify({ ekle: [{ id: 'yeni1', name: 'Spor salonu', kind: 'abone', amt: 900, day: 7, start: '2026-12', n: 0, pocket: 'banka' }] })); await page.click('#bLoad'); await page.waitForTimeout(300);
    ok('D Claude ekleme metni hâlâ ekliyor', (await page.evaluate(() => JSON.parse(localStorage.getItem('odeme-takibi-v1')).items.some(i => i.id === 'yeni1'))));
    // snooze
    await page.evaluate(() => localStorage.removeItem('odeme-takibi-v1-bk')); await page.reload(); await page.waitForTimeout(400);
    await page.click('#bkNx'); await page.waitForTimeout(150);
    ok('D “Sonra” bir hafta erteliyor', !(await vis(page, '#bkN')) && +(await page.evaluate(() => localStorage.getItem('odeme-takibi-v1-bks'))) === NOW + 7 * 864e5);
    // wipe everything, then undo
    await tab(page, 'more'); await page.click('#wipeAll'); await page.waitForTimeout(250);
    const w = await page.evaluate(() => JSON.parse(localStorage.getItem('odeme-takibi-v1')).items.length);
    await page.click('#tUndo'); await page.waitForTimeout(250);
    ok('D bütün kayıtları sil ve geri al', w === 0 && (await page.evaluate(() => JSON.parse(localStorage.getItem('odeme-takibi-v1')).items.length)) > 0);
    ok('D hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- calendar ---------- */
  { const own = JSON.parse(sampleS); own.sample = false;
    own.items.push({ id: 'ay31', name: 'Ay sonu kirası', kind: 'kira', cat: 'kira', amt: 5000, day: 31, start: '2026-12', n: 0, pocket: 'banka', note: '' });
    const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v1': JSON.stringify(own), 'odeme-takibi-v1-help': '1', 'odeme-takibi-v1-bk': String(NOW) } });
    const read = async dl => { const f = path.join(tmp, dl.suggestedFilename()); await dl.saveAs(f); return fs.readFileSync(f, 'utf8'); };
    // a 24-month card plan, first taken 9 months ago, due on the 5th (already passed this month): 15 more months from January
    await payOpen(page, 'k1');
    ok('E ödeme penceresinde takvim düğmeleri', await vis(page, '#pCal'));
    const gc = await page.getAttribute('#pGc', 'href');
    ok('E Google Takvim bağlantısı: aylık, sayılı', /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/.test(gc) && /dates=20270105T070000Z%2F|dates=20270105T070000Z\//.test(gc) && /COUNT%3D15/.test(gc), gc);
    let [dl] = await Promise.all([page.waitForEvent('download'), page.click('#pIcs')]);
    let ics = await read(dl);
    ok('E takvim dosyası: 5 Ocak 10:00, her ay, 15 kez, bir gün önce ve o gün hatırlatma', /DTSTART:20270105T070000Z/.test(ics) && /RRULE:FREQ=MONTHLY;BYMONTHDAY=5;COUNT=15/.test(ics) && /TRIGGER:-P1D/.test(ics) && /TRIGGER:PT0M/.test(ics) && /\r\n/.test(ics) && /SUMMARY:Son ödeme günü: Kredi kartı 1/.test(ics), ics.slice(0, 600));
    await page.click('#pX');
    // the 31st: the last day of short months
    await payOpen(page, 'ay31');
    [dl] = await Promise.all([page.waitForEvent('download'), page.click('#pIcs')]); ics = await read(dl);
    ok('E ayın 31’i: kısa aylarda ayın son günü', /DTSTART:20261231T070000Z/.test(ics) && /RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1\r\n/.test(ics), ics.match(/RRULE[^\r]*/));
    await page.click('#pX');
    // doğalgaz: a link to Gaz Takip
    await payOpen(page, 'dg');
    ok('E doğalgaz faturasında Gaz Takip bağlantısı', await vis(page, '#pGas')); await page.click('#pX');
    await payOpen(page, 'kr');
    ok('E başka faturada Gaz Takip bağlantısı yok', !(await vis(page, '#pGas'))); await page.click('#pX');
    await tab(page, 'more');
    [dl] = await Promise.all([page.waitForEvent('download'), page.click('#calAll')]); ics = await read(dl);
    const nEv = (ics.match(/BEGIN:VEVENT/g) || []).length, nDay = own.items.filter(i => i.day > 0).length;
    ok('E tümünü takvime ekle: günü olan bütün ödemeler', nEv >= nDay - 3 && nEv <= nDay && /END:VCALENDAR\r\n$/.test(ics), nEv + ' / ' + nDay);
    ok('E satırlar 75 baytı geçmiyor', ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
    ok('E hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- look: Sade, colours, text size ---------- */
  { const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v1-help': '1' } });
    await tab(page, 'more');
    await page.check('input[name=gGor][value=sade]', { force: true }); await page.waitForTimeout(150);
    let L = await page.evaluate(() => ({ m: document.getElementById('t3b').media, c: document.querySelector('meta[name=theme-color]').content, k: localStorage.getItem('odeme-takibi-v1-gorunum') }));
    ok('F Sade seçilince 3B kapanıyor', L.m === 'not all' && L.c === '#0a5cff' && L.k === 'sade', JSON.stringify(L));
    await page.check('input[name=gRenk][value=d]', { force: true }); await page.check('input[name=gYazi][value=b]', { force: true }); await page.waitForTimeout(150);
    await page.reload(); await page.waitForTimeout(400);
    L = await page.evaluate(() => ({ m: document.getElementById('t3b').media, t: document.documentElement.dataset.theme, y: document.documentElement.dataset.yazi, bg: getComputedStyle(document.body).backgroundColor }));
    ok('F yeniden açılınca Sade, koyu ve büyük yazı kalıyor', L.m === 'not all' && L.t === 'dark' && L.y === 'b' && L.bg === 'rgb(14, 17, 22)', JSON.stringify(L));
    await tab(page, 'more');
    await page.check('input[name=gGor][value="3b"]', { force: true }); await page.check('input[name=gRenk][value=a]', { force: true }); await page.check('input[name=gYazi][value=n]', { force: true }); await page.waitForTimeout(150);
    L = await page.evaluate(() => ({ m: document.getElementById('t3b').media, t: document.documentElement.dataset.theme || '', y: document.documentElement.dataset.yazi || '', k: ['gorunum', 'renk', 'yazi'].map(k => localStorage.getItem('odeme-takibi-v1-' + k)) }));
    ok('F varsayılanlara dönünce ayarlar siliniyor', L.m === 'all' && !L.t && !L.y && L.k.every(x => x === null), JSON.stringify(L));
    ok('F hata yok', !errs.length, errs.join(' | ')); await close(); }

  /* ---------- 360 px in every look: no overflow, nothing cut ---------- */
  for (const [gor, dark, yz] of [['3b', false, false], ['3b', true, true], ['3b', false, true], ['sade', false, true], ['sade', true, false]]) {
    const seed = { 'odeme-takibi-v1-help': '1' }; if (gor === 'sade') seed['odeme-takibi-v1-gorunum'] = 'sade'; if (yz) seed['odeme-takibi-v1-yazi'] = 'b';
    const { page, errs, close } = await open(url, { seed, viewport: { width: 360, height: 760 }, dark });
    const tag = gor + ' ' + (dark ? 'koyu' : 'açık') + ' ' + (yz ? 'büyük' : 'normal');
    for (const t of ['home', 'debt', 'cash', 'more']) {
      await tab(page, t); await page.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true)); await page.waitForTimeout(100);
      const o = await overflow(page);
      ok('G 360 px ' + tag + ' ' + t + ': taşma yok', ovOK(o), JSON.stringify(o));
    }
    await tab(page, 'home'); for (let i = 0; i < 8; i++) await page.click('#next'); await page.waitForTimeout(100);
    let o = await overflow(page); ok('G 360 px ' + tag + ' Ağustos 2027 (Bu ay düğmesi görünür): taşma yok', ovOK(o) && (await txt(page, '#mon')) === 'Ağustos 2027', JSON.stringify(o));
    await page.click('#today');
    for (const [btn, dlg, then] of [['#add', 'dlg', null], ['#add', 'dlg', '.tile[data-c=kart]'], ['#list [data-p=k2]', 'pdlg', null], ['#helpB', 'hdlg', null]]) {
      await page.click(btn); await page.waitForTimeout(150); if (then) { await page.click(then); await page.waitForTimeout(150); }
      o = await overflow(page); const d = await page.evaluate(id => { const e = document.getElementById(id); return e.scrollWidth - e.clientWidth; }, dlg);
      ok('G 360 px ' + tag + ' ' + dlg + (then ? ' kart formu' : '') + ': pencere taşmıyor', d <= 0 && ovOK(o), d + ' ' + JSON.stringify(o));
      if (shots && dark && yz && dlg === 'pdlg') await page.screenshot({ path: path.join(shots, 'o4-odeme-penceresi.png') });
      await page.keyboard.press('Escape'); await page.waitForTimeout(120);
    }
    if (shots && gor === '3b' && !yz) { await page.screenshot({ path: path.join(shots, 'o5-360.png') }); }
    ok('G 360 px ' + tag + ': hata yok', !errs.length, errs.join(' | ')); await close();
  }
  // wide screen
  { const { page, errs, close } = await open(url, { seed: { 'odeme-takibi-v1-help': '1' }, viewport: { width: 1280, height: 860 } });
    const o = await overflow(page); ok('H geniş ekran: taşma yok, menü solda', ovOK(o) && (await page.evaluate(() => document.getElementById('tabs').getBoundingClientRect().width)) < 120, JSON.stringify(o));
    if (shots) await page.screenshot({ path: path.join(shots, 'o6-genis.png') });
    ok('H hata yok', !errs.length, errs.join(' | ')); await close(); }

  await b.close(); srv.close(); fs.rmSync(tmp, { recursive: true });
  for (const r of res) console.log(r[0], r[1], r[2] ? '— ' + r[2].slice(0, 300) : '');
  console.log(res.filter(r => r[0] !== 'OK  ').length ? 'SOME FAILED' : 'ALL OK');
})().catch(e => { console.error(e); process.exit(1); });
