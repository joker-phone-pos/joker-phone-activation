# Windows build

Same app as the Android one, wrapped in Electron and shipped as an NSIS setup exe.

Build (Linux or Windows host):
1. `npm i -D electron@33 electron-builder`
2. copy `windows/main.js`, `windows/package.json`, `windows/icon.png`, `windows/icon.ico` next to a copy of `dist/index.html` (the built app) in a folder, run `npx electron-builder --win dir --x64` to produce `dist/win-unpacked`.
3. build the installer with NSIS: `NSISDIR=<nsis dir> makensis windows/build.nsi` from a folder that has `app/dist/win-unpacked` and `app/build/icon.ico`.

What the owner does to install: double-click the setup exe, pick a folder if he wants (default `%LOCALAPPDATA%\Programs\Joker Phone Activation`), finish. It installs per user, so no admin prompt. It creates a desktop shortcut and a Start Menu entry called "التفعيل - الجوكر فون", and it can be removed from Settings > Apps.

The installer is not code-signed, so Windows SmartScreen shows "Windows protected your PC" the first time: More info, then Run anyway. Removing that needs a paid code-signing certificate; nothing else does.

Build 1.0.0: Joker-Phone-Activation-Setup-1.0.0.exe, 81 MB, sha256 7d34694e24a24f7d7fc0defd826735dc08950c7419ac9e1f480e92c02a745227 (recompute and replace on each build).
