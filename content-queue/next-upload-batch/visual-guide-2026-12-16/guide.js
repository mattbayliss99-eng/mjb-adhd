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
    updateLevel(false);
    document.title = page.querySelector('h1').textContent + ' · MJB ADHD visual guide';
    if (move) page.querySelector('h1').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  document.querySelectorAll('.hot').forEach(spot => {
    spot.addEventListener('click',() => {
      if(level===1){level=2;updateLevel(false);}
      const target = document.querySelector('[data-pick="' + spot.dataset.link + '"]');
      select(target.closest('.switch'), target);
      const panel = document.getElementById(spot.dataset.link);
      if (panel.getBoundingClientRect().bottom > window.innerHeight) panel.scrollIntoView({block:'nearest'});
    });
  });
  document.documentElement.classList.add('js');
  const levels = [...document.querySelectorAll('[data-level]')];
  let level=1;
  const notes=['Picture and takeaway','Add the comparison','Add the explanation','Open methods and limits'];
  function updateLevel(reset){
    document.documentElement.dataset.depth=String(level);
    levels.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===level-1)));
    document.querySelector('#levelnote').textContent=notes[level-1];
    pages.forEach(page=>{
      page.querySelectorAll('details').forEach(d=>{d.open=level>=(d.classList.contains('audit')?4:3);});
      let button=page.querySelector('.advance');
      button.textContent=['Explore this chapter ↓','Show the explanation ↓','Check the methods ↓','Back to a glance ↑'][level-1];
    });
    if(reset)window.scrollTo(0,0);
  }
  levels.forEach((btn,i)=>btn.addEventListener('click',()=>{level=i+1;updateLevel(true);}));
  pages.forEach(page=>page.querySelector('.advance').addEventListener('click',()=>{
    level=level%4+1;updateLevel(level===1);
    let target=page.querySelector(['h1','.double h2, .walk h2','details.explain summary','details.audit summary'][level-1]);
    if(target){target.setAttribute('tabindex',target.tagName==='SUMMARY'?'0':'-1');target.focus({preventScroll:true});if(level!==1)target.scrollIntoView({block:'start'});}
  }));
  const evidence=document.querySelector('#testselect');
  function match(){
    const selected=[...evidence.querySelectorAll(':checked')].map(x=>x.value);
    document.querySelectorAll('[data-key]').forEach(item=>{item.hidden=!selected.includes(item.dataset.key);});
    document.querySelector('#empty').hidden=!!selected.length;
  }
  evidence.addEventListener('change',match);
  match();
  const quiz=document.querySelector('#quiz'),result=document.querySelector('#feedback');
  quiz.addEventListener('change',()=>{result.textContent='';});
  document.querySelector('#check').addEventListener('click',()=>{
    const chosen=[...quiz.querySelectorAll(':checked')].map(n=>n.value);
    if(!chosen.length){result.textContent='Choose at least one statement.';return;}
    const explains=[];
    if(!chosen.includes('a')) explains.push('His own account supports how he felt.');
    if(chosen.includes('b')) explains.push('His disagreement cannot verify the assessment either way.');
    if(!chosen.includes('c')) explains.push('Home and school outcomes differed.');
    if(chosen.includes('d')) explains.push('Several things changed together, so we cannot isolate one cause.');
    result.textContent=explains.join(' ')||'Exactly. His experience and the difference between settings were described. Diagnosing him or isolating one cause would take more evidence.';
  });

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
