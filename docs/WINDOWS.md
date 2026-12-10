# Windows build

Same app as the Android one, wrapped in Electron and shipped as an NSIS setup exe.

Build (Linux or Windows host):
1. `npm i -D electron@33 electron-builder`
2. copy `windows/main.js`, `windows/package.json`, `windows/icon.png`, `windows/icon.ico` next to a copy of `dist/index.html` (the built app) in a folder, run `npx electron-builder --win dir --x64` to produce `dist/win-unpacked`.
3. build the installer with NSIS: `NSISDIR=<nsis dir> makensis windows/build.nsi` from a folder that has `app/dist/win-unpacked` and `app/build/icon.ico`.

What the owner does to install: double-click the setup exe, pick a folder if he wants (default `%LOCALAPPDATA%\Programs\Joker Phone Activation`), finish. It installs per user, so no admin prompt. It creates a desktop shortcut and a Start Menu entry called "التفعيل - الجوكر فون", and it can be removed from Settings > Apps.

The installer is not code-signed, so Windows SmartScreen shows "Windows protected your PC" the first time: More info, then Run anyway. Removing that needs a paid code-signing certificate; nothing else does.

Build 1.0.0: Joker-Phone-Activation-Setup-1.0.0.exe, 81 MB, sha256 7d34694e24a24f7d7fc0defd826735dc08950c7419ac9e1f480e92c02a745227 (recompute and replace on each build).

Build 1.0.1: Joker-Phone-Activation-Setup-1.0.1.exe, 105,490,202 bytes, sha256 b3dfa21e14243152dda1f9569e3fcaf2a28bd133892c742453fb5c5b49585a0c, released as activation-win-v1.0.1. Compressed with bzip2 rather than solid lzma, because the lzma pass on this payload ran past the build window; the payload and the install paths are the same.

## Where the 1.0.1 payload came from

Commit `dfe0b16` — the app build that adds the device name and the account email line — never reached this repository. There is no such commit in any branch, so there is no source tree here for it. Do not go looking for it.

The Windows 1.0.1 package was built from the web app inside the 1.0.1 APK: `assets/index.html`, sha256 `c4dbbe9096f458ee25d74582c133b9a1fc5b04aee9765a5a4ff5bebe59a99e69`, wrapped with the same `windows/main.js` and `windows/package.json` as 1.0.0. That file carries no Android-only code, and the packaged `app.asar` payload hashes identically to it, so the Windows and Android 1.0.1 builds are the same app.

`dist/index.html` in this repository is still the 1.0.0 build, and `src/` still builds 1.0.0. Rebuilding from `src/` gives you 1.0.0, not 1.0.1.
