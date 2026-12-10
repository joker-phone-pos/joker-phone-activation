# Signing record

| build | commit | keystore | cert SHA-256 | APK sha256 | status |
| --- | --- | --- | --- | --- | --- |
| 1.0.0 + pending screen + never-activated label | (see git log) | activation-3.keystore | 8ee82199a4a79181afb85501caf2d5983b1d9072472748c7cebecfdafe512097 | dfe4efee3e634a9747e6b897dc225a286124e60d737c312c9b942b6001d0dea1 | shipped to the owner |
| 1.0.0 + pending screen | 44584fb | activation-2.keystore | c94788fb7e316879bacb18b102bfa062c232c2507554b9dbb84eab5a07cb5adc | c3e86dbb58dace04f2c51e30ace8ed9ba2a3644580a1922210d09147d0ec07b0 | superseded, never installed |
| 1.0.0 | 13566cd | activation.keystore | f0f49ef3f762ea21020b747214388968fcc0e1342a982aa39b24732d3ee0e169 | 974db9472b036d5cd0dff119ebd917a5da588a08d5541e487abaf20178229ef0 | superseded, never installed |

`activation-3.keystore` is the permanent key for this app, and the only key any future build may use. The two earlier keystores are dead: they signed APKs nobody installed, and they must never be used again. alias `joker-activation`, PKCS#12, RSA 2048, valid 30 years. Never ship an APK signed with a different key once the owner has installed one; Android refuses the update.

Its password is stored in the vault entry "Joker Phone activation app signing keystore", and a copy is kept at `/downloads/android/keystore3.pass` (mode 600) inside the build sandbox only, because the vault could not hand the password back to a command in this sandbox. Delete that file the day the vault works, and never put it in this repository.

Signing: `apksigner sign --ks activation-3.keystore --ks-key-alias joker-activation --ks-pass file:<tmp>`. apksigner uses the store password for the key too, so do not pass `--key-pass`.
