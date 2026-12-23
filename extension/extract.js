// Runs inside the open AliExpress product page. Must stay self-contained: Chrome copies this one function into the tab.
// AliExpress class names end in a random hash, so selectors match only the stable first part.
async function extractAliExpress(){
  const $ = (s, r=document) => r.querySelector(s), $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const text = e => (e?.innerText || e?.textContent || '').replace(/\s+/g, ' ').trim();
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const until = async (fn, ms) => { for (const end = Date.now()+ms; Date.now() < end; await wait(200)) { const v = fn(); if (v) return v; } return null; };
  // .../abc.jpg_220x220q75.jpg_.avif is a thumbnail of .../abc.jpg
  const full = u => { try { const x = new URL(u, location.href); return 'https://' + x.host + x.pathname.replace(/(\.(?:jpe?g|png|webp))_.*$/i, '$1'); } catch(e){ return ''; } };
  const isPhoto = u => /\/kf\/[^/]+\.(jpe?g|png|webp)$/i.test(u);
  const uniq = a => [...new Set(a.filter(Boolean))];

  // The product panel appears before its buttons respond, hence the extra second
  await until(() => $('[class*="sku-item--property"]') && text($('.pdp-info-right [class*="title--wrap"] h1')), 8000);
  await wait(1000);

  let ld = {};
  for (const s of $$('script[type="application/ld+json"]')){
    try { const p = [].concat(JSON.parse(s.textContent)).find(x => x?.['@type'] === 'Product'); if (p) { ld = p; break; } } catch(e){}
  }
  const offer = [].concat(ld.offers || [])[0] || {};
  const name = text($('.pdp-info-right [class*="title--wrap"] h1')) || text($('h1[data-pl="product-title"]')) || (ld.name || '').replace(/\s*-\s*AliExpress.*$/i, '');
  if (!name) return {error: 'No product found on this page. Wait for it to finish loading, then try again.'};

  // "R1,356.52", "US $12.30", "12,30 €"
  const number = s => {
    const m = String(s||'').match(/\d[\d.,\s]*/); if (!m) return null;
    let n = m[0].replace(/\s/g, '').replace(/[.,]$/, '');
    if (/[.,]\d{1,2}$/.test(n)) n = n.slice(0, -3).replace(/[.,]/g, '') + n.slice(-3).replace(',', '.'); else n = n.replace(/[.,]/g, '');
    const v = parseFloat(n); return isFinite(v) ? v : null;
  };
  const price = number(text($('.pdp-info-right [class*="price-default--current"], .pdp-info-right [class*="price--current"]'))) ?? number(offer.price);

  const colours = [], sizes = [];
  for (const prop of $$('[class*="sku-item--property"]')){
    const title = text($('[class*="sku-item--title"]', prop)).toLowerCase();
    const values = $$('[class*="sku-item--image"], [class*="sku-item--text"]', prop).map(e => ($('img', e)?.alt || e.title || text(e)).trim());
    if (/colou?r/.test(title)) colours.push(...values); else if (/size/.test(title)) sizes.push(...values);
  }

  // Some products give measurements as text, but only after a size is clicked, and one size at a time.
  // The size that was already chosen goes last: that shows its measurements and leaves the page as it was.
  const measures = [];
  const sizeProp = $$('[class*="sku-item--property"]').find(p => /size/i.test(text($('[class*="sku-item--title"]', p))));
  if (sizeProp){
    const rows = () => $$('[class*="sku-item--sizeInfoItem"]', sizeProp), chosen = b => /sku-item--selected/.test(b.className);
    const btns = $$('[class*="sku-item--text"]', sizeProp), was = btns.find(chosen), found = new Map();
    for (const b of [...btns.filter(b => b !== was), was].filter(Boolean)){
      if (!chosen(b)) b.click();
      if (!await until(() => chosen(b) && rows().length, 1000)) { if (found.size) continue; break; }
      await wait(300);
      const m = rows().map(e => [text($('[class*="sizeInfoName"]', e)).replace(/[:：]\s*$/, ''), text($('[class*="sizeInfoValue"]', e))]).filter(([k,v]) => k && v);
      if (m.length) found.set(b, m);
    }
    if (was && !chosen(was)) was.click();
    for (const b of btns) if (found.has(b)) measures.push([b.title || text(b), found.get(b)]);
  }

  // Everything below the fold loads only when scrolled to, specs and description included
  const startY = scrollY;
  const reveal = (sel, ready, ms) => until(() => {
    const e = $(sel);
    if (e) e.scrollIntoView({block: 'start'}); else scrollBy(0, innerHeight * 0.8);
    return ready();
  }, ms);

  const specRows = () => $$('#nav-specification [class*="specification--prop"]');
  await reveal('#nav-specification', () => specRows().length, 8000);
  const more = $$('#nav-specification button').find(b => /more/i.test(text(b)));
  if (more) { const n = specRows().length; more.click(); await until(() => specRows().length > n, 2000); }
  const specs = specRows().map(e => [text($('[class*="specification--title"]', e)), text($('[class*="specification--desc"]', e))]).filter(([k,v]) => k && v);

  // The description holds the sizing chart. It usually sits in a shadow root.
  const descImgs = () => { const d = $('#product-description') || $('#nav-description'); return d ? [d, ...$$('*', d).map(e => e.shadowRoot).filter(Boolean)].flatMap(r => $$('img', r)) : []; };
  await reveal('#nav-description', () => descImgs().length, 10000);
  await until(() => descImgs().every(x => x.complete), 6000);
  const description = uniq(descImgs()
    .filter(i => !i.naturalWidth || (i.naturalWidth >= 200 && i.naturalHeight >= 120))
    .map(i => full(i.currentSrc || i.src)).filter(isPhoto));
  scrollTo(0, startY);

  const photos = uniq([...$$('[class*="slider--img"] img').map(i => full(i.src)), ...[].concat(ld.image || []).map(full)]).filter(isPhoto);
  return {
    fkIntake: 1, source: 'aliexpress', url: location.origin + location.pathname, name, price,
    currency: offer.priceCurrency || '', colours: uniq(colours), sizes: uniq(sizes), measures, specs, photos,
    description: description.filter(u => !photos.includes(u)), store: text($('[class*="store-detail--storeName--"]')),
  };
}
