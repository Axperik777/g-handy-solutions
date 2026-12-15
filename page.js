(() => {
  const button = document.querySelector('.menu');
  const nav = document.getElementById('nav');
  function toggle(open) {
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    nav.classList.toggle('open', open);
  }
  button.addEventListener('click', () => toggle(!nav.classList.contains('open')));
  document.addEventListener('click', event => { if (!button.contains(event.target)) toggle(false); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) { toggle(false); button.focus(); }
  });
  document.addEventListener('focusin', e => { if (!nav.contains(e.target) && e.target!==button) toggle(false); });
  matchMedia('(min-width:941px)').addEventListener('change',()=>toggle(false));
  document.querySelectorAll('svg.ico,svg.art').forEach(svg => svg.setAttribute('aria-hidden','true'));

  // Keep the photo controls and the accessible list in sync.
  const plan = document.getElementById('plan');
  const pinControls = Array.from(plan.querySelectorAll('[data-job]'));
  const options = Array.from(plan.querySelectorAll('.options button'));
  const quote = document.getElementById('plan-request');
  const req = document.querySelector('.mobile-request');
  const mobileQuote = req.querySelector('a');
  const selected = new Set();
  function syncJobs() {
    const jobs = options.filter(item => selected.has(item.dataset.job))
      .map(item => item.querySelector('strong').textContent);
    for (const button of pinControls) {
      button.setAttribute('aria-pressed', String(selected.has(button.dataset.job)));
    }
    const label = jobs.length ? 'Estimate for ' + jobs.length + (jobs.length === 1 ? ' job' : ' jobs') : 'Request an estimate';
    quote.querySelector('span').textContent = label;
    mobileQuote.querySelector('span').textContent = label;
    quote.dataset.estimate = mobileQuote.dataset.estimate = jobs.join(', ');
  }
  for (const button of pinControls) {
    button.addEventListener('click', () => {
      const job = button.dataset.job;
      if (selected.has(job)) selected.delete(job);
      else selected.add(job);
      syncJobs();
    });
  }
  plan.hidden = false;
  document.querySelector('.plan-link').hidden = false;
  const trigger = document.querySelector('.hero [data-estimate]');
  const setSticky = () => {
    const buttonTop = quote.getBoundingClientRect().top;
    req.hidden = trigger.getBoundingClientRect().bottom >= 0 ||
      document.getElementById('contact').getBoundingClientRect().top < innerHeight ||
      (buttonTop < innerHeight && quote.getBoundingClientRect().bottom > 0) || innerHeight < 420;
  };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(setSticky);
    observer.observe(trigger);
    observer.observe(quote);
    observer.observe(document.getElementById('contact'));
    window.addEventListener('resize',setSticky);
  }

  // The six-way logo preview lives outside the production web root.
  if (location.protocol!=='file:' && !['127.0.0.1','localhost'].includes(location.hostname)) return;
  const brand = new URLSearchParams(location.search).get('preview');
  const dirs=['01-House-Wrench','02-GH','03-Workshop','04-Hammer','05-Mr-Handy','06-Beaver'];
  const n=dirs.findIndex(d => d.slice(0,2)===brand);
  if(n<0)return;
  const root='../logos/'+dirs[n]+'/';
  const swatches=[['#093e32','#ffc341','#092f27'],['#142649','#ff954c','#101f3c'],['#812634','#f7c476','#4c1424'],['#171815','#ffca09','#1b1b16'],['#2054d8','#ffac67','#102954'],['#063b3b','#ffac69','#062e2e']];
  const [ink,hi,dark]=swatches[n];
  document.documentElement.style.cssText='--ink:'+ink+';--hi:'+hi+';--dark:'+dark;
  document.querySelectorAll('.wordmark img').forEach(img=>{
    img.src=root+(img.closest('footer')?'Reverse':'G-Handy-Solutions')+'.svg';
    img.style.cssText='height:clamp(50px,5vw,71px);object-fit:contain;object-position:left center';
  });
})();
