(() => {
  const pages = Array.from(document.querySelectorAll('article'));
  const links = document.querySelectorAll('nav a');
  const groups = document.querySelectorAll('.switch');
  function select(group,button) {
    if (button.dataset.pick.startsWith('step')) {
      document.querySelectorAll('.hot').forEach(spot => spot.setAttribute('aria-pressed',String(spot.dataset.link === button.dataset.pick)));
    }
    group.querySelectorAll('button').forEach(other => {
      const active = button === other;
      other.setAttribute('aria-pressed', String(active));
      document.getElementById(other.dataset.pick).hidden = !active;
    });
  }
  groups.forEach(group => {
    const buttons = Array.from(group.querySelectorAll('button'));
    select(group,buttons[0]);
    buttons.forEach((b,i) => {
      b.addEventListener('click', () => select(group,b));
      b.addEventListener('keydown',e => {
        const dir = {ArrowLeft:-1, ArrowRight:1}[e.key];
        if (!dir) return;
        e.preventDefault();
        const other = buttons[(i + dir + buttons.length) % buttons.length];
        other.focus(); select(group,other);
      });
    });
  });
  function show(move) {
    
    const page = pages.find(p => p.id === location.hash.slice(1)) || pages[0];
    pages.forEach(p => {p.hidden = p !== page});
    links.forEach(a => {
      if (a.hash.slice(1) === page.id) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    document.title = page.querySelector('h1').textContent + ' · MJB ADHD visual guide';
    if (move) page.querySelector('h1').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  document.querySelectorAll('.hot').forEach(spot => {
    spot.addEventListener('click',() => {
      const target = document.querySelector('[data-pick="' + spot.dataset.link + '"]');
      select(target.closest('.switch'), target);
      const panel = document.getElementById(spot.dataset.link);
      if (panel.getBoundingClientRect().bottom > window.innerHeight) panel.scrollIntoView({block:'nearest'});
    });
  });
  document.documentElement.classList.add('js');
  show(false);
  window.addEventListener('hashchange',() => show(true));
  document.querySelector('.skip').addEventListener('click', e => {
    e.preventDefault(); document.getElementById('guide').focus();
  });
  let closed = [];
  window.addEventListener('beforeprint', () => {
    closed = Array.from(document.querySelectorAll('details:not([open])'));
    closed.forEach(d => d.open = true);
  });
  window.addEventListener('afterprint', () => closed.forEach(d => d.open = false));
})();
