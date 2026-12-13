"""Copy every data/*.json into index.html, between the DATA:INICIO and DATA:FIN markers,
as window.HB_INLINE = { "<file>": <json>, ... }. The page reads data/*.json with fetch first;
the inline copy lets it open from disk with a double click, where fetch does not work.
Run it after any change in data/:  python3 tools/inline-data.py"""
import json
import pathlib
import re

root = pathlib.Path(__file__).resolve().parent.parent
data = {}
for path in sorted((root / "data").glob("*.json")):
    data[path.stem] = json.loads(path.read_text(encoding="utf-8"))

blob = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
blob = blob.replace("</", "<\\/").replace("<!--", "<\\!--")  # nothing in the data can close the script tag
html_path = root / "index.html"
html = html_path.read_text(encoding="utf-8")
pattern = re.compile(r"(<!-- DATA:INICIO[^>]*-->\n).*?(\n<!-- DATA:FIN -->)", re.S)
if not pattern.search(html):
    raise SystemExit("index.html has no DATA:INICIO / DATA:FIN markers")
html = pattern.sub(lambda m: m.group(1) + "<script>window.HB_INLINE = " + blob + ";</script>" + m.group(2), html)
html_path.write_text(html, encoding="utf-8")
print("inline data:", ", ".join(f"{k} ({len(json.dumps(v))} bytes)" for k, v in data.items()) or "none")
