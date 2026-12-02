# PyInstaller recipe for the engine. Build:  pyinstaller engine/takereview-engine.spec --noconfirm
from PyInstaller.utils.hooks import collect_all, collect_data_files, collect_dynamic_libs
datas, binaries, hidden = [], [], []
for pkg in ("faster_whisper", "ctranslate2", "av", "onnxruntime", "tokenizers", "imageio_ffmpeg"):
    d, b, h = collect_all(pkg)
    datas += d; binaries += b; hidden += h
hidden += ["huggingface_hub", "numpy"]
a = Analysis(["engine.py"], pathex=["."], binaries=binaries, datas=datas, hiddenimports=hidden,
             excludes=["tkinter", "matplotlib", "IPython", "pytest", "torch", "tensorflow", "PIL", "pandas", "pyarrow", "scipy", "sympy"], noarchive=False)
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, [], exclude_binaries=True, name="takereview-engine", console=True,
          icon="../build/icon.ico", upx=False)
coll = COLLECT(exe, a.binaries, a.datas, name="takereview-engine", upx=False)
