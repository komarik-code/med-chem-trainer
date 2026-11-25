#!/usr/bin/env python3
"""
Збірник тестів з медичної біології («Копіювати Укр.», 502 питання, укр.) → окремий розділ.

    python3 scripts/convert_zbirnyk.py

Джерело: sources/zbirnyk-502-tests.txt (pdftotext -layout з PDF із Telegram, 2026-11-25).
У джерелі правильна відповідь завжди перша (a); звірено з базами bio-*: 124 з 129 збігів,
решта — інші формулювання або помилка ключа (149, див. FIX). Варіанти перемішуються
детерміновано (від хешу питання), щоб правильна не була завжди «A».
Не ділиться на теми; дублі з іншими розділами навмисно залишені.
Пише public/data/zbirnyk-502.json і оновлює запис у index.json (решту не чіпає).
"""
import hashlib
import html
import json
import random
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "sources" / "zbirnyk-502-tests.txt"
OUT = ROOT / "public" / "data"
CID = "zbirnyk-502"
TITLE = "Медична біологія — загальний збірник тестів (усі питання)"
DESC = "501 питання укр., без поділу на теми; частина є і в інших розділах"
LETTERS = "ABCDE"
# номер питання → індекс правильного варіанта в джерелі (якщо не перший)
FIX = {149: 1}  # колхіцин зупиняє мітоз у метафазі, а не в анафазі


def norm(s):
    return re.sub(r"\s+", " ", s).strip()


def parse():
    t = SRC.read_text(encoding="utf-8").replace("\f", "\n")
    d = {}
    for b in re.split(r"(?m)^\s*(?=\d{1,3}\.\s*\S)", t):
        m = re.match(r"\s*(\d{1,3})\.\s*(.*)", b, re.S)
        if m:
            d[int(m.group(1))] = m.group(2)
    # у джерелі варіанти до 158 (анафаза І) стоять під зіпсованим «159. б) в анафазі ІІ…»;
    # саме питання про анафазу ІІ повністю є під номером 160
    d[158] += "\n" + d.pop(159).split("\n", 1)[1]
    out = []
    for n in sorted(d):
        parts = re.split(r"(?m)^\s*[a-eA-E][.)]\s*", d[n])
        assert len(parts) == 6, (n, len(parts))
        text = re.sub(r"^3 метою", "З метою", norm(parts[0]))  # OCR: цифра замість «З»
        out.append((n, text, [norm(p) for p in parts[1:]]))
    return out


def main():
    qs = []
    for n, text, opts in parse():
        assert all(opts) and text, n
        h = hashlib.sha1((text + "|".join(opts)).encode()).hexdigest()
        order = list(range(5))
        random.Random(h).shuffle(order)
        right = FIX.get(n, 0)
        qs.append({"id": f"{CID}-{h[:10]}", "number": n, "text": html.escape(text, quote=False),
                   "options": [{"id": LETTERS[i], "html": html.escape(opts[j], quote=False)} for i, j in enumerate(order)],
                   "correct": [LETTERS[order.index(right)]], "multiple": False})
    # точні дублі в джерелі (напр. 433/434) мають однаковий хеш — додаємо номер
    seen = {}
    for q in qs:
        if q["id"] in seen:
            q["id"] += f"-{q['number']}"
        seen[q["id"]] = 1
    (OUT / f"{CID}.json").write_text(json.dumps(
        {"id": CID, "title": TITLE, "description": DESC, "questions": qs},
        ensure_ascii=False, indent=1), encoding="utf-8")
    idx_path = OUT / "index.json"
    idx = json.loads(idx_path.read_text(encoding="utf-8"))
    cats = [c for c in idx["categories"] if c["id"] != CID]
    entry = {"id": CID, "title": TITLE, "description": DESC, "count": len(qs), "file": f"data/{CID}.json"}
    # окремий розділ одразу після практикуму за темами
    pos = next((i for i, c in enumerate(cats) if c["id"].startswith("bio-")), len(cats))
    idx["categories"] = cats[:pos] + [entry] + cats[pos:]
    idx_path.write_text(json.dumps(idx, ensure_ascii=False, indent=1), encoding="utf-8")
    from collections import Counter
    print(f"{CID}: {len(qs)} питань; правильні за літерами:", dict(Counter(q['correct'][0] for q in qs)))


if __name__ == "__main__":
    main()
