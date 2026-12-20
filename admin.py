#!/usr/bin/env python3
"""Local website server with entry forms for Timeline, Publications, Projects, Talks, Reviews, Teaching and Citations.

Run:   python3 admin.py
Open:  http://localhost:8000/admin.html   (the forms)
       http://localhost:8000/             (the site, as visitors see it)

The data lives in data/<list>.json. The server listens only on 127.0.0.1, so other
devices cannot reach it, and it stores no passwords or tokens. "Publish" commits the
data files and pushes them with your normal git login. On GitHub Pages this script
does not run, so the public copy of admin.html cannot change anything.
"""
import json
import re
import subprocess
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
HOST, PORT = "127.0.0.1", 8000

DATE_RE = r"^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$"  # 2026, 2026-11 or 2026-11-03
YEAR_RE = r"^(19|20)\d{2}$"

# Field types: text, textarea, select, number, year, date, list (one item per line),
# links (one "Label | https://..." per line), link (a single "Label | https://...").
# The same definitions drive the form in admin.html (sent via /api/schema).
SCHEMAS = {
    "timeline": {
        "title": "Timeline",
        "page": "timeline.html",
        "summary": ["date", "text"],
        "fields": [
            {"name": "date", "label": "Date", "type": "date", "required": True,
             "hint": "2026-12 (year and month) or 2026 (year only)."},
            {"name": "text", "label": "Text", "type": "textarea", "required": True, "max": 600,
             "hint": "**Title** for bold, [label](https://…) for a link."},
        ],
    },
    "publications": {
        "title": "Publications",
        "page": "publications.html",
        "summary": ["year", "title"],
        "fields": [
            {"name": "year", "label": "Year", "type": "year", "required": True},
            {"name": "title", "label": "Title", "type": "text", "required": True, "max": 300},
            {"name": "authors", "label": "Authors", "type": "text", "required": True, "max": 400,
             "hint": "Comma-separated. Write **Md Yasir Arafat** to show your name in bold."},
            {"name": "venue", "label": "Venue", "type": "textarea", "required": True, "max": 500,
             "hint": "Journal or conference, volume, pages, dates, ISBN…"},
            {"name": "status", "label": "Status", "type": "text", "max": 60,
             "hint": "Optional amber badge, e.g. Accepted · To Appear. Leave empty once published."},
            {"name": "links", "label": "Links", "type": "links",
             "hint": "One per line: Label | https://…  e.g. DOI | https://doi.org/…"},
            {"name": "tags", "label": "Tags", "type": "list", "hint": "One per line, e.g. Deep Learning"},
        ],
    },
    "projects": {
        "title": "Projects",
        "page": "projects.html",
        "summary": ["start", "category", "title"],
        # "only": the field is shown and stored for those categories only.
        "fields": [
            {"name": "category", "label": "Category", "type": "select", "required": True,
             "options": ["research", "development", "academic"],
             "hint": "research = your own research · development = software / institutional · academic = a student project you supervised."},
            {"name": "start", "label": "Year (for sorting)", "type": "year", "required": True,
             "hint": "Start year. Newest first."},
            {"name": "title", "label": "Title", "type": "text", "required": True, "max": 300},
            {"name": "id", "label": "Page name", "type": "slug", "max": 60,
             "hint": "Short name for the detail page link, e.g. aagt-mesh → project.html?p=aagt-mesh. Empty = made from the title."},
            {"name": "level", "label": "Level", "type": "select", "only": ["academic"],
             "options": ["B.Sc.", "M.Sc."]},
            {"name": "kind", "label": "Project type", "type": "select", "only": ["academic"],
             "options": ["Research", "Hardware", "Software"]},
            {"name": "students", "label": "Students", "type": "list", "only": ["academic"], "max": 120,
             "hint": "One name per line."},
            {"name": "role", "label": "Your role", "type": "text", "max": 200,
             "hint": "e.g. Principal Investigator · Supervisor · Co-supervisor · PhD research, CRIL"},
            {"name": "period", "label": "Period as shown", "type": "text", "max": 80,
             "hint": "e.g. July 2023 – June 2024. Empty = the year."},
            {"name": "funded", "label": "Funded?", "type": "select", "required": True, "options": ["no", "yes"],
             "hint": "A funded research project counts as a Research Grant. Every funded project counts in Funded Projects on the About page."},
            {"name": "funder", "label": "Funding agency", "type": "text", "max": 200, "when": {"funded": "yes"}},
            {"name": "amount", "label": "Amount", "type": "text", "max": 120, "when": {"funded": "yes"},
             "hint": "e.g. 150,000 BDT (~$1,250 USD)"},
            {"name": "details", "label": "Other details", "type": "text", "max": 400,
             "hint": "Optional, e.g. **Supervisor:** Prof. X · **Paper:** IEEE RAAICON 2026"},
            {"name": "summary", "label": "Short summary (card)", "type": "textarea", "required": True, "max": 700},
            {"name": "description", "label": "Full description (detail page)", "type": "longtext", "max": 8000,
             "hint": "Leave a blank line between paragraphs. Empty = the short summary is used."},
            {"name": "outcomes", "label": "Outcomes", "type": "list", "max": 400,
             "hint": "One per line, e.g. a publication, a thesis, an award. [label](https://…) for a link."},
            {"name": "tags", "label": "Tags", "type": "list", "hint": "One per line, e.g. Machine Learning"},
            {"name": "links", "label": "Links", "type": "links",
             "hint": "One per line: Label | https://…  e.g. GitHub | https://github.com/…"},
            {"name": "image", "label": "Image", "type": "text", "max": 200,
             "hint": "Optional, a file in the site folder, e.g. assets/projects/aagt-mesh.png"},
        ],
    },
    "talks": {
        "title": "Talks",
        "page": "talks.html",
        "summary": ["date", "type", "title"],
        "fields": [
            {"name": "type", "label": "Type", "type": "select", "required": True,
             "options": ["oral", "abstract", "poster", "invited", "seminar", "workshop"],
             "hint": "oral/abstract → Oral Presentations; invited/seminar/workshop → Seminars & Workshops; poster → Posters."},
            {"name": "title", "label": "Title", "type": "text", "required": True, "max": 300},
            {"name": "authors", "label": "Authors", "type": "text", "max": 400},
            {"name": "venue", "label": "Event / venue", "type": "text", "required": True, "max": 400,
             "hint": "e.g. IA2 2026, Le Touquet-Paris-Plage, France. [Event](https://…) for a link."},
            {"name": "date", "label": "Date (for sorting)", "type": "date", "required": True,
             "hint": "2026-10-19, 2026-10 or 2026."},
            {"name": "when", "label": "Date as shown", "type": "text", "max": 60,
             "hint": "Optional, e.g. 19–23 October 2026. Empty → shown as Oct 2026."},
        ],
    },
    "reviews": {
        "title": "Reviews",
        "page": "reviews.html",
        "summary": ["year", "short", "count"],
        "fields": [
            {"name": "venue", "label": "Venue (full name)", "type": "text", "required": True, "max": 300},
            {"name": "short", "label": "Short name", "type": "text", "required": True, "max": 80,
             "hint": "Used in the summary sentence, e.g. IJCNN 2025."},
            {"name": "details", "label": "Details line", "type": "text", "max": 120,
             "hint": "e.g. Springer · ISSN 0920-8542 or IJCNN 2025 · IEEE · CMT"},
            {"name": "count", "label": "Number reviewed", "type": "number", "required": True},
            {"name": "countLabel", "label": "Count label", "type": "text", "required": True, "max": 60,
             "hint": "e.g. Manuscripts Reviewed, Papers Reviewed"},
            {"name": "kind", "label": "Description", "type": "text", "max": 160,
             "hint": "e.g. International peer-reviewed journal"},
            {"name": "year", "label": "Year", "type": "year", "required": True},
            {"name": "note", "label": "Note", "type": "textarea", "max": 400},
            {"name": "link", "label": "Link", "type": "link", "hint": "Optional: Label | https://…"},
            {"name": "icon", "label": "Icon", "type": "select", "required": True,
             "options": ["book", "people", "globe", "clock"],
             "hint": "book = journal, people = conference."},
        ],
    },
    "scholar": {
        "title": "Citations",
        "page": "index.html",
        "summary": ["date", "citations", "hindex", "i10"],
        "fields": [
            {"name": "date", "label": "Date checked", "type": "date", "required": True,
             "hint": "e.g. 2026-12-12. The About page shows the newest entry."},
            {"name": "citations", "label": "Citations (All)", "type": "number", "required": True, "min": 0,
             "hint": "From Google Scholar, column All."},
            {"name": "hindex", "label": "h-index (All)", "type": "number", "required": True, "min": 0},
            {"name": "i10", "label": "i10-index (All)", "type": "number", "required": True, "min": 0},
        ],
    },
    "teaching": {
        "title": "Teaching",
        "page": "teaching.html",
        "summary": ["period", "role", "institution"],
        "fields": [
            {"name": "start", "label": "Start year (for sorting)", "type": "year", "required": True},
            {"name": "period", "label": "Period as shown", "type": "text", "required": True, "max": 60,
             "hint": "e.g. 2025 – 2026 or April 2018 – Present"},
            {"name": "role", "label": "Role", "type": "text", "required": True, "max": 120,
             "hint": "e.g. Teaching Assistant, Assistant Professor, Lecturer"},
            {"name": "institution", "label": "Institution", "type": "text", "required": True, "max": 300,
             "hint": "Department, university, country. [Name](https://…) for a link."},
            {"name": "level", "label": "Level", "type": "text", "max": 60,
             "hint": "Optional, e.g. B.Sc. & M.Sc., Licence 3, Master 1"},
            {"name": "courses", "label": "Courses", "type": "list", "required": True, "max": 160,
             "hint": "One per line, e.g. CSE 4101 Artificial Intelligence — 30 h (lectures + labs)"},
            {"name": "note", "label": "Note", "type": "textarea", "max": 400,
             "hint": "Optional, e.g. thesis supervision."},
        ],
    },
}


def sort_key(name):
    if name in ("timeline", "talks", "scholar"):
        # newest first; a less precise date (2026) goes after the exact ones of that year
        return lambda i: (str(i["date"]) + "-00-00")[:10]
    if name in ("teaching", "projects"):
        return lambda i: int(i["start"])
    return lambda i: int(i["year"])


def path(name):
    return DATA_DIR / f"{name}.json"


def load(name):
    p = path(name)
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else []


def save(name, items):
    items.sort(key=sort_key(name), reverse=True)  # stable: equal dates keep their order
    DATA_DIR.mkdir(exist_ok=True)
    path(name).write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


URL_RE = re.compile(r"^(https?://|mailto:)\S+$|^[\w.\-/#]+$")


def parse_link(line):
    if "|" not in line:
        raise ValueError(f'Link "{line}" must look like: Label | https://…')
    label, url = (x.strip() for x in line.split("|", 1))
    if not label or not URL_RE.match(url):
        raise ValueError(f'Link "{line}" needs a label and a web address starting with https://')
    return {"label": label, "url": url}


def clean(name, data):
    """Validate a submitted entry against its schema and return the stored form."""
    out = {}
    for f in SCHEMAS[name]["fields"]:
        key, kind, raw = f["name"], f["type"], data.get(f["name"])
        if "only" in f and data.get("category") not in f["only"]:
            continue
        if "when" in f and any(data.get(k) != v for k, v in f["when"].items()):
            continue
        if kind == "longtext":
            paras = [" ".join(p.split()) for p in re.split(r"\n\s*\n", str(raw or ""))]
            text = "\n\n".join(p for p in paras if p)
            if len(text) > f.get("max", 600):
                raise ValueError(f'{f["label"]} is too long (max {f.get("max", 600)} characters).')
            out[key] = text
            continue
        if kind in ("list", "links"):
            lines = raw if isinstance(raw, list) else str(raw or "").splitlines()
            lines = [l.strip() if isinstance(l, str) else l for l in lines]
            lines = [l for l in lines if l]
            if kind == "links":
                value = [parse_link(f'{l.get("label", "")} | {l.get("url", "")}' if isinstance(l, dict) else l)
                         for l in lines]
            else:
                value = [str(l)[:f.get("max", 80)] for l in lines]
            if f.get("required") and not value:
                raise ValueError(f'{f["label"]} is required.')
            out[key] = value
            continue
        if kind == "link":
            if isinstance(raw, dict):
                raw = f'{raw.get("label", "")} | {raw.get("url", "")}' if raw.get("url") else ""
            raw = str(raw or "").strip()
            if raw:
                out[key] = parse_link(raw)
            continue
        text = " ".join(str(raw if raw is not None else "").split())
        if not text:
            if f.get("required"):
                raise ValueError(f'{f["label"]} is required.')
            if kind in ("text", "textarea"):
                out[key] = ""
            continue
        if len(text) > f.get("max", 600):
            raise ValueError(f'{f["label"]} is too long (max {f.get("max", 600)} characters).')
        if kind == "year":
            if not re.match(YEAR_RE, text):
                raise ValueError(f'{f["label"]} must be a year like 2026.')
            out[key] = int(text)
        elif kind == "number":
            if not text.isdigit() or not f.get("min", 1) <= int(text) < 100000:
                raise ValueError(f'{f["label"]} must be a whole number.')
            out[key] = int(text)
        elif kind == "date":
            if not re.match(DATE_RE, text):
                raise ValueError(f'{f["label"]} must look like 2026, 2026-11 or 2026-11-03.')
            out[key] = text
        elif kind == "slug":
            if not re.match(r"^[a-z0-9]+(-[a-z0-9]+)*$", text):
                raise ValueError(f'{f["label"]} may use only lowercase letters, digits and dashes, e.g. aagt-mesh.')
            out[key] = text
        elif kind == "select":
            if text not in f["options"]:
                raise ValueError(f'{f["label"]} must be one of: {", ".join(f["options"])}.')
            out[key] = text
        else:
            out[key] = text
    return out


def give_id(item, others):
    """Projects: make a page name from the title when empty, and keep it unique."""
    if "id" not in [f["name"] for f in SCHEMAS.get("projects", {}).get("fields", [])]:
        return item
    base = item.get("id") or re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", item["title"].lower())).strip("-")[:50].strip("-") or "project"
    taken = {o.get("id") for o in others}
    new, n = base, 2
    while new in taken:
        new, n = f"{base}-{n}", n + 1
    return {"id": new, **{k: v for k, v in item.items() if k != "id"}}


def git(*args):
    r = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)
    return r.returncode, (r.stdout + r.stderr).strip()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def reply(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/schema":
            return self.reply(200, SCHEMAS)
        if self.path == "/api/status":
            _, out = git("status", "--short", "--", "data")
            return self.reply(200, {"admin": True, "unpublished": bool(out)})
        m = re.fullmatch(r"/api/(\w+)", self.path)
        if m and m.group(1) in SCHEMAS:
            return self.reply(200, load(m.group(1)))
        return super().do_GET()

    def do_POST(self):
        # Only accept requests from the form on this same local server.
        if self.headers.get("Origin", "") not in (f"http://localhost:{PORT}", f"http://127.0.0.1:{PORT}"):
            return self.reply(403, {"error": "Requests are only accepted from the local admin page."})
        try:
            n = int(self.headers.get("Content-Length", 0))
            data = json.loads(self.rfile.read(n) or b"{}")
        except ValueError:
            return self.reply(400, {"error": "Invalid request."})

        if self.path == "/api/publish":
            return self.publish()

        m = re.fullmatch(r"/api/(\w+)(?:/(add|update|delete))?", self.path)
        if not m or m.group(1) not in SCHEMAS:
            return self.reply(404, {"error": "Unknown action."})
        name, action = m.group(1), m.group(2) or "add"
        items = load(name)
        try:
            if action in ("update", "delete"):
                idx = data.get("index")
                if not isinstance(idx, int) or not 0 <= idx < len(items):
                    raise ValueError("Entry not found. Reload the page and try again.")
            if action == "add":
                item = clean(name, data.get("item", {}))
                if name == "projects":
                    item = give_id(item, items)
                items.insert(0, item)  # newest on top among equals
            elif action == "update":
                item = clean(name, data.get("item", {}))
                if name == "projects":
                    item = give_id(item, items[:data["index"]] + items[data["index"] + 1:])
                items[data["index"]] = item
            else:
                items.pop(data["index"])
        except ValueError as e:
            return self.reply(400, {"error": str(e)})
        save(name, items)
        return self.reply(200, load(name))

    def publish(self):
        code, out = git("add", "data")
        if code:
            return self.reply(500, {"error": out})
        code, _ = git("diff", "--cached", "--quiet", "--", "data")
        if code == 0:
            return self.reply(200, {"message": "Nothing new to publish."})
        code, out = git("commit", "-m", "Update site data", "--", "data")
        if code:
            return self.reply(500, {"error": out})
        code, out = git("push", "origin", "HEAD")
        if code:
            return self.reply(500, {"error": "Saved and committed, but the push failed:\n" + out})
        return self.reply(200, {"message": "Published. The live site updates in a minute or two."})

    def log_message(self, fmt, *args):
        if args and "/api/" in str(args[0]) and "GET" not in str(args[0]):
            super().log_message(fmt, *args)


if __name__ == "__main__":
    try:
        server = ThreadingHTTPServer((HOST, PORT), Handler)
    except OSError:
        sys.exit(f"Port {PORT} is busy. Stop the other local server first.")
    print(f"Site:   http://localhost:{PORT}/\nForms:  http://localhost:{PORT}/admin.html\nPress Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
