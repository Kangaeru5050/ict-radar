(() => {
  const header = document.querySelector('.site-header');
  const pageNav = header?.querySelector('nav');
  if (!header || !pageNav) return;

  pageNav.classList.add('local-nav');
  pageNav.setAttribute('aria-label', pageNav.getAttribute('aria-label') || 'このページのメニュー');
  header.insertAdjacentElement('afterend', pageNav);

  const links = [
    ['radar', 'RADAR｜知る'],
    ['academy', 'ACADEMY｜学ぶ'],
    ['check', 'CHECK｜測る'],
    ['field', 'FIELD｜実践'],
    ['library', 'LIBRARY｜調べる'],
    ['career', 'CAREER｜成長']
  ];
  const academyPages = new Set(['network.html', 'peripherals.html', 'security.html', 'account.html', 'privacy.html', 'copyright.html', 'policy.html', 'vdi.html']);
  const page = location.pathname.split('/').pop() || 'index.html';
  const current = academyPages.has(page) ? 'academy' : page === 'diagnosis.html' ? 'check' : '';
  const globalNav = document.createElement('nav');
  globalNav.className = 'global-nav';
  globalNav.setAttribute('aria-label', 'ICT RADAR 6カテゴリー');
  links.forEach(([id, label]) => {
    const link = document.createElement('a');
    link.href = `index.html#category-${id}`;
    link.textContent = label;
    if (id === current) link.setAttribute('aria-current', 'page');
    globalNav.append(link);
  });
  header.append(globalNav);
  if(page!=='first.html'){
    const quick=document.createElement('a');
    quick.href='first.html#now';
    quick.textContent='授業中の初動';
    pageNav.prepend(quick);
  }
})();
