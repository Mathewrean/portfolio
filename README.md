# Mathewrean Cybersecurity Portfolio (Static)

This is the static portfolio that powers https://mathewrean.github.io/portfolio. The HTML/JS simply reads JSON + Markdown from `data/` and `content/` and renders the hero, about, resume, certificates, projects, challenges, research, gallery, and contact sections.

## Project layout

```
/portfolio
├── index.html           # SPA shell with hero, tabs, modal, and toast
├── admin.html           # lightweight admin shell (manual content editing only)
├── assets/              # shared CSS / JS / image assets
├── data/                # JSON content that drives every section
└── content/             # markdown writeups for challenges & research
```

All URLs respect the `<meta name="repo-base-path" content="/portfolio">` tag so the same build works both locally and on GitHub Pages.

## Running locally

```bash
# from the portfolio directory
cd site
python3 -m http.server 4173
```

Then point your browser at `http://localhost:4173/index.html`. Browsers require a web server because the fetch-based data loading won’t work via `file://`.

## Admin editing

Use `admin.html` to edit portfolio content, including writeups. Open the **Writeups** panel and choose **Start a new writeup** or **Open in studio**. The writing studio provides a Markdown canvas, formatting shortcuts, and a live reader preview. The public portfolio and writeup pages are read-only. Admin changes are saved as drafts in that browser's local storage; they do not modify repository files or publish automatically. In the studio, choose **Export for publishing**, then place the downloaded Markdown at the path shown by the studio and replace `/data/writeups.json` and `/sitemap.xml` in the repository. The studio page itself is public; drafts are stored only in the current browser. Studio exports refresh the public catalog and include only the current writeup, not other local drafts.

## Challenge & research modals

`assets/js/main.js` loads `marked.js` via CDN (CSP includes the CDN reference) so every challenge or research card fetches the linked Markdown file (`content/...`) and renders it inside the modal with a close button. The modal also traps focus via simple button listeners.

## Theme toggle

A floating `#themeToggle` button toggles `data-theme="dark"` / `data-theme="light"` on `<html>`, stores the preference in `localStorage`, and the CSS defines variables for both modes.

## Challenges — Detailed Behaviour

**Sub-tabs (platform switcher)**

The challenges section renders six inline platform tabs (`TryHackMe`, `HackTheBox`, `CTFZone`, `CTFROOM`, `PicoCTF`, `Others`). Each tab maps to the corresponding slug inside `data/challenges.json`. Switching tabs re-runs the renderer so only that platform’s entries are shown, and the active tab stays visually highlighted (default tab = `TryHackMe`).

**CTF Categories**

Every challenge entry carries an array of categories picked from the standard set below. A single battle can belong to multiple categories simultaneously, and the UI surfaces them as tags on each card.

```
Web Exploitation, Cryptography, Reverse Engineering, Binary Exploitation (Pwn),
Forensics, OSINT, Steganography, Networking, Miscellaneous, Hardware,
Cloud Security, Mobile Security, Active Directory, Malware Analysis, Threat Hunting
```

**Filtering (public-facing)**

- **Source filter** — dropdown above the list that repeats the six platform slugs, allowing visitors to override the active tab and show another platform’s entries without leaving the page; `Clear Filters` resets it to “All platforms”.
- **Category filter** — dropdown seeded dynamically from the categories present in the currently displayed platform. It works in tandem with the source filter, so both platform + category constraints can be applied at once.
- Clearing filters reverts to the default tab view with all categories included; updates happen client-side without page reloads.

**`data/challenges.json` — updated schema**

```json
{
  "tryhackme": [
    {
      "title": "",
      "categories": ["Forensics", "Steganography"],
      "difficulty": "Easy",
      "description": "",
      "md_path": "content/challenges/tryhackme/slug.md",
      "date": "YYYY-MM-DD"
    }
  ],
  "hackthebox": [],
  "ctfzone": [],
  "ctfroom": [],
  "picoctf": [],
  "others": []
}
```

`category` is now an array of strings so a challenge can be tagged with multiple CTF genres.

**Admin — Challenges tab update**

- Platform dropdown mirrors the six slugs so new entries land in the correct array.
- Categories are chosen using a multi-select/checkbox group sourced from the standard list above.
- All other fields stay the same (title, difficulty, description, date, markdown upload/paste). A slug is generated from the title at save time.
- Saving writes a markdown file to `content/challenges/{platform}/{slug}.md` and appends an entry to the matching platform array in `data/challenges.json`. The admin list shows per-platform entries with edit/delete controls.

## Admin Page — Critical Fix

**1. Admin Tab Navigation — Must Work Like Main Portfolio**
The admin sidebar navigation mirrors the public sidebar, including the same tabs and challenge sub-tabs. Clicking any admin tab hides all other panels, highlights the active tab, and renders the matching admin panel. Challenge sub-tabs behave like the public view: the TryHackMe/HackTheBox/CTFZone/CTFROOM/PicoCTF/Others sub-tabs each reload the challenge preview panel for that platform without leaving the admin page.

**2. Current Content Must Load Automatically**
Every tab fetches its JSON on activation and renders the latest entries in the left preview panel; if a fetch fails the panel shows an inline error. The mapping is one-to-one with the public site (profile fields match home/about, certificates grid matches cards, projects map to cards, challenges per platform match their sub-tabs, research reveals title + tags + markdown path, gallery shows thumbnails, contact shows links).

**3. Edit Flow — Exact Requirement**
Left panel data always matches what the public portfolio displays. Clicking `Edit` clears the form and loads the selected entry (including its file preview or Markdown). The form switches button text to `Save Changes`, commits edited JSON (plus `.md` writes if required), presents inline toast feedback, and provides a `Cancel Edit` to reset to the add state.

**4. Delete Behaviour**
Each preview card has a `Delete` button that reveals an inline "Delete {title}? Yes / Cancel" flow—no `confirm()` dialogues. Confirming removes the entry from JSON and deletes the associated Markdown (when present) via the GitHub Contents API, then re-renders the panel.

**5. State Consistency Rule**
After every add/edit/delete, the admin panel re-fetches the affected JSON and re-renders so the preview column always reflects the repo’s true state; nothing stays cached indefinitely.

## Writeups

Public notes live in `data/writeups.json` and `content/writeups/`. Each card links to `writeup.html?slug=...`, which is the URL to share. Start and edit notes in the **Writeups Studio** linked from the **Writeups** panel in `admin.html`; there are no write/edit controls on the public pages.

- Categories, search, and sort (newest, reads, stars, reactions)
- Fenced `bash` / `shell` blocks render as terminals with copy
- One react and one star per browser; reads increment once per browser
- Counts are shared via a public counter (`abacus.jasoncameron.dev`, namespace `mathewrean-portfolio`)
- Admin drafts stay in browser storage until exported; exported Markdown and catalog files must be added to the repository to publish
- Contact form posts to FormSubmit for `mathewrean@gmail.com` (confirm that inbox once)

## Search discovery

`sitemap.xml` lists the portfolio homepage and public writeup URLs. After publishing changes, add `https://mathewrean.github.io/portfolio/` as a URL-prefix property in [Google Search Console](https://search.google.com/search-console) and submit `sitemap.xml`. Search engines and AI search products decide independently whether and when to index or cite pages; submission and structured metadata improve discovery but cannot guarantee placement.

## Restoring this folder onto the GitHub repo

```bash
cd site
git checkout -b writeups-platform
git add -A
git commit -m "Host writeups on the portfolio"
git push -u origin writeups-platform
```

The Git history is attached to this current `site/` directory. The older
`portfolio/` directory is retained as an untouched reference copy.

Open a pull request into `main`. GitHub Pages should keep serving the `main` branch (or whichever branch Pages uses) from the repository root. The site detects a `/portfolio` prefix automatically.

Do not recompress or edit files under `assets/images/`.


- Keep absolute paths out of CSS/JS; rely on the `repo-base-path` meta tag and `buildUrl` helper.
- If you want a GitHub-backed admin workflow, implement GitHub Contents API calls in `assets/js/admin.js` and guard them with stored credentials (no PATs in source).
- Before pushing, run `python3 -m http.server` locally and walk through every tab (Home, About, Resume, Certificates, Projects, Challenges, Contact, Gallery, Research) plus modal content to ensure there are no fetch errors.

### Daily Build Log

Add each public entry to `build-log.html` as a short dated article, newest first. Cover what changed, what was verified and what is still pending. Link to public evidence instead of copying logs or publishing credentials, personal details or private work. The print button and browser print dialog print the latest article only; previous entries remain available on the page.
