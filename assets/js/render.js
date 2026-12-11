// ── Data-driven lists ──
// Activities, publications, talks and reviews are stored in data/*.json and drawn here.
// Add or edit entries with the local form (python3 admin.py → http://localhost:8000/admin.html)
// or by editing the JSON files.
//
// All text is shown as plain text. Only **bold** and [label](link) become formatting,
// so an entry can never inject HTML or scripts into the page.

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function safeUrl(url) {
  return /^(https?:\/\/|mailto:|[\w.\-\/#]+$)/.test(url) ? url : '#';
}
function lightMarkup(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, url) => {
      if (safeUrl(url) === '#') return m;
      const external = /^https?:\/\//.test(url) ? ' target="_blank" rel="noopener"' : '';
      return `<a href="${url}"${external}>${label}</a>`;
    });
}
// Dates are stored as 2026, 2026-11 or 2026-11-03 so they sort as text.
const sortKey = d => String(d).padEnd(10, '-00');
const byDateDesc = key => (a, b) => sortKey(b[key]).localeCompare(sortKey(a[key]));
function formatMonth(d) {
  const [y, m] = String(d).split('-');
  return m ? `${MONTHS[parseInt(m, 10) - 1]} ${y}` : y;
}
async function loadData(name) {
  const res = await fetch(`data/${name}.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

// ── Activities ──
function activitiesHtml(items) {
  items = [...items].sort(byDateDesc('date'));
  const years = [...new Set(items.map(i => String(i.date).slice(0, 4)))];
  return years.map(y => `
    <div class="talks-year-group">
      <div class="talks-year-heading">${escapeHtml(y)}</div>
      ${items.filter(i => String(i.date).startsWith(y)).map(i => `
      <div class="news-item">
        <div class="news-date">${escapeHtml(formatMonth(i.date))}</div>
        <div class="news-text">${lightMarkup(i.text)}</div>
      </div>`).join('')}
    </div>`).join('');
}

// ── Publications ──
const sortPublications = items => [...items].sort((a, b) => b.year - a.year);
function publicationCardHtml(p, n) {
  const tag = (txt, style) => `<span class="pub-year-tag"${style ? ` style="${style}"` : ''}>${escapeHtml(txt)}</span>`;
  return `
    <div class="pub-card" data-year="${escapeHtml(p.year)}">
      <span class="pub-num">${String(n).padStart(2, '0')}</span>
      <div>
        <div class="pub-title">${lightMarkup(p.title)}</div>
        <div class="pub-authors">${lightMarkup(p.authors)}</div>
        <div class="pub-venue">${lightMarkup(p.venue)}</div>
        <div class="pub-links">
          ${tag(p.year)}
          ${(p.links || []).map(l => `<a class="pub-link" href="${escapeHtml(safeUrl(l.url))}" target="_blank" rel="noopener">${escapeHtml(l.label)}</a>`).join('')}
          ${p.status ? tag(p.status, 'background:#fef3c7;color:#92400e;border-color:#fcd34d;') : ''}
          ${(p.tags || []).map(t => tag(t, 'background:var(--blue-light);color:var(--blue);border-color:#c0d2f7;')).join('')}
        </div>
      </div>
    </div>`;
}
function renderPublicationsInto(root, items) {
  items = sortPublications(items);
  const list = root.querySelector('#pubList');
  const filters = root.querySelector('#pubFilters');
  if (filters) {
    const years = [...new Set(items.map(p => p.year))];
    filters.innerHTML = `<button class="filter-btn active" data-year="all">All Years</button>` +
      years.map(y => `<button class="filter-btn" data-year="${escapeHtml(y)}">${escapeHtml(y)}</button>`).join('');
  }
  if (list) list.innerHTML = items.map((p, i) => publicationCardHtml(p, i + 1)).join('');
}

// ── Talks ──
const TALK_TYPES = {
  oral:     { badge: 'Oral',         cls: 'oral',       group: 'Oral Presentations' },
  abstract: { badge: 'Abstract',     cls: 'conference', group: 'Oral Presentations' },
  invited:  { badge: 'Invited Talk', cls: 'event',      group: 'Seminars & Workshops' },
  seminar:  { badge: 'Seminar',      cls: 'event',      group: 'Seminars & Workshops' },
  workshop: { badge: 'Workshop',     cls: 'event',      group: 'Seminars & Workshops' },
  poster:   { badge: 'Poster',       cls: 'poster',     group: 'Posters' },
};
const TALK_GROUPS = ['Oral Presentations', 'Seminars & Workshops', 'Posters'];
function talksHtml(items) {
  items = [...items].sort(byDateDesc('date'));
  const years = [...new Set(items.map(t => String(t.date).slice(0, 4)))];
  return years.map(y => {
    const inYear = items.filter(t => String(t.date).startsWith(y));
    const groups = TALK_GROUPS.map(g => {
      const list = inYear.filter(t => (TALK_TYPES[t.type] || TALK_TYPES.oral).group === g);
      if (!list.length) return '';
      return `<p class="talks-subheading">${escapeHtml(g)}</p>` + list.map(t => {
        const type = TALK_TYPES[t.type] || TALK_TYPES.oral;
        const meta = [t.authors, t.venue].filter(Boolean).map(lightMarkup).join(' · ');
        return `
        <div class="talk-item">
          <span class="talk-type-badge ${type.cls}">${escapeHtml(type.badge)}</span>
          <div>
            <div class="talk-title">${lightMarkup(t.title)}</div>
            <div class="talk-meta">${meta}</div>
            <div class="talk-date">${escapeHtml(t.when || formatMonth(t.date))}</div>
          </div>
        </div>`;
      }).join('');
    }).join('');
    return `<div class="talks-year-group"><div class="talks-year-heading">${escapeHtml(y)}</div>${groups}</div>`;
  }).join('');
}

// ── Reviews ──
const REVIEW_ICONS = {
  book:   '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="9" y1="9" x2="15" y2="9"/><line x1="9" y1="13" x2="13" y2="13"/>',
  globe:  '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
  clock:  '<circle cx="12" cy="12" r="10"/><path d="M12 8v4l3 3"/><path d="M2 12h2M20 12h2M12 2v2M12 20v2"/>',
  people: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
};
const CAL_ICON = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
const LINK_ICON = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>';
const sortReviews = items => [...items].sort((a, b) => b.year - a.year);
function reviewCardHtml(r) {
  return `
    <div class="review-card">
      <div class="review-card-header">
        <div class="review-icon"><svg viewBox="0 0 24 24">${REVIEW_ICONS[r.icon] || REVIEW_ICONS.book}</svg></div>
        <div>
          <div class="review-venue">${escapeHtml(r.venue)}</div>
          <div class="review-venue-abbr">${escapeHtml(r.details)}</div>
        </div>
      </div>
      <div class="review-card-body">
        <div class="review-stat">
          <div class="review-count">${escapeHtml(r.count)}</div>
          <div class="review-count-label"><strong>${escapeHtml(r.countLabel)}</strong> ${escapeHtml(r.kind)}</div>
        </div>
        <div class="review-year-badge">${CAL_ICON} ${escapeHtml(r.year)}</div>
        ${r.link && r.link.url ? `<a href="${escapeHtml(safeUrl(r.link.url))}" target="_blank" rel="noopener" class="review-link">${LINK_ICON} ${escapeHtml(r.link.label || 'Link')}</a>` : ''}
        ${r.note ? `<div class="review-cert-note">${lightMarkup(r.note)}</div>` : ''}
      </div>
    </div>`;
}
function reviewSummaryHtml(items) {
  const total = items.reduce((s, r) => s + (Number(r.count) || 0), 0);
  const years = items.map(r => Number(r.year)).filter(Boolean);
  const lo = Math.min(...years), hi = Math.max(...years);
  const range = !years.length ? '—' : lo === hi ? String(hi) : `${lo}–${String(hi).slice(2)}`;
  // listed oldest first, as in the original sentence
  const names = [...items].sort((a, b) => a.year - b.year).map(r => `<em>${escapeHtml(r.short || r.venue)}</em>`);
  const list = names.length > 1 ? names.slice(0, -1).join(', ') + ', and ' + names.at(-1) : names.join('');
  return `
    <div class="review-summary-item"><div class="review-summary-num">${total}</div><div class="review-summary-lbl">Manuscripts Reviewed</div></div>
    <div class="review-summary-divider"></div>
    <div class="review-summary-item"><div class="review-summary-num">${items.length}</div><div class="review-summary-lbl">Venues</div></div>
    <div class="review-summary-divider"></div>
    <div class="review-summary-item"><div class="review-summary-num">${range}</div><div class="review-summary-lbl">Review ${lo === hi ? 'Year' : 'Years'}</div></div>
    <div class="review-summary-divider"></div>
    <div class="review-summary-desc">Md Yasir Arafat serves as a peer reviewer for high-impact international journals and top-tier AI/ML conferences, including ${list}.</div>`;
}

// ── Draw whatever data-driven blocks are on the page ──
async function renderInto(root, selector, name, draw) {
  const box = root.querySelector(selector);
  if (!box) return;
  try { draw(box, await loadData(name)); }
  catch (err) { box.innerHTML = `<p class="news-text">Could not load ${name}.</p>`; }
}
// ── Teaching ──
function teachingGroupHtml(t) {
  const courses = (t.courses || []).map(c => `<li>${lightMarkup(c)}</li>`).join('');
  return `<div class="teach-group">
  <div class="teach-period">${escapeHtml(t.period || '')}</div>
  <h3>${escapeHtml(t.role || '')}</h3>
  <div class="teach-inst">${lightMarkup(t.institution || '')}</div>
  ${t.level ? `<div class="teach-level">${escapeHtml(t.level)}</div>` : ''}
  <ul>${courses}</ul>
  ${t.note ? `<p class="teach-note">${lightMarkup(t.note)}</p>` : ''}
</div>`;
}
function teachingHtml(items) {
  return [...items].sort((a, b) => (b.start || 0) - (a.start || 0)).map(teachingGroupHtml).join('');
}

// ── Citation metrics (newest entry of data/scholar.json) ──
function scholarNoteHtml(m) {
  return `Citation metrics from <a href="https://scholar.google.com/citations?user=7-J5DYwAAAAJ&amp;hl=en" target="_blank" rel="noopener">Google Scholar</a>, updated ${escapeHtml(formatMonth(m.date))} · <a href="https://orcid.org/0000-0002-4278-147X" target="_blank" rel="noopener">ORCID</a>.`;
}
function renderScholar(root) {
  const els = root.querySelectorAll('[data-scholar]');
  if (!els.length) return;
  loadData('scholar').then(d => {
    const m = [...d].sort((a, b) => sortKey(b.date).localeCompare(sortKey(a.date)))[0];
    if (!m) return;
    els.forEach(el => {
      const k = el.dataset.scholar;
      if (k === 'note') el.innerHTML = scholarNoteHtml(m);
      else if (m[k] !== undefined) el.textContent = m[k];
    });
  }).catch(() => {});
}

function renderData(root) {
  renderScholar(root);
  renderInto(root, '#activityList', 'activities', (box, d) => { box.innerHTML = activitiesHtml(d); });
  renderInto(root, '#pubList', 'publications', (box, d) => renderPublicationsInto(root, d));
  renderInto(root, '#talkList', 'talks', (box, d) => { box.innerHTML = talksHtml(d); });
  renderInto(root, '#teachList', 'teaching', (box, d) => { box.innerHTML = teachingHtml(d); });
  renderInto(root, '#reviewList', 'reviews', (box, d) => {
    box.innerHTML = sortReviews(d).map(reviewCardHtml).join('');
    const summary = root.querySelector('#reviewSummary');
    if (summary) summary.innerHTML = reviewSummaryHtml(d);
  });
  // counts shown elsewhere, e.g. <div data-count="publications">7</div> on the About page
  root.querySelectorAll('[data-count]').forEach(el =>
    loadData(el.dataset.count).then(d => { el.textContent = d.length; }).catch(() => {}));
}
