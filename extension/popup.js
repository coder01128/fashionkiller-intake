const out = document.getElementById('out');
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = txt; return e; };

async function run(){
  out.textContent = 'Reading the page. Keep this open...';
  try {
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    const u = new URL(tab?.url || 'about:blank');
    if (!/(^|\.)aliexpress\.[a-z.]+$/.test(u.hostname) || !/\/item\//.test(u.pathname)) throw new Error('Open an AliExpress product page first. Other sites are not set up yet.');
    const [{result}] = await chrome.scripting.executeScript({target: {tabId: tab.id}, func: extractAliExpress});
    if (!result || result.error) throw new Error(result?.error || 'Nothing could be read from this page.');
    await navigator.clipboard.writeText(JSON.stringify(result));
    out.replaceChildren(el('div', 'ok', 'Copied. Now press Ctrl+V in Intake.'));
    const ul = document.createElement('ul');
    for (const [k, v] of [['Price', result.price == null ? '' : `${result.price} ${result.currency}`], ['Colours', result.colours.length], ['Photos', result.photos.length], ['Specs', result.specs.length], ['Description images', result.description.length]]){
      const li = el('li', '', k); li.append(el('b', v ? '' : 'none', v || 'not found')); ul.append(li);
    }
    out.append(el('div', '', result.name), ul);
    out.firstChild.style.marginBottom = '10px';
  } catch(e){
    const b = el('button', '', 'Try again'); b.onclick = run;
    out.replaceChildren(el('div', 'err', e.message), b);
  }
}
run();
