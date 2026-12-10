(() => {
  const ADMIN_DRAFT_KEY = 'portfolio-admin-local-draft';
  const BODY_DRAFT_KEY = 'portfolio-writeup-bodies-v1';
  const SESSION_DRAFT_KEY = 'portfolio-writeup-studio-session-v1';
  const PORTFOLIO_URL = 'https://mathewrean.github.io/portfolio/';
  const params = new URLSearchParams(location.search);
  const requestedSlug = params.get('slug');
  const $ = (id) => document.getElementById(id);
  const fields = {
    title: $('storyTitle'),
    category: $('storyCategory'),
    tags: $('storyTags'),
    excerpt: $('storyExcerpt'),
    body: $('storyBody'),
  };
  let catalog;
  let originalSlug = requestedSlug || '';
  let saveTimer;

  function setStatus(message, state = '') {
    $('saveStatus').textContent = message;
    $('saveStatus').dataset.state = state;
  }

  function notify(message) {
    $('studioMessage').textContent = message;
  }

  function slugify(value) {
    return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/g, '');
  }

  function wordCount(text) {
    return text.trim() ? text.trim().split(/\s+/).length : 0;
  }

  function updateCounts() {
    const words = wordCount(fields.body.value);
    $('wordCount').textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
    $('readingTime').textContent = `${Math.max(1, Math.ceil(words / 180))} min read`;
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[char]);
  }

  function safePreview(markdown) {
    if (!window.marked) return `<pre>${escapeHtml(markdown)}</pre>`;
    const template = document.createElement('template');
    template.innerHTML = window.marked.parse(markdown, { headerIds: false, mangle: false });
    const allowed = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE', 'STRONG', 'EM', 'DEL', 'A', 'HR', 'BR', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'IMG']);
    template.content.querySelectorAll('*').forEach((element) => {
      if (!allowed.has(element.tagName)) {
        element.replaceWith(document.createTextNode(element.textContent || ''));
        return;
      }
      [...element.attributes].forEach((attribute) => {
        if (!['href', 'src', 'alt', 'title'].includes(attribute.name)) element.removeAttribute(attribute.name);
      });
      if (element.hasAttribute('href')) {
        try {
          const target = new URL(element.getAttribute('href'), location.href);
          if (!['http:', 'https:', 'mailto:'].includes(target.protocol)) element.removeAttribute('href');
        } catch {
          element.removeAttribute('href');
        }
      }
      if (element.hasAttribute('src')) {
        const source = element.getAttribute('src');
        if (!/^(https?:|\/|\.\/|\.\.\/|data:image\/)/i.test(source)) element.removeAttribute('src');
      }
    });
    return template.innerHTML;
  }

  function updatePreview() {
    $('storyPreview').innerHTML = safePreview(fields.body.value);
    updateCounts();
  }

  function readStoredObject(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || '{}');
    } catch (error) {
      console.error(`[Studio] Could not read ${key}:`, error);
      return {};
    }
  }

  function buildEntry(slug, publishedEntry) {
    const words = wordCount(fields.body.value);
    const index = catalog.items.findIndex((entry) => entry.slug === originalSlug);
    const prior = publishedEntry || (index >= 0 ? catalog.items[index] : {});
    return {
      ...prior,
      slug,
      title: fields.title.value.trim(),
      category: fields.category.value,
      tags: fields.tags.value.split(',').map((tag) => tag.trim()).filter(Boolean),
      difficulty: prior.difficulty || 'Notes',
      date: prior.date || new Date().toISOString().slice(0, 10),
      excerpt: fields.excerpt.value.trim(),
      md_path: prior.md_path || `content/writeups/${slug}.md`,
      reading_minutes: Math.max(1, Math.ceil(words / 180)),
    };
  }

  function saveLocalDraft({ quiet = false } = {}) {
    const title = fields.title.value.trim();
    const slug = originalSlug || slugify(title);
    const session = {
      slug,
      originalSlug: requestedSlug || '',
      title: fields.title.value,
      category: fields.category.value,
      tags: fields.tags.value,
      excerpt: fields.excerpt.value,
      body: fields.body.value,
    };
    const bodies = readStoredObject(BODY_DRAFT_KEY);
    if (slug) bodies[slug] = fields.body.value;
    localStorage.setItem(BODY_DRAFT_KEY, JSON.stringify(bodies));
    localStorage.setItem(SESSION_DRAFT_KEY, JSON.stringify(session));

    if (title && slug && fields.body.value.trim()) {
      const duplicate = catalog.items.some((entry) => entry.slug === slug && entry.slug !== originalSlug);
      if (duplicate) {
        setStatus('Title creates a duplicate URL', 'error');
        return false;
      }
      const entry = buildEntry(slug);
      const index = catalog.items.findIndex((item) => item.slug === originalSlug);
      if (index >= 0) catalog.items[index] = entry;
      else if (!catalog.items.some((item) => item.slug === slug)) catalog.items.unshift(entry);
      if (entry.category && !catalog.categories.includes(entry.category)) catalog.categories.push(entry.category);

      const adminDraft = readStoredObject(ADMIN_DRAFT_KEY);
      adminDraft.writeups = catalog;
      localStorage.setItem(ADMIN_DRAFT_KEY, JSON.stringify(adminDraft));
      originalSlug = slug;
    }

    setStatus(quiet ? 'Saved on this device' : 'Draft saved', 'saved');
    if (!quiet) notify('Draft saved on this device. Export the files when you are ready to publish.');
    return true;
  }

  function scheduleSave() {
    setStatus('Unsaved changes');
    updatePreview();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        saveLocalDraft({ quiet: true });
      } catch (error) {
        console.error('[Studio] Could not save local draft:', error);
        setStatus('Could not save draft', 'error');
        notify('This browser could not save the draft. Copy your text before leaving this page.');
      }
    }, 500);
  }

  function download(name, text, type) {
    const link = document.createElement('a');
    const objectUrl = URL.createObjectURL(new Blob([text], { type }));
    link.href = objectUrl;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  }

  function sitemapFor(writeups) {
    const urls = [
      PORTFOLIO_URL,
      ...writeups.items.map((item) => `${PORTFOLIO_URL}writeup.html?slug=${encodeURIComponent(item.slug)}`),
    ];
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map((url) => `  <url><loc>${url}</loc></url>`),
      '</urlset>',
      '',
    ].join('\n');
  }

  async function publishFiles() {
    clearTimeout(saveTimer);
    const slug = originalSlug || slugify(fields.title.value);
    if (!fields.title.value.trim() || !slug || !fields.body.value.trim()) {
      notify('Add a title and some writing before exporting.');
      fields.title.focus();
      return;
    }
    const exportButton = $('publishFiles');
    exportButton.disabled = true;
    try {
      const response = await fetch('data/writeups.json', { cache: 'no-store' });
      if (!response.ok) throw new Error('Could not refresh the public writeup catalog.');
      const latest = await response.json();
      if (!Array.isArray(latest.items) || !Array.isArray(latest.categories)) {
        throw new Error('The public catalog has an unexpected format.');
      }
      const index = latest.items.findIndex((item) => item.slug === slug);
      if (!requestedSlug && index >= 0) throw new Error('This URL is already published. Open that writeup to update it.');
      if (!saveLocalDraft()) return;
      const entry = buildEntry(slug, index >= 0 ? latest.items[index] : undefined);
      const body = fields.body.value.trim();
      if (index >= 0) latest.items[index] = entry;
      else latest.items.unshift(entry);
      if (entry.category && !latest.categories.includes(entry.category)) latest.categories.push(entry.category);

      download(entry.md_path.split('/').pop(), body + '\n', 'text/markdown;charset=utf-8');
      setTimeout(() => download('writeups.json', JSON.stringify(latest, null, 2), 'application/json;charset=utf-8'), 200);
      setTimeout(() => download('sitemap.xml', sitemapFor(latest), 'application/xml;charset=utf-8'), 400);
      notify('Exported this writeup only. Place its Markdown at ' + entry.md_path + ', then update data/writeups.json and sitemap.xml.');
    } catch (error) {
      setStatus('Export blocked', 'error');
      notify(error.message + ' Nothing was exported.');
    } finally {
      exportButton.disabled = false;
    }
  }

  function insertFormatting(type) {
    const textarea = fields.body;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = textarea.value.slice(start, end);
    let before = '';
    let after = '';
    let replacement = selected || 'text';

    if (type === 'bold') { before = '**'; after = '**'; }
    if (type === 'italic') { before = '*'; after = '*'; }
    if (type === 'heading') { before = '## '; replacement = selected || 'Section heading'; after = ''; }
    if (type === 'list') { before = '- '; replacement = selected || 'List item'; after = ''; }
    if (type === 'quote') { before = '> '; replacement = selected || 'Quoted note'; after = ''; }
    if (type === 'code') {
      before = '```bash\n';
      replacement = selected || '$ command';
      after = '\n```';
    }

    textarea.setRangeText(`${before}${replacement}${after}`, start, end, 'select');
    textarea.focus();
    scheduleSave();
  }

  function setEditorView(view) {
    $('writingDesk').dataset.view = view;
    document.querySelectorAll('[data-editor-view]').forEach((button) => {
      const selected = button.dataset.editorView === view;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }

  async function loadEditor() {
    const [catalogResponse, localAdminDraft] = await Promise.all([
      fetch('data/writeups.json'),
      Promise.resolve(readStoredObject(ADMIN_DRAFT_KEY)),
    ]);
    if (!catalogResponse.ok) throw new Error(`Could not load writeup catalog (${catalogResponse.status}).`);
    const remoteCatalog = await catalogResponse.json();
    const draftCatalog = localAdminDraft.writeups || {};
    const savedBodies = readStoredObject(BODY_DRAFT_KEY);
    const merged = new Map(remoteCatalog.items.map((entry) => [entry.slug, entry]));
    for (const entry of draftCatalog.items || []) {
      if (!merged.has(entry.slug) || typeof savedBodies[entry.slug] === 'string') merged.set(entry.slug, entry);
    }
    catalog = {
      ...remoteCatalog,
      categories: [...new Set([...remoteCatalog.categories, ...(draftCatalog.categories || [])])],
      items: [...merged.values()],
    };

    fields.category.innerHTML = catalog.categories.map((category) =>
      `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('');

    const storedSession = readStoredObject(SESSION_DRAFT_KEY);
    const bodies = readStoredObject(BODY_DRAFT_KEY);
    const currentItem = requestedSlug ? catalog.items.find((item) => item.slug === requestedSlug) : null;
    if (requestedSlug && !currentItem) throw new Error(`The writeup "${requestedSlug}" was not found in the catalog.`);

    if (currentItem) {
      originalSlug = currentItem.slug;
      fields.title.value = currentItem.title || '';
      fields.category.value = currentItem.category || catalog.categories[0] || '';
      fields.tags.value = (currentItem.tags || []).join(', ');
      fields.excerpt.value = currentItem.excerpt || '';
      const savedBody = bodies[currentItem.slug];
      if (typeof savedBody === 'string') {
        fields.body.value = savedBody;
      } else {
        const response = await fetch(currentItem.md_path);
        if (!response.ok) throw new Error(`Could not load the Markdown file (${response.status}): ${currentItem.md_path}`);
        fields.body.value = await response.text();
      }
    } else if (storedSession.slug && !storedSession.originalSlug) {
      originalSlug = storedSession.slug;
      fields.title.value = storedSession.title || '';
      fields.category.value = storedSession.category || catalog.categories[0] || '';
      fields.tags.value = storedSession.tags || '';
      fields.excerpt.value = storedSession.excerpt || '';
      fields.body.value = storedSession.body || '';
    } else {
      fields.category.value = catalog.categories[0] || '';
    }

    if (currentItem && storedSession.slug === currentItem.slug) {
      fields.title.value = storedSession.title || fields.title.value;
      fields.category.value = storedSession.category || fields.category.value;
      fields.tags.value = storedSession.tags || fields.tags.value;
      fields.excerpt.value = storedSession.excerpt || fields.excerpt.value;
      fields.body.value = storedSession.body ?? fields.body.value;
    }
    updatePreview();
    setStatus('Saved on this device', 'saved');
  }

  $('themeToggle').addEventListener('click', () => {
    const theme = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
    document.body.dataset.theme = theme;
    localStorage.setItem('portfolioTheme', theme);
  });
  document.body.dataset.theme = localStorage.getItem('portfolioTheme') || 'light';

  Object.values(fields).forEach((field) => {
    field.addEventListener('input', scheduleSave);
    field.addEventListener('change', scheduleSave);
  });
  document.querySelectorAll('[data-format]').forEach((button) => {
    button.addEventListener('mousedown', (event) => event.preventDefault());
    button.addEventListener('click', () => insertFormatting(button.dataset.format));
  });
  document.querySelectorAll('[data-editor-view]').forEach((button) => {
    button.addEventListener('click', () => setEditorView(button.dataset.editorView));
  });
  $('saveDraft').addEventListener('click', () => {
    clearTimeout(saveTimer);
    try {
      if (saveLocalDraft()) notify('Draft saved on this device. It is not public until exported files are published.');
    } catch (error) {
      console.error('[Studio] Could not save local draft:', error);
      setStatus('Could not save draft', 'error');
      notify('This browser could not save the draft.');
    }
  });
  $('publishFiles').addEventListener('click', publishFiles);
  document.addEventListener('keydown', (event) => {
    if (!(event.metaKey || event.ctrlKey)) return;
    if (event.key.toLowerCase() === 's') {
      event.preventDefault();
      $('saveDraft').click();
    }
    if (document.activeElement === fields.body && event.key.toLowerCase() === 'b') {
      event.preventDefault();
      insertFormatting('bold');
    }
    if (document.activeElement === fields.body && event.key.toLowerCase() === 'i') {
      event.preventDefault();
      insertFormatting('italic');
    }
  });

  loadEditor().catch((error) => {
    console.error('[Studio] Could not open writing studio:', error);
    setStatus('Could not load draft', 'error');
    notify(error.message);
    $('publishFiles').disabled = true;
  });
})();
