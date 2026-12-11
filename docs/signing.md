# Signing keys

## Android (activation app)

- Keystore file: `joker-activation-release.jks` (kept in the owner's private Drive; local copy at `/downloads/activation/android/keys/`)
- Key alias: `jokerac`
- Keystore / key password: vault entry **"Joker Phone activation APK signing keystore"** (username `jokerac`); a copy of the password file sits next to the keystore in the same Drive folder.
- Certificate SHA-256: `91F4044DF216A60AFACB6E6E1E025AC0EAEBC4450A11A027EABC834AEE2655AF`
- Certificate SHA-1: `B38A00ED689406A6D42F0BDD9C3C851F4FEC117A`
- Keystore file SHA-256: `b82d539dbd72377a71303ff21e3c4925b83b3c3190f5b4ab9ba9b4128c5e3c2c`
- First used for: 1.0.2 (versionCode 102). Every later Android build must use this same keystore, or phones will refuse to install the update over the old app.

Build: `bash android/build_apk.sh` (needs the toolchain under `/downloads/android/tc`).
