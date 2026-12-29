# LobbyLens V0

LobbyLens is a parcel intake pilot for a condominium concierge desk. The active scan flow uses an iPhone Apple Shortcut to read shipping labels, then applies deterministic courier, field extraction and resident matching rules in the web app. It asks the concierge to confirm each registration. It has no backend, authentication or real notifications.

## Run locally

Requires Node.js 22 or newer and npm.

```sh
npm install
npm run dev
```

Open `http://localhost:5176/`. Apple OCR runs in the installed iPhone Shortcut and returns raw text to the app's `/scan/apple-ocr` route. `npm run build` creates a static site in `dist/`.

## Architecture

- `src/pages`: dashboard, Apple OCR scan flow, parcel register, directory, courier rules and settings. `ScanBrowserOCR.tsx` and `OCRLab.tsx` retain the disabled browser OCR interfaces.
- `src/services/ocr` and `src/services/imageProcessing`: retained browser OCR implementation, disconnected from the active app and excluded from the production bundle.
- `src/services/courierClassification`, `fieldExtraction`, `residentMatching`: deterministic logic independent of React.
- `src/services/storage`: IndexedDB records, configuration and test history.
- `src/components/ParcelConfirmation`: shared extraction review, resident confirmation and parcel registration for browser and Apple OCR.
- `src/config`: app name, building address and default courier rules.
- `src/data`: the supplied resident roster and disabled demonstration label data.
- `src/tests/fixtures`: raw OCR text fixtures for deterministic rule tests.

The default resident directory is empty. The default display name is **1 Yonge Street**; the configured label-matching address remains **525 Adelaide St W, Toronto ON M5V 0N7** until changed in Settings. Existing custom building names are preserved. Synthetic label rendering remains in the disabled browser OCR source for future testing.

## Apple Shortcuts OCR

On iPhone, **Scan Parcel → Scan with Apple OCR** opens the installed `LobbyLens` shortcut using `shortcuts://run-shortcut?name=LobbyLens`. Rename the shortcut to **LobbyLens** in the Shortcuts app, and configure it to photograph the label and extract its text with Apple OCR. This repository does not install it.

To return the text automatically, replace the shortcut's final bare **Open URLs** address with these actions after text recognition:

1. **URL Encode** with the recognized text as input.
2. **Text** containing `https://lobbylens.github.io/scan/apple-ocr/#ocr=` followed immediately by the **URL Encoded Text** magic variable.
3. **Open URLs** using that Text result. Keep **Copy to Clipboard** before these actions if you want a backup.

Opening only `https://lobbylens.github.io/scan/apple-ocr` does not pass any label text to the web app. With the fragment link, LobbyLens removes the fragment from the address bar and runs extraction on arrival; no **Paste & Extract** tap is needed. The URL fragment is not sent in the HTTP request, but the full link may briefly appear in Safari history or Shortcuts. The return route uses the same sidebar and header as the dashboard, and **Cancel** goes back to the dashboard. **Scan Next Parcel** relaunches the shortcut. Apple Shortcuts supplies raw text only, so this flow shows no OCR confidence, bounding boxes or image preview. Parcel records store `ocrSource: "apple-shortcuts"`.

**Paste & Extract** remains a fallback for shortcuts that only copy text. Safari may show its own **Paste** prompt or block clipboard access. If it does, tap the text box and use the iPhone's **Paste** command; that paste triggers extraction. If needed, tap **Extract typed text**. Clipboard access requires a secure context (HTTPS or localhost), so the local Wi-Fi `http://192.168...:5176` address cannot use automatic clipboard reading. Both paths use the same deterministic courier, field, building-address and resident rules as browser OCR. Use a trusted HTTPS deployment for real labels; the local HTTP link is for testing.

The Apple OCR URL has its own JavaScript entry for direct navigation but renders inside the main app shell. Dashboard and other management pages remain lazy, and the Apple route does not load camera capture, image preprocessing, OCR Lab or Tesseract.js. **Paste & Extract** is available while local IndexedDB data opens, and it reads the clipboard only after a tap. The current draft is kept in session storage, flushed when Safari hides the page, and checked for new Shortcut text on `visibilitychange` and `pageshow` without reloading data or the UI. Console logs prefixed `[LobbyLens Apple OCR]` report initialization, clipboard, classification, field extraction and resident matching timings without logging label text. `npm run build` checks the Apple entry's static import graph and prints its initial JavaScript size.

## Workflow

From the dashboard, **Scan Parcel** launches the `LobbyLens` iPhone Shortcut directly. Shortcut setup is expanded on first use and can be collapsed or reopened from the dashboard. The shortcut photographs the label, recognizes its text, and returns to the HTTPS Apple OCR route with the encoded text in the URL fragment. Extraction starts automatically. LobbyLens validates the building and matches a resident, then scrolls to Resident match. A single search field lets you choose a resident by name or unit. The courier dropdown appears in the main review card, with Unknown courier and Other choices. **View OCR text** and **View extracted details** reveal supporting sections below it. Storage is selected from the labels configured in Settings or a typed **Other** location. Notes appear only when requested. Potential duplicate tracking numbers require an additional acknowledgment. The parcel then appears in the register and dashboard. Notifications are only simulated.

The parcel register also has **Add parcel** for manual entry. Select an active resident or enter a recipient name and unit, then choose a courier, received time and storage location; tracking and notes are optional. Manual records have `ocrSource: "manual"` and use the same local parcel register.

The browser Tesseract scan page and OCR Lab are temporarily disconnected. Their source remains in `ScanBrowserOCR.tsx`, `OCRLab.tsx`, `src/services/ocr` and `src/services/imageProcessing` for a later restore. The production bundle check rejects these modules if they become reachable.

Courier rules are editable in the Courier Rules screen and are persisted in IndexedDB. Each rule is a word boundary keyword or a constrained regex with a weight and enable flag. The regex validator deliberately excludes unbounded quantifiers, groups and lookarounds to avoid slow expressions. Rules and local data can be imported or exported. Rule scores are heuristic, not probabilities. OCR confidence is not resident match confidence.

The default Amazon Logistics configuration uses a three-line recipient block: line 1 is the resident name, line 2 is the unit and building address, and line 3 is the postal code and city. The line positions and courier header markers can be edited in Courier Rules. The generic extractor remains available when the configured block cannot be located.

## Static deployment

The [GitHub Pages workflow](.github/workflows/deploy.yml) runs tests, builds the site and deploys `dist/` on every push to `main`, or on a manual run. In the repository's **Settings → Pages**, select **GitHub Actions** as the build source before the first deployment. The workflow uses the Pages base path reported by GitHub, so it works whether GitHub publishes this repository at the organization domain root or under a repository path. Use the deployed Apple OCR page's displayed return URL in the iOS shortcut.

To deploy elsewhere, run `npm run build`, then serve `dist/` with a static host that serves directory index files. The build includes `dist/scan/apple-ocr/index.html`, so direct navigation and refresh on `/scan/apple-ocr` work without an application server. Use HTTPS for clipboard access on mobile. The site no longer registers an offline worker or advertises PWA installation. `sw.js` remains only as a retirement update for devices that installed an older worker; the website also unregisters that worker and clears only its static caches when opened. Browser parcel data is not cleared. No backend routes or runtime environment variables are required. Apple's image recognition runs inside the iPhone Shortcut; the web app receives only its text.

If you used the installed Home Screen app, open LobbyLens in Safari at `https://lobbylens.github.io/`. The installed app may have separate browser storage, so export its data from Settings and import it into Safari if your directory or parcels appear empty. You can then remove the old Home Screen icon. Change the shortcut's final Open URLs action from `webapp://...` to the HTTPS URL with the encoded text as described above.

## Storage and privacy

Residents, courier rules, settings and parcel records live in IndexedDB on the current browser and device. Older browser OCR test history remains in storage and exports, but the OCR Lab is disabled. The Apple OCR flow does not receive label images. Browser cache or storage clearing can remove local data. Export local data before clearing it. No real email or SMS is sent.

Both routes use self-hosted Radio Canada and a fixed navy (`#1E3A5F`) primary color. The sidebar brand uses Lucide's PackageSearch icon.

## Validation

```sh
npm run typecheck
npm test
npm run build
```

The automated tests cover classification, ambiguity, unknown couriers, extraction formats, sender and recipient separation, matching conflicts, name normalization, duplicate detection and configuration validation.

### Manual mobile procedure

On iPhone, open the HTTPS deployment and:

1. Confirm the dashboard **Scan Parcel** button launches the installed Shortcut directly.
2. Photograph a label in the Shortcut and confirm the LobbyLens scan view extracts its returned text automatically.
3. Check the resident match, open the extracted details if a correction is needed, select a storage tile and register.
4. Scan a second parcel, then test a missing unit, a wrong building address and an ambiguous recipient; confirm none register automatically.
5. Refresh, verify the register persists, mark a parcel collected, export data, and run repeated scans while monitoring memory and crashes.

Physical iOS devices have **not** been tested in this workspace. Repeated scan stability requires measurement on representative devices.

## Known limitations and troubleshooting

This is a V0 pilot. Barcode decoding, visual layout template editing, real notifications, authentication, cloud sync and production privacy controls are deferred. Rule patterns are illustrative and will need extension for real courier labels. Poor lighting, skew, label damage, handwriting and unrecognized formats can require manual correction. Browser support and memory limits vary, especially on mobile.

If the Shortcut returns without text, check its final URL and **Recognized Text** variable, then use **Paste & Extract** or the manual text field. If saving fails, check browser storage availability; private browsing may limit IndexedDB. No app can guarantee mobile browsers will never crash.
