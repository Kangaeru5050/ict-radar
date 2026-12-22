#!/usr/bin/env python3
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"data"
QUICK_IDS=["A01","A10","A12","A17","A19","A24","A30","A31","A36","A40","A43","A47"]

errors=[]

class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids=set()
        self.links=[]

    def handle_starttag(self, tag, attrs):
        values=dict(attrs)
        if values.get("id"):
            self.ids.add(values["id"])
        if tag == "a" and values.get("href"):
            self.links.append(values["href"])

for p in sorted(DATA.glob("*.json")):
    try:
        json.loads(p.read_text(encoding="utf-8"))
        print("OK JSON",p.relative_to(ROOT))
    except Exception as e:
        errors.append(f"{p.relative_to(ROOT)}: {e}")

# Daily quiz: every displayed choice must have a nonempty explanation.
try:
    daily=json.loads((DATA/"quizzes.json").read_text(encoding="utf-8")).get("items",[])
    if not daily:
        errors.append("daily quiz: no items")
    seen=set()
    for q in daily:
        qid=q.get("id")
        if not qid or qid in seen:
            errors.append(f"daily quiz: missing or duplicate ID {qid}")
        seen.add(qid)
        opts=q.get("options",[])
        option_ids=[o[0] for o in opts]
        if len(opts)!=4 or set(option_ids)!={"A","B","C","D"}:
            errors.append(f"daily quiz: {qid} must have four unique choices")
        if len({o[1].strip() for o in opts})!=4 or any(not o[1].strip() for o in opts):
            errors.append(f"daily quiz: {qid} empty or duplicate choice")
        if q.get("answer") not in option_ids:
            errors.append(f"daily quiz: {qid} answer missing from choices")
        reasons=q.get("rationales",{})
        if set(reasons)!=set(option_ids) or any(not isinstance(r,str) or not r.strip() for r in reasons.values()):
            errors.append(f"daily quiz: {qid} requires reasoning for every choice")
        if q.get("explain") != reasons.get(q.get("answer")):
            errors.append(f"daily quiz: {qid} correct reasoning mismatch")
except Exception as e:
    errors.append(f"daily quiz: {e}")

# Content inventory: six-category structure and published local links
content_path=DATA/"content-index.json"
try:
    content=json.loads(content_path.read_text(encoding="utf-8"))
    categories=content.get("categories",[])
    expected={"radar","academy","check","field","library","career"}
    found={category.get("id") for category in categories}
    if found != expected:
        errors.append(f"content-index: category IDs must be {sorted(expected)}, found {sorted(found)}")
    for category in categories:
        for item in category.get("items",[]):
            status=item.get("status")
            if status not in {"published","planned","reviewing","archived"}:
                errors.append(f"content-index: {item.get('title','?')} has invalid status {status}")
            url=item.get("url")
            if status == "published" and not url:
                errors.append(f"content-index: published item {item.get('title','?')} needs a URL")
            if url and not url.startswith(("http://","https://","#")):
                local_path=url.split("#",1)[0]
                if local_path and not (ROOT/local_path).exists():
                    errors.append(f"content-index: missing local target {url}")
except Exception as e:
    errors.append(f"content-index: {e}")

# All local HTML links and fragment identifiers
html_pages={}
for page in sorted(ROOT.glob("*.html")):
    try:
        parser=LinkParser()
        parser.feed(page.read_text(encoding="utf-8"))
        html_pages[page.name]=parser
    except Exception as e:
        errors.append(f"html: could not parse {page.name}: {e}")

for page_name, parser in html_pages.items():
    for href in parser.links:
        split=urlsplit(href)
        if split.scheme or split.netloc or href.startswith(("mailto:","tel:","javascript:")):
            continue
        target_name=unquote(split.path) or page_name
        if target_name.endswith("/"):
            target_name += "index.html"
        target_path=(ROOT/target_name).resolve()
        try:
            target_path.relative_to(ROOT.resolve())
        except ValueError:
            errors.append(f"html: {page_name} links outside site: {href}")
            continue
        if not target_path.exists():
            errors.append(f"html: {page_name} has missing link target {href}")
            continue
        if split.fragment and target_path.suffix == ".html":
            target_parser=html_pages.get(target_path.name)
            if target_parser and split.fragment not in target_parser.ids:
                errors.append(f"html: {page_name} has missing fragment {href}")

questions=[]
for n in range(1,5):
    p=DATA/f"diagnosis-a48-{n}.json"
    try:
        part=json.loads(p.read_text(encoding="utf-8"))
        if not isinstance(part,list): errors.append(f"{p.name}: root must be an array")
        else: questions.extend(part)
    except Exception:
        pass

if questions:
    ids=[q.get("id") for q in questions]
    if len(ids)!=len(set(ids)): errors.append("diagnosis: duplicate question IDs")
    by_id={q.get("id"):q for q in questions}
    for qid in QUICK_IDS:
        q=by_id.get(qid)
        if not q:
            errors.append(f"quick diagnosis: missing {qid}")
            continue
        if not q.get("auto_score"):
            errors.append(f"quick diagnosis: {qid} must be auto_score")
        option_ids={x[0] for x in q.get("options",[])}
        if not set(q.get("correct",[])).issubset(option_ids):
            errors.append(f"quick diagnosis: {qid} correct answer not in options")
    if len(questions)!=48:
        errors.append(f"diagnosis: expected 48 questions, found {len(questions)}")


# B-area free 12-question diagnosis
bp=DATA/"diagnosis-b12.json"
try:
    b=json.loads(bp.read_text(encoding="utf-8"))
    if not isinstance(b,list) or len(b)!=12:
        errors.append(f"diagnosis-b12: expected 12 questions, found {len(b) if isinstance(b,list) else 'non-array'}")
    else:
        ids=[q.get("id") for q in b]
        if len(ids)!=len(set(ids)): errors.append("diagnosis-b12: duplicate question IDs")
        for q in b:
            for field in ("id","title","prompt","options","correct","domain","cognition","knowledge_type","key_explanation"):
                if field not in q or q[field] in ("",None): errors.append(f"diagnosis-b12: {q.get('id','?')} missing {field}")
            option_ids={x[0] for x in q.get("options",[])}
            if not set(q.get("correct",[])).issubset(option_ids): errors.append(f"diagnosis-b12: {q.get('id','?')} correct answer not in options")
except Exception as e:
    errors.append(f"diagnosis-b12: {e}")

if errors:
    print("\nVALIDATION FAILED")
    for e in errors: print("-",e)
    raise SystemExit(1)
print("\nAll site data checks passed.")
