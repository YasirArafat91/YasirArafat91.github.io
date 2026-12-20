// ── Shared side panel and footer ──
// Edit the menu, the photo, the status line, the name or the title here; every page uses this file.
const NAV_LINKS = [
  ['index.html',        'About'],
  ['timeline.html',     'Timeline'],
  ['research.html',     'Research'],
  ['publications.html', 'Publications'],
  ['projects.html',     'Projects'],
  ['experience.html',   'Experience'],
  ['teaching.html',     'Teaching'],
  ['talks.html',        'Talks & Conferences'],
  ['reviews.html',      'Reviews'],
  ['contact.html',      'Contact'],
];
const PROFILE_PHOTO = 'assets/profile-sketch.jpg';
const PROFILE_NAME = 'Md Yasir Arafat';
// Status pill under the photo (e.g. 'Writing thesis'). Leave '' to hide it.
const PROFILE_STATUS = '';
const PROFILE_TITLE = "<span>PhD Researcher, CRIL –</span> <span>Université d'Artois, France</span><br><span>Assistant Professor,</span> <span>JUST, Bangladesh</span>";
// Contact address. It is never shown on the page; the contact form opens the
// visitor's email app addressed to it.
// Written in two parts so simple address-harvesting bots don't find it.
const CONTACT_EMAIL = ['arafat.cse.just', 'gmail.com'].join('@');

// CV button: opens the CV PDF (generated from cv/cv.html).
const CV_ENABLED = true; // set to false to hide the CV button
const CV_LINK = 'cv/Md_Yasir_Arafat_CV.pdf';
// LinkedIn profile, shown as an icon in the side panel.
const LINKEDIN_URL = 'https://www.linkedin.com/in/md-yasir-arafat-66277779';
// ORCID iD, shown as an icon next to LinkedIn.
const ORCID_URL = 'https://orcid.org/0000-0002-4278-147X';
const FOOTER_TEXT = "© 2026 Md Yasir Arafat · PhD Researcher, CRIL – Université d'Artois, France · Assistant Professor, JUST, Bangladesh";

const pageOf = url => new URL(url, location.href).pathname.split('/').pop() || 'index.html';

(function renderChrome() {
  const links = NAV_LINKS.map(([href, label]) =>
    `<li><a href="${href}" data-page="${href}">${label}</a></li>`).join('');
  document.getElementById('site-nav').outerHTML = `
<aside class="sidebar">
  <div class="side-top">
    <a class="side-photo" href="index.html"><img src="${PROFILE_PHOTO}" alt="Sketch portrait of ${PROFILE_NAME}"></a>
    <div class="side-id">
      ${PROFILE_STATUS ? `<div class="side-status">${PROFILE_STATUS}</div>` : ''}
      <div class="side-name">${PROFILE_NAME}</div>
      <div class="side-title">${PROFILE_TITLE}</div>
    </div>
    <button class="hamburger" id="hamburger" aria-label="Menu"><span></span><span></span><span></span></button>
  </div>
  <nav class="side-nav" id="sideNav">
    <ul class="side-menu">${links}</ul>
    <div class="side-actions">
      <a class="nav-icon" href="${LINKEDIN_URL}" target="_blank" rel="noopener" aria-label="LinkedIn profile" title="LinkedIn">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>
      </a>
      <a class="nav-icon" href="${ORCID_URL}" target="_blank" rel="noopener" aria-label="ORCID iD 0000-0002-4278-147X" title="ORCID">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C5.372 0 0 5.372 0 12s5.372 12 12 12 12-5.372 12-12S18.628 0 12 0zM7.369 4.378c.525 0 .947.431.947.947s-.422.947-.947.947a.95.95 0 0 1-.947-.947c0-.525.422-.947.947-.947zm-.722 3.038h1.444v10.041H6.647V7.416zm3.562 0h3.9c3.712 0 5.344 2.653 5.344 5.025 0 2.578-2.016 5.025-5.325 5.025h-3.919V7.416zm1.444 1.303v7.444h2.297c3.272 0 4.022-2.484 4.022-3.722 0-2.016-1.284-3.722-4.097-3.722h-2.222z"/></svg>
      </a>
      ${CV_ENABLED ? `<a class="nav-cta" href="${CV_LINK}" target="_blank">CV ↓</a>` : ''}
    </div>
  </nav>
</aside>`;
  document.getElementById('site-footer').outerHTML = `<footer><span>${FOOTER_TEXT}</span></footer>`;
})();

function markActive() {
  // a project's detail page belongs to Projects in the menu
  const here = pageOf(location.href) === 'project.html' ? 'projects.html' : pageOf(location.href);
  document.querySelectorAll('.side-menu a').forEach(a =>
    a.classList.toggle('active', a.dataset.page === here));
}
markActive();

// Hamburger menu (small screens)
const sideNav = document.getElementById('sideNav');
document.getElementById('hamburger').addEventListener('click', () => sideNav.classList.toggle('open'));

// ── Page switching ──
// Links to the site's own pages load the page's <main> into the right-hand panel,
// so the side panel stays in place. Each page still works when opened directly.
const siteDir = location.pathname.replace(/[^/]*$/, '');
async function showPage(url, push) {
  const target = new URL(url, location.href);
  try {
    const res = await fetch(target.pathname);
    if (!res.ok) throw new Error(res.status);
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    document.querySelector('main').innerHTML = doc.querySelector('main').innerHTML;
    document.title = doc.title;
  } catch (err) {
    location.href = target.href; // fall back to a normal page load
    return;
  }
  if (push) history.pushState(null, '', target.href);
  markActive();
  sideNav.classList.remove('open');
  watchFadeIns(document.querySelector('main'));
  renderData(document.querySelector('main'));
  const anchor = target.hash && document.querySelector(target.hash);
  if (anchor) anchor.scrollIntoView(); else window.scrollTo(0, 0);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || a.target || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || !url.pathname.startsWith(siteDir)) return;
  const file = url.pathname.slice(siteDir.length);
  if (file.includes('/') || !(file === '' || file.endsWith('.html'))) return;
  if (pageOf(url.href) === pageOf(location.href) && url.hash) return; // same page, jump to anchor
  e.preventDefault();
  showPage(url.href, true);
});
window.addEventListener('popstate', () => showPage(location.href, false));

// Publication year filter (event delegation, so it also works for sections loaded into the main page)
document.addEventListener('click', e => {
  if (!e.target.matches('#pubFilters .filter-btn')) return;
  document.querySelectorAll('#pubFilters .filter-btn').forEach(b => b.classList.remove('active'));
  e.target.classList.add('active');
  const year = e.target.dataset.year;
  document.querySelectorAll('.pub-card').forEach(card => {
    card.style.display = (year === 'all' || card.dataset.year === year) ? 'flex' : 'none';
  });
});

// Contact form: open the visitor's email app with the message filled in
document.addEventListener('submit', e => {
  if (e.target.id !== 'contactForm') return;
  e.preventDefault();
  const name = document.getElementById('cfName').value.trim();
  const from = document.getElementById('cfEmail').value.trim();
  const message = document.getElementById('cfMessage').value.trim();
  const subject = `Website message from ${name}`;
  const body = `${message}\n\n${name}\n${from}`;
  location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

// Project filters: #projFilters filters the whole page, #acadFilters the student projects.
// Each entry lists the keys it answers to in data-keys; a section with nothing left is hidden.
document.addEventListener('click', e => {
  const btn = e.target.closest('#projFilters .filter-btn, #acadFilters .filter-btn');
  if (!btn) return;
  const bar = btn.parentElement, key = btn.dataset.filter;
  bar.querySelectorAll('.filter-btn').forEach(b => b.classList.toggle('active', b === btn));
  if (bar.id === 'projFilters') {
    const acadBar = document.getElementById('acadFilters');
    if (acadBar) acadBar.querySelectorAll('.filter-btn').forEach(b => b.classList.toggle('active', b.dataset.filter === 'all'));
  }
  const scope = bar.id === 'acadFilters' ? document.getElementById('acadList') : document.querySelector('main');
  scope.querySelectorAll('.proj-item').forEach(item => {
    item.style.display = key === 'all' || item.dataset.keys.split(' ').includes(key) ? '' : 'none';
  });
  // hide year groups and whole sections that have nothing left to show
  scope.querySelectorAll('.proj-group').forEach(g =>
    g.style.display = [...g.querySelectorAll('.proj-item')].some(i => i.style.display !== 'none') ? '' : 'none');
  if (bar.id === 'projFilters') {
    ['#projList', '#acadList', '#devList'].forEach(sel => {
      const list = document.querySelector(sel);
      if (!list) return;
      const block = list.closest('.proj-block');
      if (!list.querySelector('.proj-item')) return; // empty blocks stay hidden
      block.style.display = [...list.querySelectorAll('.proj-item')].some(i => i.style.display !== 'none') ? '' : 'none';
    });
  }
});

// Data-driven lists (timeline, publications, projects, talks, reviews, teaching) are drawn by assets/js/render.js.


// Fade-in on scroll
const observer = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); observer.unobserve(e.target); } });
}, { threshold: 0.08 });
const watchFadeIns = root => root.querySelectorAll('.fade-in').forEach(el => observer.observe(el));

watchFadeIns(document);
renderData(document);
