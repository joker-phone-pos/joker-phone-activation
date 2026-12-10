# Signing record

| build | commit | keystore | cert SHA-256 | APK sha256 | status |
| --- | --- | --- | --- | --- | --- |
| 1.0.0 | 44584fb | activation-2.keystore | c94788fb7e316879bacb18b102bfa062c232c2507554b9dbb84eab5a07cb5adc | c3e86dbb58dace04f2c51e30ace8ed9ba2a3644580a1922210d09147d0ec07b0 | shipped to the owner |
| 1.0.0 (superseded) | 13566cd | activation.keystore | f0f49ef3f762ea21020b747214388968fcc0e1342a982aa39b24732d3ee0e169 | 974db9472b036d5cd0dff119ebd917a5da588a08d5541e487abaf20178229ef0 | never installed, do not use |

Both keystores are PKCS#12, alias `joker-activation`, RSA 2048, valid 30 years. `activation.keystore` is kept only as history; it signed an APK that was never installed, so nothing depends on it.

The password of the live keystore (`activation-2.keystore`) is stored only in the vault entry "Joker Phone activation app signing keystore". No plaintext copy exists on disk. To sign a future build, copy that password into a temporary file, run `apksigner sign --ks activation-2.keystore --ks-key-alias joker-activation --ks-pass file:<tmp>`, then delete the file. apksigner takes the store password for the key too, so do not pass `--key-pass`.

Never ship an APK signed with a different key than the one the owner already installed; Android refuses the update.
