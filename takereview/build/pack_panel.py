"""Packs premiere-panel/ into a .ccx (a ZIP with manifest.json at the root) for Creative Cloud to install."""
import os, sys, zipfile, json
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
src, out_dir = os.path.join(root, "premiere-panel"), os.path.join(root, "dist-panel")
os.makedirs(out_dir, exist_ok=True)
out = os.path.join(out_dir, "TakeReview-Premiere.ccx")
json.load(open(os.path.join(src, "manifest.json"), encoding="utf-8"))   # must be valid JSON
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for dirpath, _, files in os.walk(src):
        for f in files:
            full = os.path.join(dirpath, f)
            z.write(full, os.path.relpath(full, src).replace(os.sep, "/"))
print(out)
