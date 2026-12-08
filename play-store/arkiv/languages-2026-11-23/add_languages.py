#!/usr/bin/env python3
"""Lägger till svenska, danska, norska och finska i FEEL/FINE.

Användning:
    python3 add_languages.py ~/feelfine [--name "Förnamn Efternamn"] [--region eur3]

Skriptet ändrar bara om allt går att göra. Originalfilerna sparas som *.bak-lang.
"""
import argparse, os, re, shutil, sys

p = argparse.ArgumentParser()
p.add_argument("project")
p.add_argument("--name", default="")
p.add_argument("--region", default="")
args = p.parse_args()

here = os.path.dirname(os.path.abspath(__file__))
proj = os.path.abspath(os.path.expanduser(args.project))
main_dart = os.path.join(proj, "lib", "main.dart")
index_js = os.path.join(proj, "functions", "index.js")

def fail(msg):
    print("AVBRUTET: " + msg)
    print("Inget har ändrats.")
    sys.exit(1)

for f in (main_dart, index_js, os.path.join(here, "strings_extra.dart"), os.path.join(here, "texts_extra.js")):
    if not os.path.isfile(f):
        fail("hittar inte " + f)

if "name: feelfine" not in open(os.path.join(proj, "pubspec.yaml"), encoding="utf-8").read():
    fail("mappen " + proj + " är inte FEEL/FINE-projektet (pubspec.yaml saknar 'name: feelfine')")

dart = open(main_dart, encoding="utf-8").read()
js = open(index_js, encoding="utf-8").read()

# ---------------- main.dart ----------------
if "extraStrings" in dart:
    print("main.dart: redan uppdaterad, hoppar över")
    new_dart = dart
else:
    new_dart = dart
    steps = [
        ("import 'firebase_options.dart';",
         "import 'firebase_options.dart';\nimport 'strings_extra.dart';"),
        ("const supportedLangs = ['en', 'fr', 'es', 'de', 'pl'];",
         "const supportedLangs = ['en', 'fr', 'es', 'de', 'pl', 'sv', 'da', 'no', 'fi'];"),
        ("final code = PlatformDispatcher.instance.locale.languageCode;",
         "var code = PlatformDispatcher.instance.locale.languageCode;\n  if (code == 'nb' || code == 'nn') code = 'no';"),
        ("final table = strings[appLang.value] ?? strings['en']!;",
         "final table = strings[appLang.value] ??\n      extraStrings[appLang.value] ??\n      strings['en']!;"),
    ]
    for old, new in steps:
        if new_dart.count(old) != 1:
            fail("main.dart: hittar inte exakt en förekomst av:\n  " + old)
        new_dart = new_dart.replace(old, new)
    m = re.search(r"('pl': 'Polski',\s*\n)(\};)", new_dart)
    if not m or new_dart.count("'pl': 'Polski',") != 1:
        fail("main.dart: hittar inte listan langNames")
    new_dart = (new_dart[:m.end(1)]
                + "  'sv': 'Svenska',\n  'da': 'Dansk',\n  'no': 'Norsk',\n  'fi': 'Suomi',\n"
                + new_dart[m.start(2):])

# ---------------- index.js ----------------
if "texts_extra" in js:
    print("index.js: redan uppdaterad, hoppar över")
    new_js = js
else:
    new_js = js
    old = 'const LANGS = ["en", "fr", "es", "de", "pl"];'
    if new_js.count(old) != 1:
        fail("index.js: hittar inte raden:\n  " + old)
    new_js = new_js.replace(old, 'const LANGS = ["en", "fr", "es", "de", "pl", "sv", "da", "no", "fi"];')
    marker = "function pad(n) {"
    if new_js.count(marker) != 1:
        fail("index.js: hittar inte 'function pad(n) {'")
    new_js = new_js.replace(marker, 'Object.assign(T, require("./texts_extra"));\n\n' + marker)
    if "const T = {" not in new_js:
        fail("index.js: hittar inte 'const T = {'")

# ---------------- skriv allt ----------------
for path, old, new in ((main_dart, dart, new_dart), (index_js, js, new_js)):
    if old != new:
        shutil.copyfile(path, path + ".bak-lang")
        open(path, "w", encoding="utf-8").write(new)
        print("uppdaterade", path)

shutil.copyfile(os.path.join(here, "strings_extra.dart"), os.path.join(proj, "lib", "strings_extra.dart"))
shutil.copyfile(os.path.join(here, "texts_extra.js"), os.path.join(proj, "functions", "texts_extra.js"))
print("kopierade lib/strings_extra.dart och functions/texts_extra.js")

pub_src = os.path.join(here, "public")
pub_dst = os.path.join(proj, "public")
os.makedirs(pub_dst, exist_ok=True)
for f in sorted(os.listdir(pub_src)):
    text = open(os.path.join(pub_src, f), encoding="utf-8").read()
    if args.name:
        text = text.replace("[NAME]", args.name)
    if args.region:
        text = text.replace("[REGION]", args.region)
    open(os.path.join(pub_dst, f), "w", encoding="utf-8").write(text)
print("kopierade", len(os.listdir(pub_src)), "sidor med integritetspolicy till public/")
left = sum(open(os.path.join(pub_dst, f), encoding="utf-8").read().count("[") for f in os.listdir(pub_dst))
if left:
    print("OBS: det finns", left, "platshållare kvar ([NAME] / [REGION]). Använd --name och --region eller sed.")
print("Klart.")
