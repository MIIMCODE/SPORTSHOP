#!/usr/bin/env python3
"""ساخت مجدد فونت ساب‌ست‌شده Material Symbols Rounded.

هر بار آیکون جدیدی به سایت اضافه کردی، این اسکریپت را اجرا کن:
    npm pack material-symbols@latest --pack-destination /tmp
    tar -xzf /tmp/material-symbols-*.tgz -C /tmp package/material-symbols-rounded.woff2
    python3 scripts/subset_icons.py

پیش‌نیاز: pip install fonttools brotli
"""
import pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = pathlib.Path("/tmp/package/material-symbols-rounded.woff2")
OUT = ROOT / "fonts" / "material-symbols-rounded-subset.woff2"

names = set()
for f in ("index.html", "js/app.js", "js/data.js"):
    t = (ROOT / f).read_text(encoding="utf-8")
    names |= set(re.findall(r'class="material-symbols-rounded[^"]*">([a-z_]+)<', t))
    names |= set(re.findall(r"icon:\s*'([a-z_]+)'", t))

from fontTools.ttLib import TTFont

font = TTFont(SRC)
gsub = font["GSUB"].table
kept = 0
for lk in gsub.LookupList.Lookup:
    subs = [s.ExtSubTable for s in lk.SubTable] if lk.LookupType == 7 else lk.SubTable
    for st in subs:
        if getattr(st, "ligatures", None):
            new = {}
            for first, lst in st.ligatures.items():
                keep = [l for l in lst if l.LigGlyph in names]
                if keep:
                    new[first] = keep
                    kept += len(keep)
            st.ligatures = new
print(f"آیکون‌های پیدا شده: {len(names)} | لیگاچرهای نگه‌داشته: {kept}")
font.flavor = None
font.save("/tmp/pruned-icons.ttf")

cmap = TTFont("/tmp/pruned-icons.ttf").getBestCmap()
letters = [cmap[ord(c)] for c in "abcdefghijklmnopqrstuvwxyz_0123456789" if ord(c) in cmap]
cmd = ["pyftsubset", "/tmp/pruned-icons.ttf", "--glyphs=" + ",".join(sorted(names | set(letters) | {".notdef"})),
       "--layout-features=rlig,rclt", "--flavor=woff2", "--no-hinting", "--desubroutinize",
       f"--output-file={OUT}"]
subprocess.run(cmd, check=True)
print(f"✅ ساخته شد: {OUT} ({OUT.stat().st_size/1024:.0f} KB)")
