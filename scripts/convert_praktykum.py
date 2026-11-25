#!/usr/bin/env python3
"""
Тести практикуму з медичної біології за темами (заняття 1–12) → JSON для фронтенду.

    python3 scripts/convert_praktykum.py

Джерело: sources/praktykum-tests.txt (розпізнано з фото посібника, 2026-11-25).
Беруться обидві версії тесту (англ. і укр.) як окремі питання — на Кроці може трапитись
будь-яка; правильна відповідь — рядок «Відповідь: X».
Пише public/data/praktykum-*.json і оновлює записи praktykum-* у public/data/index.json
(хімію та bio-* не чіпає). Ідентифікатори не починаються з «bio-», тому convert_bio.py
їх не стирає; convert.py (хімія) — стирає, після нього запустити цей скрипт ще раз.
"""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "sources" / "praktykum-tests.txt"
OUT = ROOT / "public" / "data"
SUBJECT = "Медична біологія — практикум за темами"
LETTERS = "ABCDE"
# рисунки (тема, номер, мова) → файл у public/data/img; укр. 9.1 питає лише тип успадкування
IMAGES = {(8, 2, "en"): "praktykum-8-2.jpg", (8, 2, "uk"): "praktykum-8-2.jpg",
          (8, 5, "en"): "praktykum-8-5.jpg", (8, 5, "uk"): "praktykum-8-5.jpg",
          (9, 1, "en"): "praktykum-9-1.jpg"}
# назви, яких немає (або обрізані) на фото
TITLE_FIX = {1: "Заняття № 1", 6: "Заняття № 6", 10: "Хромосомні хвороби"}
OPT = re.compile(r"^([A-E])\. ?(.*)$")


def parse():
    topics = []  # (номер, назва, [тести])
    cur = None
    for block in re.split(r"\n(?==+ ТЕМА )", SRC.read_text(encoding="utf-8")):
        m = re.match(r"=+ ТЕМА (\d+) =+\n(.*)\n", block)
        if not m:
            continue
        num = int(m.group(1))
        title = re.sub(r"^Заняття № \d+\.?\s*", "", m.group(2)).strip()
        title = TITLE_FIX.get(num, title)
        cur = (num, title, [])
        topics.append(cur)
        for chunk in block.split("\n\n")[1:]:
            lines = [l for l in chunk.strip().split("\n") if l.strip()]
            ans = [l for l in lines if l.startswith("Відповідь:")]
            if not ans:
                continue
            groups, text, opts = [], [], []
            for l in lines:
                if l.startswith("Відповідь:") or l.startswith("[РИСУНОК"):
                    continue
                o = OPT.match(l)
                if o:
                    opts.append(o.group(2).strip())
                    if len(opts) == 5:
                        groups.append((text, opts))
                        text, opts = [], []
                else:
                    text.append(l)
            assert len(groups) in (1, 2) and not text and not opts, chunk[:80]
            for gi, (g_text, g_opts) in enumerate(groups):
                lang = "uk" if gi == len(groups) - 1 else "en"
                q = " ".join(g_text)
                nm = re.match(r"^(\d+)\.\s*", q)
                n = int(nm.group(1)) if nm else (cur[2][-1][0] if cur[2] else 1)
                q = q[nm.end():] if nm else q
                cur[2].append((n, lang, q, g_opts, ans[0].split(":")[1].strip()))
    return topics


def main():
    idx_path = OUT / "index.json"
    idx = json.loads(idx_path.read_text(encoding="utf-8"))
    entries = []
    for old in OUT.glob("praktykum-*.json"):
        old.unlink()
    for num, title, tests in parse():
        if not tests:
            continue
        cid = f"praktykum-{num:02d}"
        qs = []
        for n, lang, text, opts, correct in tests:
            assert correct in LETTERS
            if (num, n, lang) in IMAGES:
                text += f'<br><img src="data/img/{IMAGES[(num, n, lang)]}" alt="Рисунок">'
            h = hashlib.sha1((text + "|".join(opts)).encode()).hexdigest()[:10]
            qs.append({"id": f"{cid}-{h}", "number": n, "text": text,
                       "options": [{"id": LETTERS[i], "html": o} for i, o in enumerate(opts)],
                       "correct": [correct], "multiple": False})
        full = f"{SUBJECT} (тема {num})"
        (OUT / f"{cid}.json").write_text(json.dumps(
            {"id": cid, "title": full, "description": title, "questions": qs},
            ensure_ascii=False, indent=1), encoding="utf-8")
        entries.append({"id": cid, "title": full, "description": title,
                        "count": len(qs), "file": f"data/{cid}.json"})
        print(f"{cid}: {len(qs)}  {title}")
    cats = [c for c in idx["categories"] if not c["id"].startswith("praktykum-")]
    # новий розділ одразу після хімії, перед іншими базами біології
    pos = next((i for i, c in enumerate(cats) if c["id"].startswith("bio-")), len(cats))
    idx["categories"] = cats[:pos] + entries + cats[pos:]
    idx_path.write_text(json.dumps(idx, ensure_ascii=False, indent=1), encoding="utf-8")
    print("разом:", sum(e["count"] for e in entries))


if __name__ == "__main__":
    main()
