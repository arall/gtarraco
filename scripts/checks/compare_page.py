"""Makes the page that shows a person what a change does: the real thing, how it looked before and how it looks now, side by side, with what it cost.

python3 scripts/checks/compare_page.py SPEC.json      writes local/compare/<name>/index.html, with its pictures beside it, and says where
SPEC: { "name": "despullats", "title": "...", "state": "what is to be decided, or where the change is", "summary": ["better in...", "worse in..."],
  "views": [{ "title": "From the front", "note": "", "real": [PICTURE], "before": [PICTURE], "now": [PICTURE] }],
  "stats": [["Triangles", "61,968", "61,900"]], "work": [["Model", "..."]], "sessions": ["ses_..."], "links": [["Street View", "https://..."]], "sources": ["who took the photographs, licence"] }
PICTURE: a path, or { "file": path, "crop": [left, top, right, bottom], "note": "" }; crop in shares of the picture, 0 to 1. Paths are taken from where one calls it.
`real` may be left out where there is nothing to compare with; the page then says so. `sessions`: of OpenCode; model, tokens and time are read from its database, which is only read.
Photographs stay in local/, which git leaves out. Of Google and Bing only links, no pictures: their terms.
"""
import html
import json
import os
import re
import shutil
import sqlite3
import sys

from PIL import Image

if len(sys.argv) != 2:
    sys.exit(__doc__)
spec = json.load(open(sys.argv[1]))
if not re.fullmatch(r'[\w-]+', spec['name']):
    sys.exit('name: letters, digits, _ and - only')
out = f"local/compare/{spec['name']}"
shutil.rmtree(out, ignore_errors=True)
os.makedirs(out)
esc, count = html.escape, 0

def picture(p):
    global count
    p = p if isinstance(p, dict) else {'file': p}
    im = Image.open(p['file']).convert('RGB')
    if 'crop' in p:
        im = im.crop([round(v * im.size[i % 2]) for i, v in enumerate(p['crop'])])
    count += 1
    name = f'{count:02}.jpg'
    im.save(f'{out}/{name}', quality=90)
    note = f"<small>{esc(p['note'])}</small>" if p.get('note') else ''
    return f'<a href="{name}" target="_blank"><img src="{name}" alt=""></a>{note}'

def view(v):
    cells = ''.join(f'<figure class="{k}"><figcaption>{label}</figcaption>{"".join(map(picture, v[k])) or empty}</figure>'
                    for k, label, empty in (('real', 'Real', ''), ('before', 'Antes', '<p>No existía</p>'), ('now', 'Ahora', '')) if v.get(k) or (k == 'before' and k in v))
    missing = '' if v.get('real') else '<p class="note">Sin imagen real para esta vista.</p>'
    return f"<section><h2>{esc(v['title'])}</h2>{'<p>' + esc(v['note']) + '</p>' if v.get('note') else ''}<div class=\"row\">{cells}</div>{missing}</section>"

def spent(ids):
    """Rows of what sessions of OpenCode took. None where it keeps no such database."""
    path = os.path.expanduser('~/.local/share/opencode/opencode.db')
    if not ids or not os.path.exists(path):
        return []
    db, rows = sqlite3.connect(f'file:{path}?mode=ro', uri=True), []
    for i in ids:
        r = db.execute('select title, model, tokens_input, tokens_output, tokens_reasoning, tokens_cache_read, tokens_cache_write, cost, time_created, coalesce(time_idle, time_updated) from session_v2 where id = ?', (i,)).fetchone()
        if not r:
            print('no such session', i, file=sys.stderr)
            continue
        title, model, fresh, wrote, thought, read, kept, cost, begun, ended = r
        try:
            model = json.loads(model or '{}').get('id') or model
        except ValueError:
            pass
        n = lambda v: f'{v:,}'.replace(',', '.')
        rows += [['Sesión', title or i], ['Modelo', model or '?'], ['Tokens escritos', n(wrote + thought)], ['Tokens leídos', f'{n(fresh + kept)} nuevos, {n(read)} de caché'], ['Tiempo de principio a fin', f'{(ended - begun) / 60000:.0f} min']]
        if cost:
            rows.append(['Coste según OpenCode', f'{cost:.2f} $'])
    return rows

def table(rows, head=None):
    top = '<tr>' + ''.join(f'<th>{h}</th>' for h in head) + '</tr>' if head else ''
    return f"<table>{top}{''.join('<tr>' + ''.join(f'<td>{esc(str(c))}</td>' for c in r) + '</tr>' for r in rows)}</table>"

work = spec.get('work', []) + spent(spec.get('sessions'))
page = f"""<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{esc(spec['title'])}</title>
<style>body {{ margin: 0 auto; max-width: 1900px; padding: 24px; box-sizing: border-box; font: 16px/1.5 system-ui, sans-serif; color: #22282c; background: #f4f2ee; }}
h1 {{ margin: 0; }} h2 {{ margin: 36px 0 8px; }} .state {{ font-weight: 600; color: #a2441f; }} .row {{ display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-start; }}
figure {{ flex: 1 1 300px; margin: 0; padding: 10px; background: #fff; border-top: 5px solid #98a1a6; }} figure.real {{ border-color: #3b6ea5; }} figure.now {{ border-color: #3f8f57; }}
figcaption {{ font-weight: 700; margin-bottom: 6px; }} img {{ display: block; width: 100%; margin-bottom: 6px; }} small, .note {{ color: #667077; }}
table {{ border-collapse: collapse; background: #fff; }} td, th {{ padding: 6px 14px; border: 1px solid #d9d6cf; text-align: left; }}</style>
<h1>{esc(spec['title'])}</h1><p class="state">{esc(spec.get('state', ''))}</p><ul>{''.join(f'<li>{esc(s)}</li>' for s in spec.get('summary', []))}</ul>
{''.join(map(view, spec['views']))}
{'<h2>Rendimiento y peso</h2>' + table(spec['stats'], ['', 'Antes', 'Ahora']) if spec.get('stats') else ''}
{'<h2>Lo que ha costado</h2>' + table(work) if work else ''}
{'<h2>Enlaces</h2><ul>' + ''.join(f'<li><a href="{esc(u)}">{esc(t)}</a></li>' for t, u in spec['links']) + '</ul>' if spec.get('links') else ''}
{'<h2>Fuentes</h2><ul>' + ''.join(f'<li>{esc(s)}</li>' for s in spec['sources']) + '</ul>' if spec.get('sources') else ''}
</html>"""
open(f'{out}/index.html', 'w').write(page)
print(os.path.abspath(f'{out}/index.html'))
