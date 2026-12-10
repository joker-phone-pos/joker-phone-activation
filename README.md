# الجوكر فون — التفعيل (Joker Phone Activation)

برنامج لوحة المالك: الحسابات والأجهزة والتراخيص. مش فيه أي شاشات بيع أو مخزن أو تقارير.

A standalone owner-only activation app for the Joker Phone POS. One self-contained HTML file, Arabic RTL, no external dependencies, talking to the same Firebase project (`joker-phone`) as the POS over the REST API.

## What it reads and writes

One document per customer account: `shops/<uid>`.

| field | meaning |
| --- | --- |
| `shopName`, `username` | shop display name and the login name |
| `status` | `pending` (trial or waiting), `active`, `blocked` |
| `devices` | array of `devId\|platform\|YYYY-MM-DD\|screen` strings |
| `unlimited` | no device cap |
| `extraDevices` | paid device slots on top of the 2 included |
| `createdAt`, `trialEndsAt`, `expiresAt`, `activatedAt` | Firestore timestamps |
| `lastSeen` | last server contact (ISO string), **not** a sign-in log |

Rules the app follows, same as the POS: 2 devices per account, each extra device 200 EGP/year, 7-day trial, renewal warning at 14 days, and the owner account is never capped.

## Access

Owner uid only: `rtn8S0mqujQia4nYvtSHCLxEJGE2`. Any other account is refused right after sign-in, before any data is requested. Sign-in is by username (`eljoker`) or phone number; the username maps to `<username>@joker-phone.app`.

## Build

```bash
python3 tools/build.py      # src/* + assets/* -> dist/index.html
```

The single file `dist/index.html` is the app. The Android APK wraps it in a WebView; the Windows build wraps it in Electron.

## Test

```bash
node tools/mockfb.mjs &     # fake Firebase on 127.0.0.1:8787 with seeded accounts
node tools/drive.mjs        # drives the five screens at 390x844, screenshots into shots/
MOCK_EMPTY=1 node tools/mockfb.mjs & node tools/drive-empty.mjs   # empty-state check
```

The mock implements the same REST shapes the real project returns (identity toolkit, token refresh, Firestore list with paging, patch with update mask, delete), so the app runs unmodified against it.

## Notes

- Timestamps are shown as date **and** time in `Africa/Cairo` (`ar-EG` with Latin digits). Device registration dates are stored as plain dates by the POS, so they are shown as a date and labelled as such.
- There is no sign-in history in the data model today; the app shows last server contact and says so.
- Pending device requests (POS 1.25) are not wired yet: `deviceRequests()` in `src/app.js` is the single adapter point.
