export function highlightActiveLink() {
  const here = (location.pathname.split('/').pop() || 'index.html').toLowerCase();

  const navLinks = document.querySelectorAll('header nav ul a[href]');

  navLinks.forEach(a => {
    let href = a.getAttribute('href');
    try { href = (new URL(href, location.href)).pathname.split('/').pop(); } catch (_) { }
    href = (href || '').toLowerCase();

    const isIndex = x => x === '' || x === '/' || x === 'index' || x === 'index.html';
    const match = (isIndex(here) && isIndex(href)) || (href && here === href);

    if (match) {
      a.classList.add('accent', 'font-semibold');
      a.classList.remove('hover:text-neutral-300');
    }
  });
}

highlightActiveLink();