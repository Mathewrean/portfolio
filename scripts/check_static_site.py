"""Validate the static files served by GitHub Pages."""
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

root = Path(__file__).resolve().parents[1]

def require_local(link):
    url = urlsplit(link)
    if not url.scheme and not url.netloc and url.path:
        relative = unquote(url.path).lstrip("/").removeprefix("portfolio/")
        path = (root / relative).resolve()
        if not path.is_relative_to(root) or not path.is_file():
            raise SystemExit(f"Missing local file: {link}")

class Links(HTMLParser):
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in {"script", "iframe"}:
            require_local(a.get("src") or "")
        elif (tag == "link" and a.get("rel") == "stylesheet") or (tag == "a" and "download" in a):
            require_local(a.get("href") or "")

for filename in ("index.html", "writeup.html"):
    Links().feed((root / filename).read_text(encoding="utf-8"))
for name in "certificates challenges gallery profile projects research resume site writeups".split():
    data = json.loads((root / "data" / f"{name}.json").read_text(encoding="utf-8"))
    if not isinstance(data, (dict, list)):
        raise SystemExit(f"Invalid data structure: {name}.json")
    if name == "resume":
        for key in ("cv_path", "cover_letter_path"):
            if not isinstance(data.get(key), str) or not data[key]:
                raise SystemExit(f"Missing resume field: {key}")
            require_local(data[key])
print("Static portfolio checks passed.")
