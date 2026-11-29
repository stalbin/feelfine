#!/usr/bin/env python3
"""FEEL/FINE: stänger tangentbordet innan Spara körs (mot svart skärm på Honor).

Användning:
    python3 fix_save_black.py ~/feelfine
"""
import os, shutil, sys

if len(sys.argv) != 2:
    print("Användning: python3 fix_save_black.py ~/feelfine"); sys.exit(1)
path = os.path.join(os.path.abspath(os.path.expanduser(sys.argv[1])), "lib", "main.dart")
if not os.path.isfile(path):
    print("AVBRUTET: hittar inte", path); sys.exit(1)
s = open(path, encoding="utf-8").read()
if "closeKeyboardFirst" in s:
    print("Redan rättat."); sys.exit(0)

a = "  Future<void> _save() async {\n"
if s.count(a) != 1:
    print("AVBRUTET: hittar inte exakt en rad 'Future<void> _save() async {'. Inget ändrat."); sys.exit(1)
s = s.replace(a, a +
    "    // closeKeyboardFirst: stäng tangentbordet och vänta innan något annat händer\n"
    "    FocusManager.instance.primaryFocus?.unfocus();\n"
    "    await Future.delayed(const Duration(milliseconds: 400));\n"
    "    if (!mounted) return;\n")

b = "  void _changeLanguage(String lang) {\n"
if s.count(b) == 1:
    s = s.replace(b, b + "    FocusManager.instance.primaryFocus?.unfocus();\n")

c = "    navigator.pop();\n  }\n\n  Future<void> _deleteAccount()"
if s.count(c) == 1:
    s = s.replace(c, "    await Future.delayed(const Duration(milliseconds: 300));\n    if (!mounted) return;\n" + c)
else:
    print("OBS: la inte till väntan före navigator.pop() (hittade inte stället)")

shutil.copyfile(path, path + ".bak-save")
open(path, "w", encoding="utf-8").write(s)
print("Klart. Original sparat som main.dart.bak-save.")
