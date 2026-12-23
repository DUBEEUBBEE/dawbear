// Keep the original hash router and exercise state untouched.
const nav = document.querySelector('.lab-modes');
const extra = document.getElementById('lab-extra-tools');
const status = document.getElementById('lab-extra-status');
if (nav && extra && status) {
  const summary = extra.querySelector('summary');
  function sync() {
    const active = extra.querySelector('a[aria-current="location"]');
    extra.dataset.active = String(Boolean(active));
    status.textContent = active ? active.textContent.trim() : '12개 추가 실습';
  }
  sync();
  new MutationObserver(sync).observe(nav, {subtree:true, attributes:true, attributeFilter:['aria-current']});
  nav.addEventListener('click', e => {
    if (e.target.closest('a[href^="#"]')) {
      if (extra.open && extra.contains(e.target)) summary.focus({preventScroll:true});
      extra.open = false;
    }
  });
  document.addEventListener('pointerdown', e => { if(extra.open && !extra.contains(e.target)) extra.open = false; });
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && extra.open) {extra.open = false;summary.focus({preventScroll:true});}});
  window.addEventListener('hashchange', () => {extra.open = false;});
}
