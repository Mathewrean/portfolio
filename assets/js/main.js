const VIEW_IDS = ['home', 'about', 'resume', 'certificates', 'projects', 'challenges', 'writeups', 'contact', 'gallery', 'research'];
const themeKey = 'portfolio_theme';
const repoMeta = document.querySelector('meta[name="repo-base-path"]');
const pathBaseMatch = window.location.pathname.match(/^(.*\/portfolio)(?:\/|$)/);
const normalizedBase = pathBaseMatch ? pathBaseMatch[1] : '';
const DATA_ROOT = `${normalizedBase ? `${normalizedBase}/` : ''}data`;
const CONTENT_ROOT = `${normalizedBase ? `${normalizedBase}/` : ''}content`;

console.log(`[PORTFOLIO] base="${normalizedBase}" data="${DATA_ROOT}"`);

// Immediately flag that the script is running
document.documentElement.setAttribute('data-js-loaded', 'true');

const PLATFORM_TABS = [
  { slug: 'tryhackme', label: 'TryHackMe' },
  { slug: 'hackthebox', label: 'HackTheBox' },
  { slug: 'ctfzone', label: 'CTFZone' },
  { slug: 'ctfroom', label: 'CTFROOM' },
  { slug: 'picoctf', label: 'PicoCTF' },
  { slug: 'others', label: 'Others' },
];
const CATEGORY_OPTIONS = [
  'Web Exploitation',
  'Cryptography',
  'Reverse Engineering',
  'Binary Exploitation (Pwn)',
  'Forensics',
  'OSINT',
  'Steganography',
  'Networking',
  'Miscellaneous',
  'Hardware',
  'Cloud Security',
  'Mobile Security',
  'Active Directory',
  'Malware Analysis',
  'Threat Hunting',
];
const state = {
  activeView: 'home',
  challenges: [],
  activePlatformTab: 'tryhackme', // Default to TryHackMe
  challengeFilter: { platform: 'tryhackme', category: 'all' }, // Default platform
  data: null,
};

const selectors = {
  heroTitle: document.getElementById('heroTitle'),
  heroSummary: document.getElementById('heroSummary'),
  aboutText: document.getElementById('aboutText'),
  resumeContent: document.getElementById('resumeContent'),
  certificatesGrid: document.getElementById('certificatesGrid'),
  projectsGrid: document.getElementById('projectsGrid'),
  challengeList: document.getElementById('challengeList'),
  challengeTabs: document.getElementById('challengeTabs'),
  challengePlatform: document.getElementById('challengePlatformFilter'),
  challengeCategory: document.getElementById('challengeCategoryFilter'),
  galleryGrid: document.getElementById('galleryGrid'),
  researchList: document.getElementById('researchList'),
  contactLinks: document.getElementById('contactLinks'),
  toast: document.getElementById('toast'),
  modal: document.getElementById('contentModal'),
  modalContent: document.getElementById('modalContent'),
  closeModal: document.getElementById('closeContentModal'),
  certificateDialog: document.getElementById('certificateDialog'),
  dialogImage: document.getElementById('dialogImage'),
  dialogMeta: document.getElementById('dialogMeta'),
};

// Log which selectors exist
const selectorStatus = Object.entries(selectors).reduce((acc, [key, val]) => {
  acc[key] = val ? '✓' : '✗';
  return acc;
}, {});
console.log('[SELECTORS] Status:', selectorStatus);

const CONTACT_ICON_SVGS = {
  email: `
    <svg viewBox="0 0 26 26" aria-hidden="true" focusable="false" role="img" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="6" width="20" height="14" rx="2" ry="2" fill="none" stroke="currentColor" stroke-width="1.4"/>
      <path d="M3 8l10 8 10-8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,
  linkedin: `
    <svg viewBox="0 0 26 26" aria-hidden="true" focusable="false" role="img" xmlns="http://www.w3.org/2000/svg">
      <path d="M6 9h3v10H6z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
      <circle cx="7.5" cy="6.5" r="1.4" fill="none" stroke="currentColor" stroke-width="1.4"/>
      <path d="M12.5 13h3v6h-3z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M16.5 11.5a1.6 1.6 0 0 1 1.6-1.6h1.4v9.2h-1.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,
  github: `
    <svg viewBox="0 0 26 26" aria-hidden="true" focusable="false" role="img" xmlns="http://www.w3.org/2000/svg">
      <path d="M7 9l-3 3 3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M19 9l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M10 11h6M10 15h6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    </svg>
  `,
  tryhackme: `
    <svg viewBox="0 0 26 26" aria-hidden="true" focusable="false" role="img" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 3l8 4v8.5c0 4-3 7-8 8-5-1-8-4-8-8V7z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M7 12l5 4 5-4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,
  default: `
    <svg viewBox="0 0 26 26" aria-hidden="true" focusable="false" role="img" xmlns="http://www.w3.org/2000/svg">
      <circle cx="13" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="1.4"/>
      <path d="M8 13h10M13 8v10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
    </svg>
  `,
};

function getContactIcon(name) {
  if (!name) return CONTACT_ICON_SVGS.default;
  const key = name.toLowerCase().trim();
  return CONTACT_ICON_SVGS[key] || CONTACT_ICON_SVGS.default;
}

function buildUrl(root, file) {
  const cleanRoot = root.replace(/\/+$/g, '');
  const cleanFile = file.replace(/^\/+/, '');
  if (!cleanRoot) return cleanFile;
  return `${cleanRoot}/${cleanFile}`;
}

async function fetchJson(file) {
  const url = buildUrl(DATA_ROOT, file);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load ${file}`);
  return response.json();
}

function showToast(message) {
  if (!selectors.toast) return;
  selectors.toast.textContent = message;
  selectors.toast.classList.add('visible');
  setTimeout(() => selectors.toast?.classList.remove('visible'), 3200);
}

function applyTheme(theme) {
  document.body.setAttribute('data-theme', theme);
  localStorage.setItem(themeKey, theme);
}

function initThemeToggle() {
  const saved = localStorage.getItem(themeKey);
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(saved || 'light');
  document.getElementById('themeToggle')?.addEventListener('click', () => {
    const current = document.body.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });
}

function setActiveView(view) {
  const target = VIEW_IDS.includes(view) ? view : VIEW_IDS[0];
  state.activeView = target;
  document.querySelectorAll('.view-section').forEach((section) => {
    section.classList.toggle('active', section.dataset.view === target);
  });
  document.querySelectorAll('.nav-link[data-view]').forEach((button) => {
    const active = button.dataset.view === target;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (target === 'challenges') {
    highlightPlatformTabs(state.activePlatformTab);
  }
  if (target === 'writeups' && window.Writeups) {
    window.Writeups.mountIndex();
  }
}

function setupNavigation() {
  document.querySelectorAll('.nav-link[data-view]').forEach((button) => {
    if (button.tagName === 'BUTTON') button.addEventListener('click', () => setActiveView(button.dataset.view));
  });
  document.querySelectorAll('.nav-sublink[data-challenge-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      setActiveView('challenges');
      setPlatformFilter(button.dataset.challengeTab);
    });
  });
  const mobileToggle = document.getElementById('mobileNavToggle');
  const sidebar = document.getElementById('sidebarNav');
  function setMenu(open) {
    sidebar?.classList.toggle('open', open);
    mobileToggle?.setAttribute('aria-expanded', String(open));
  }
  mobileToggle?.addEventListener('click', () => setMenu(!sidebar?.classList.contains('open')));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && sidebar?.classList.contains('open')) {
      setMenu(false);
      mobileToggle?.focus();
    }
  });
  document.querySelectorAll('#sidebarNav button').forEach((button) => {
    button.addEventListener('click', () => {
      if (button.id === 'challengeGroupToggle') return;
      if (window.matchMedia('(max-width: 920px)').matches) setMenu(false);
    });
  });
}

function renderHero(profile) {
  try {
    if (document.body.classList.contains('portfolio-app')) return;
    selectors.heroTitle.textContent = profile.name || 'Mathewrean';
    selectors.heroSummary.textContent = profile.tagline || 'Cybersecurity Portfolio';
    document.querySelector('.eyebrow').textContent = profile.eyebrow || 'Cybersecurity • Digital Forensics • Research';
    console.log('[RENDER] Hero rendered successfully');
  } catch(e) {
    console.error('[RENDER] Hero render error:', e);
  }
}

function renderAbout(profile) {
  try {
    selectors.aboutText.textContent = profile.about || profile.summary || '';
    console.log('[RENDER] About rendered');
  } catch(e) {
    console.error('[RENDER] About render error:', e);
  }
}

function renderResume(data) {
  const container = selectors.resumeContent;
  if (!container) return;
  container.replaceChildren();

  const cleanText = (value) => typeof value === 'string' ? value.trim() : '';
  function appendText(parent, tag, value, className) {
    const text = cleanText(value);
    if (!text) return;
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = text;
    parent.appendChild(el);
  }

  appendText(container, 'p', data?.summary, 'resume-summary');
  const sections = Array.isArray(data?.highlights) ? data.highlights : [];
  for (const section of sections) {
    const heading = cleanText(section?.section);
    if (!heading || !Array.isArray(section.items)) continue;
    const sectionEl = document.createElement('article');
    sectionEl.className = 'section-highlight';
    appendText(sectionEl, 'h3', heading);
    for (const item of section.items) {
      const title = cleanText(item?.title);
      if (!title) continue;
      const card = document.createElement('div');
      card.className = 'resume-card';
      appendText(card, 'h4', title);
      const metadata = [item.subtitle, item.period].map(cleanText).filter(Boolean);
      appendText(card, 'p', metadata.join(' • '), 'meta');
      appendText(card, 'p', item.description);
      sectionEl.appendChild(card);
    }
    if (sectionEl.childElementCount > 1) container.appendChild(sectionEl);
  }
}

function openImagePreview(image, details) {
  const { certificateDialog: dialog, dialogImage, dialogMeta } = selectors;
  if (!image?.src || typeof dialog?.showModal !== 'function' || !dialogImage || !dialogMeta) return false;
  dialogImage.src = image.currentSrc || image.src;
  dialogImage.alt = image.alt;
  dialogMeta.textContent = details || image.alt;
  if (!dialog.open) dialog.showModal();
  return true;
}

function renderCertificates(list) {
  try {
    selectors.certificatesGrid.innerHTML = list.map((cert) => `
    <article class="card" data-title="${cert.title}">
      <button type="button" class="certificate-media" aria-haspopup="dialog">
        <img src="${cert.image_path}" alt="${cert.title}" loading="lazy" />
      </button>
      <h3>${cert.title}</h3>
      <p class="meta">${cert.issuer} • ${cert.date}</p>
      ${cert.description ? '<p class="certificate-description"></p>' : ''}
      <p><a class="btn" href="${cert.credential_url || '#'}" target="_blank" rel="noopener">View credential</a></p>
    </article>
  `).join('');
    selectors.certificatesGrid.querySelectorAll('article').forEach((card, index) => {
      const description = card.querySelector('.certificate-description');
      if (description) description.textContent = list[index].description;
      card.addEventListener('click', (event) => {
        if (event.target.closest('a')) return;
        event.stopPropagation();
        openImagePreview(card.querySelector('img'), card.querySelector('p.meta')?.textContent);
      });
    });
    console.log('[RENDER] Certificates rendered');
  } catch(e) {
    console.error('[RENDER] Certificates render error:', e);
  }
}

function renderProjects(list) {
  try {
    selectors.projectsGrid.innerHTML = list.map((project) => `
    <article class="card">
      ${project.image_path ? `<img src="${project.image_path}" alt="${project.title}" loading="lazy" />` : ''}
      <h3>${project.title}</h3>
      <p>${project.description}</p>
      <p class="meta">${project.tags.join(', ')}</p>
      <p>
        ${project.repo_url ? `<a class="btn" href="${project.repo_url}" target="_blank" rel="noopener">Repository</a>` : ''}
        ${project.live_url ? `<a class="btn" href="${project.live_url}" target="_blank" rel="noopener">Live</a>` : ''}
        ${project.case_study_slug ? `<a class="btn" href="${encodeURI(project.case_study_page || `writeup.html?slug=${encodeURIComponent(project.case_study_slug)}`)}">Read case study</a>` : ''}
      </p>
    </article>
  `).join('');
    console.log('[RENDER] Projects rendered');
  } catch(e) {
    console.error('[RENDER] Projects render error:', e);
  }
}

function createContactLinks(list) {
  try {
    selectors.contactLinks.innerHTML = list.map((item) => {
      const label = item.label || '';
      const url = item.url || '#';
      const isMail = url.toLowerCase().startsWith('mailto:');
      const targetRel = isMail ? '' : ' target="_blank" rel="noopener"';
      const icon = getContactIcon(item.icon);
      return `
        <a class="contact-link" href="${url}"${targetRel} aria-label="${label}">
          <span class="contact-icon">${icon}</span>
          <span class="contact-label">${label}</span>
        </a>
      `;
    }).join('');
    console.log('[RENDER] Contact links rendered');
  } catch(e) {
    console.error('[RENDER] Contact links error:', e);
  }
}

function renderGallery(items) {
  try {
    selectors.galleryGrid.innerHTML = items.map((item) => `
    <article class="card${item.full_frame ? ' gallery-full-frame' : ''}">
      <a class="gallery-media" href="${item.image_path}" target="_blank" rel="noopener" aria-haspopup="dialog">
        <img src="${item.image_path}" alt="${item.title}" loading="lazy" />
      </a>
      <h3>${item.title}</h3>
      <p>${item.caption}</p>
      <p class="meta">${item.date}</p>
    </article>
  `).join('');
    console.log('[RENDER] Gallery rendered');
  } catch(e) {
    console.error('[RENDER] Gallery render error:', e);
  }
}

function renderResearch(entries) {
  try {
    selectors.researchList.innerHTML = entries.map((entry) => `
    <article class="card research-card">
      <h3>${entry.title}</h3>
      <p>${entry.description}</p>
      <p class="meta">${entry.tags.join(', ')} • ${entry.date}</p>
      ${entry.writeup_slug
        ? `<a class="btn" href="writeup.html?slug=${encodeURIComponent(entry.writeup_slug)}">Read article</a>`
        : `<button class="btn" data-md="${entry.md_path}">Read more</button>`}
    </article>
  `).join('');
    selectors.researchList.querySelectorAll('[data-md]').forEach((button) => {
      button.addEventListener('click', () => openMarkdown(button.dataset.md, 'Research details'));
    });
    console.log('[RENDER] Research rendered');
  } catch(e) {
    console.error('[RENDER] Research render error:', e);
  }
}

function normalizeChallenges(challengeData) {
  const entries = [];
  Object.entries(challengeData).forEach(([platform, list]) => {
    list.forEach((item) => {
      entries.push({ ...item, platform });
    });
  });
  return entries;
}

function renderChallengeTabs() {
  if (!selectors.challengeTabs) return;
  console.log('[CHALLENGES] Rendering tabs, activePlatformTab:', state.activePlatformTab);
  selectors.challengeTabs.innerHTML = `
    <button type="button" class="tab" data-platform="tryhackme">TryHackMe</button>
    ${PLATFORM_TABS.slice(1).map((tab) => `
    <button type="button" class="tab" data-platform="${tab.slug}">${tab.label}</button>
  `).join('')}
  `;
  selectors.challengeTabs.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', (e) => {
      console.log('[CHALLENGES] Tab clicked:', button.dataset.platform);
      setPlatformFilter(button.dataset.platform);
    });
  });
  highlightPlatformTabs(state.activePlatformTab);
}

function highlightPlatformTabs(target) {
  console.log('[CHALLENGES] Highlighting tabs for target:', target);
  selectors.challengeTabs?.querySelectorAll('button').forEach((button) => {
    const isActive = button.dataset.platform === target;
    button.classList.toggle('active', isActive);
  });
  document.querySelectorAll('.nav-sublink[data-challenge-tab]').forEach((link) => {
    link.classList.toggle('active', link.dataset.challengeTab === target);
  });
}

function setPlatformFilter(slug, options = {}) {
  const { resetCategory = true, syncDropdown = true } = options;
  console.log('[CHALLENGES] setPlatformFilter called with slug:', slug);
  const valid = PLATFORM_TABS.some((tab) => tab.slug === slug);
  const normalized = valid ? slug : 'tryhackme'; // Default to tryhackme instead of 'all'
  state.challengeFilter.platform = normalized;
  state.activePlatformTab = normalized;
  if (selectors.challengePlatform && syncDropdown) {
    selectors.challengePlatform.value = normalized;
  }
  if (resetCategory) {
    state.challengeFilter.category = 'all';
    if (selectors.challengeCategory) selectors.challengeCategory.value = 'all';
  }
  console.log('[CHALLENGES] After setPlatformFilter - platform:', state.challengeFilter.platform, 'activePlatformTab:', state.activePlatformTab);
  highlightPlatformTabs(state.activePlatformTab);
  renderChallengesView();
}

function setCategoryFilter(category, options = {}) {
  const { syncDropdown = true } = options;
  state.challengeFilter.category = category === 'all' ? 'all' : category;
  if (selectors.challengeCategory && syncDropdown) {
    selectors.challengeCategory.value = state.challengeFilter.category;
  }
  renderChallengesView();
}

function hydrateFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view') || (window.location.hash === '#writeups' ? 'writeups' : null);
  const tab = params.get('tab');
  setActiveView(view || 'home');
  if (view === 'challenges' && tab) setPlatformFilter(tab, { resetCategory: true });
}

function renderChallengeFilters() {
  if (!selectors.challengePlatform) return;
  console.log('[CHALLENGES] Rendering challenge filters with platform:', state.challengeFilter.platform);
  selectors.challengePlatform.innerHTML = `${PLATFORM_TABS.map((tab) => `<option value="${tab.slug}">${tab.label}</option>`).join('')}`;
  selectors.challengePlatform.value = state.challengeFilter.platform;
}

function normalizeCategories(entry) {
  if (!entry) return [];
  const cats = entry.categories;
  if (Array.isArray(cats)) return cats;
  if (typeof cats === 'string' && cats.trim()) return [cats.trim()];
  return [];
}

function updateCategoryOptions(entries) {
  if (!selectors.challengeCategory) return;
  const categories = new Set();
  entries.forEach((entry) => {
    normalizeCategories(entry).forEach((cat) => categories.add(cat));
  });
  const opts = Array.from(categories).sort((a, b) => a.localeCompare(b));
  selectors.challengeCategory.innerHTML = `<option value="all">All categories</option>${opts.map((cat) => `<option value="${cat}">${cat}</option>`).join('')}`;
  if (state.challengeFilter.category !== 'all' && !categories.has(state.challengeFilter.category)) {
    state.challengeFilter.category = 'all';
  }
  selectors.challengeCategory.value = state.challengeFilter.category;
}

function renderChallengeList(entries) {
  const normalizedEntries = Array.isArray(entries) ? entries : [];
  if (!selectors.challengeList) return;
  console.log('[CHALLENGES] Rendering challenge list with', normalizedEntries.length, 'entries');
  if (!normalizedEntries.length) {
    selectors.challengeList.innerHTML = '<p class="muted">No challenges match the current filters.</p>';
    return;
  }
  selectors.challengeList.innerHTML = normalizedEntries.map((entry) => {
    const tags = normalizeCategories(entry).map((cat) => `<span class="tag">${cat}</span>`).join('');
    const badge = entry.badge_image ? `<img class="challenge-badge" data-badge-preview="${entry.badge_image}" data-title="${entry.title}" src="${entry.badge_image}" alt="${entry.title} badge" loading="lazy" />` : '';
    const writeup = entry.writeup_url
      ? `<a class="btn btn-primary" href="${entry.writeup_url}" target="_blank" rel="noopener">Read on Medium</a>`
      : '<span class="muted">Write-up coming soon</span>';
    // Normalize tools to always be an array
    let toolsArray = [];
    if (entry.tools) {
      if (Array.isArray(entry.tools)) {
        toolsArray = entry.tools;
      } else if (typeof entry.tools === 'string') {
        toolsArray = [entry.tools];
      }
    }
    const tools = toolsArray.map((tool) => `<span class="challenge-tool">${tool}</span>`).join('');
    return `
      <article class="card challenge-card" data-platform="${entry.platform}" data-categories="${normalizeCategories(entry).join(',')}">
        <div class="challenge-card-header">
          ${badge}
          <div>
            <h3>${entry.title}</h3>
            <p class="meta">${entry.platform} • ${entry.difficulty}</p>
          </div>
        </div>
        <div class="tags">${tags}</div>
        <p>${entry.description}</p>
        ${tools ? `<div class="challenge-tools">${tools}</div>` : ''}
        <div class="challenge-card-actions">
          ${writeup}
          <span class="muted">${entry.date}</span>
        </div>
      </article>
    `;
  }).join('');
  selectors.challengeList.querySelectorAll('[data-md]').forEach((button) => {
    button.addEventListener('click', () => openMarkdown(button.dataset.md, 'Challenge write-up'));
  });
  selectors.challengeList.querySelectorAll('[data-badge-preview]').forEach((img) => {
    img.addEventListener('click', () => openBadgePreview(img.dataset.badgePreview, img.dataset.title || 'Badge preview'));
  });
}

function getPlatformFilteredEntries() {
  const baseList = Array.isArray(state.challenges) ? state.challenges : [];
  const platform = state.challengeFilter.platform;
  console.log('[CHALLENGES] getPlatformFilteredEntries - filtering by platform:', platform, 'total challenges:', baseList.length);
  const filtered = baseList.filter((entry) => entry.platform === platform);
  console.log('[CHALLENGES] Filtered entries count:', filtered.length);
  return filtered;
}

function filterEntriesByCategory(entries) {
  if (state.challengeFilter.category === 'all') return entries;
  return entries.filter((entry) => normalizeCategories(entry).includes(state.challengeFilter.category));
}

function renderChallengesView() {
  console.log('[CHALLENGES] renderChallengesView called - platform:', state.challengeFilter.platform, 'category:', state.challengeFilter.category);
  const platformEntries = getPlatformFilteredEntries();
  updateCategoryOptions(platformEntries);
  const filtered = filterEntriesByCategory(platformEntries);
  const sorted = [...filtered].sort((a, b) => a.title.localeCompare(b.title));
  console.log('[CHALLENGES] Rendering', sorted.length, 'challenges');
  renderChallengeList(sorted);
}

async function openMarkdown(path, title) {
  try {
    const url = path.startsWith('http') ? path : buildUrl(CONTENT_ROOT, path);
    const response = await fetch(url);
    if (!response.ok) throw new Error('Markdown not found');
    const text = await response.text();
    selectors.modalContent.innerHTML = `<h3>${title}</h3>${marked.parse(text)}`;
    selectors.modal?.showModal();
  } catch (err) {
    showToast(err.message || 'Unable to load content.');
  }
}

function openBadgePreview(url, title) {
  selectors.modalContent.innerHTML = `
    <h3>${title}</h3>
    <img src="${url}" alt="${title}" class="challenge-badge-preview" />
    <p class="muted">Click outside to close.</p>
  `;
  selectors.modal?.showModal();
}

function setupModal() {
  selectors.closeModal?.addEventListener('click', () => selectors.modal?.close());
  selectors.modal?.addEventListener('click', (event) => {
    if (event.target === selectors.modal) selectors.modal.close();
  });
  selectors.galleryGrid?.addEventListener('click', (event) => {
    const link = event.target.closest('.gallery-media');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const caption = link.closest('article')?.querySelector('p:not(.meta)')?.textContent;
    if (openImagePreview(link.querySelector('img'), caption)) event.preventDefault();
  });
  document.getElementById('closeDialog')?.addEventListener('click', () => selectors.certificateDialog?.close());
  selectors.certificateDialog?.addEventListener('click', (event) => {
    if (event.target === selectors.certificateDialog) selectors.certificateDialog.close();
  });
}

async function loadData() {
  const dataKeys = [
    { key: 'profile', file: 'profile.json' },
    { key: 'certificates', file: 'certificates.json' },
    { key: 'projects', file: 'projects.json' },
    { key: 'challenges', file: 'challenges.json' },
    { key: 'research', file: 'research.json' },
    { key: 'resume', file: 'resume.json' },
    { key: 'gallery', file: 'gallery.json' }
  ];
  const failed = [];
  state.data = {};
  for (const { key, file } of dataKeys) {
    try {
      const url = buildUrl(DATA_ROOT, file);
      console.log(`[LOAD] Fetching: ${url}`);
      state.data[key] = await fetchJson(file);
      console.log(`[LOAD] ✅ ${key} loaded:`, state.data[key]);
    } catch (err) {
      console.error(`[LOAD] ❌ Failed ${file}:`, err);
      failed.push(file);
      state.data[key] = key === 'profile' ? { name: 'Portfolio', tagline: 'Loading content...' } : [];
    }
  }
  if (failed.length) {
    showToast(`Loaded partial data. Failed: ${failed.join(', ')}`);
  }
  console.log('[LOAD] All data loaded, calling applyData()...');
  applyData();
}

function applyData() {
  console.log('[APPLY] Starting applyData with state.data:', state.data);
  const { profile = {}, certificates = [], projects = [], challenges = {}, research = [], resume = {}, gallery = [] } = state.data || {};
  console.log('[APPLY] Destructured:', { profile: profile.name, certificatesCount: certificates.length, projectsCount: projects.length });
  
  renderHero(profile);
  console.log('[APPLY] Hero rendered');
  renderAbout(profile);
  console.log('[APPLY] About rendered');
  renderResume(resume);
  console.log('[APPLY] Resume rendered');
  renderCertificates(certificates);
  console.log('[APPLY] Certificates rendered');
  renderProjects(projects);
  console.log('[APPLY] Projects rendered');
  createContactLinks(profile.contact || []);
  console.log('[APPLY] Contact links rendered');
  renderGallery(gallery);
  console.log('[APPLY] Gallery rendered');
  renderResearch(research);
  console.log('[APPLY] Research rendered');
  const challengeEntries = normalizeChallenges(challenges);
  state.challenges = challengeEntries;
  renderChallengeTabs();
  console.log('[APPLY] Challenge tabs rendered');
  renderChallengeFilters();
  console.log('[APPLY] Challenge filters rendered');
  renderChallengesView();
  console.log('[APPLY] ✅ All data applied successfully');
}

function setupChallengeControls() {
  // Set up platform filter listener (called once during init)
  selectors.challengePlatform?.addEventListener('change', (event) => {
    const value = event.target.value;
    console.log('[CHALLENGES] Platform dropdown changed to:', value);
    setPlatformFilter(value, { resetCategory: true, syncDropdown: false });
  });
  
  // Set up category filter listener
  selectors.challengeCategory?.addEventListener('change', (event) => {
    console.log('[CHALLENGES] Category changed to:', event.target.value);
    setCategoryFilter(event.target.value, { syncDropdown: false });
  });
  
  // Set up clear filters button
  document.getElementById('clearChallengeFilters')?.addEventListener('click', () => {
    console.log('[CHALLENGES] Clear filters clicked');
    setPlatformFilter('tryhackme');
  });
}

(async function init() {
  console.log('🚀 Portfolio init starting...');
  console.log('DATA_ROOT:', DATA_ROOT);
  console.log('CONTENT_ROOT:', CONTENT_ROOT);
  console.log('Selectors check:', {
    heroTitle: !!selectors.heroTitle,
    certificatesGrid: !!selectors.certificatesGrid,
    projectsGrid: !!selectors.projectsGrid,
    challengeList: !!selectors.challengeList,
  });
  
  initThemeToggle();
  setupNavigation();
  setupModal();
  setupChallengeControls();
  try {
    console.log('Loading data...');
    await loadData();
    console.log('✅ Data loaded successfully');
    console.log('State data:', state.data);
    hydrateFromUrl();
    console.log('✅ Init complete');
  } catch (err) {
    console.error('❌ Init error:', err);
  }
})();
