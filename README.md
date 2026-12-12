# LobbyLens V0

LobbyLens is a parcel intake pilot for a condominium concierge desk. The active scan flow uses an iPhone Apple Shortcut to read shipping labels, then applies deterministic courier, field extraction and resident matching rules in the web app. It asks the concierge to confirm each registration. It has no backend, authentication or real notifications.

## Run locally

Requires Node.js 22 or newer and npm.

```sh
npm install
npm run dev
```

Open `http://localhost:5176/`. Apple OCR runs in the installed iPhone Shortcut and returns raw text to the hosted Apple OCR page. `npm run build` creates a static site in `dist/`.

## Architecture

- `src/pages`: dashboard, Apple OCR scan entry, parcel register, directory, courier rules and settings. `ScanBrowserOCR.tsx` and `OCRLab.tsx` retain the disabled browser OCR interfaces.
- `src/services/ocr` and `src/services/imageProcessing`: retained browser OCR implementation, disconnected from the active app and excluded from the production bundle.
- `src/services/courierClassification`, `fieldExtraction`, `residentMatching`: deterministic logic independent of React.
- `src/services/storage`: IndexedDB records, configuration and test history.
- `src/components/ParcelConfirmation`: shared extraction review, resident confirmation and parcel registration for browser and Apple OCR.
- `src/config`: app name, demonstration building and default courier rules.
- `src/data`: fictional residents and demonstration label data.
- `src/tests/fixtures`: raw OCR text fixtures for deterministic rule tests.

The pilot includes 50 fictional residents across 30 demonstration units, plus Venkata Aathee in unit 11. Demonstration emails use the reserved `example.com` domain. Synthetic label rendering remains in the disabled browser OCR source for future testing.

## Apple Shortcuts OCR

On iPhone, **Scan Parcel → Scan with Apple OCR** opens the installed `Scan Parcel` shortcut using `shortcuts://run-shortcut?name=Scan%20Parcel`. Configure that shortcut to photograph the label and extract its text with Apple OCR. The shortcut itself is configured in the Shortcuts app; this repository does not install it.

To return the text automatically, replace the shortcut's final bare **Open URLs** address with these actions after text recognition:

1. **URL Encode** with the recognized text as input.
2. **Text** containing `https://lobbylens.github.io/scan/apple-ocr/#ocr=` followed immediately by the **URL Encoded Text** magic variable.
3. **Open URLs** using that Text result. Keep **Copy to Clipboard** before these actions if you want a backup.

Opening only `https://lobbylens.github.io/scan/apple-ocr` does not pass any label text to the web app. With the fragment link, LobbyLens removes the fragment from the address bar and runs extraction on arrival; no **Paste & Extract** tap is needed. The URL fragment is not sent in the HTTP request, but the full link may briefly appear in Safari history or Shortcuts. Review the fields before registering. **Scan Next Parcel** relaunches the shortcut. Apple Shortcuts supplies raw text only, so this flow shows no OCR confidence, bounding boxes or image preview. Parcel records store `ocrSource: "apple-shortcuts"`.

**Paste & Extract** remains a fallback for shortcuts that only copy text. Safari may show its own **Paste** prompt or block clipboard access. If it does, tap the text box and use the iPhone's **Paste** command; that paste triggers extraction. If needed, tap **Extract typed text**. Clipboard access requires a secure context (HTTPS or localhost), so the local Wi-Fi `http://192.168...:5176` address cannot use automatic clipboard reading. Both paths use the same deterministic courier, field, building-address and resident rules as browser OCR. Use a trusted HTTPS deployment for real labels; the local HTTP link is for testing.

The Apple OCR URL has its own JavaScript entry and does not import camera capture, image preprocessing, OCR Lab, dashboard or Tesseract.js. The main app lazy-loads its other pages. The Apple page renders **Paste & Extract** while local IndexedDB data opens, and it reads the clipboard only after a tap. It keeps the current draft in session storage, flushes it when Safari hides the page, and checks for new Shortcut text on `visibilitychange` and `pageshow` without reloading data or the UI. Console logs prefixed `[LobbyLens Apple OCR]` report initialization, clipboard, classification, field extraction and resident matching timings without logging label text. `npm run build` checks the Apple entry's import graph and prints its initial JavaScript size.

## Workflow

From the dashboard, **Scan Parcel** launches the `Scan Parcel` iPhone Shortcut directly. The shortcut photographs the label, recognizes its text and opens `/scan/apple-ocr/` with the encoded text in the URL fragment. LobbyLens immediately extracts the fields, validates the building and matches a resident. Review or correct the result before registration. Potential duplicate tracking numbers require an additional acknowledgment. The parcel then appears in the register and dashboard. Notifications are only simulated.

The browser Tesseract scan page and OCR Lab are temporarily disconnected. Their source remains in `ScanBrowserOCR.tsx`, `OCRLab.tsx`, `src/services/ocr` and `src/services/imageProcessing` for a later restore. The production bundle check rejects these modules if they become reachable.

Courier rules are editable in the Courier Rules screen and are persisted in IndexedDB. Each rule is a word boundary keyword or a constrained regex with a weight and enable flag. The regex validator deliberately excludes unbounded quantifiers, groups and lookarounds to avoid slow expressions. Rules and local data can be imported or exported. Rule scores are heuristic, not probabilities. OCR confidence is not resident match confidence.

The default Amazon Logistics configuration uses a three-line recipient block: line 1 is the resident name, line 2 is the unit and building address, and line 3 is the postal code and city. The line positions and courier header markers can be edited in Courier Rules. The generic extractor remains available when the configured block cannot be located.

## Static deployment

The [GitHub Pages workflow](.github/workflows/deploy.yml) runs tests, builds the site and deploys `dist/` on every push to `main`, or on a manual run. In the repository's **Settings → Pages**, select **GitHub Actions** as the build source before the first deployment. The workflow uses the Pages base path reported by GitHub, so it works whether GitHub publishes this repository at the organization domain root or under a repository path. Use the deployed Apple OCR page's displayed return URL in the iOS shortcut.

To deploy elsewhere, run `npm run build`, then serve `dist/` with a static host that serves directory index files. The build includes `dist/scan/apple-ocr/index.html`, so direct navigation and refresh on `/scan/apple-ocr` work without an application server. Use HTTPS for clipboard and service worker access on mobile. On a production HTTPS origin, the service worker pre-caches the Apple page and its static import graph; later visits reuse cached hashed assets. HTML is checked against the network first so deployments can update. The local Wi-Fi HTTP link cannot use the service worker. No backend routes or runtime environment variables are required. Apple's image recognition runs inside the iPhone Shortcut; the web app receives only its text.

## Storage and privacy

Residents, courier rules, settings and parcel records live in IndexedDB on the current browser and device. Older browser OCR test history remains in storage and exports, but the OCR Lab is disabled. The Apple OCR flow does not receive label images. Browser cache or storage clearing can remove local data. Export local data before clearing it. No real email or SMS is sent.

The dashboard's appearance controls offer Inter, Bpmf Huninn, Sarala, Ysabeau Office, SN Pro, Google Sans, Open Sans, Noto Sans, Lato, DM Sans, Rubik and Outfit, plus navy, teal, gold and coral primary colors. The selection is saved in local storage on this device and applies to both app routes. Font files are hosted in `public/fonts`, with their OFL licenses in `public/fonts/licenses`. Only the chosen font is requested by the browser; the service worker caches it for later visits.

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
2. Photograph a label in the Shortcut and confirm the Apple OCR page extracts its returned text automatically.
3. Inspect the extracted fields, correct one, select the resident and register.
4. Scan a second parcel, then test a missing unit, a wrong building address and an ambiguous recipient; confirm none register automatically.
5. Refresh, verify the register persists, mark a parcel collected, export data, and run repeated scans while monitoring memory and crashes.

Physical iOS devices have **not** been tested in this workspace. Repeated scan stability requires measurement on representative devices.

## Known limitations and troubleshooting

This is a V0 pilot. Barcode decoding, visual layout template editing, real notifications, authentication, cloud sync and production privacy controls are deferred. Rule patterns are illustrative and will need extension for real courier labels. Poor lighting, skew, label damage, handwriting and unrecognized formats can require manual correction. Browser support and memory limits vary, especially on mobile.

If OCR initialization fails, check network access for the first English model download, then use **Settings → Reset OCR worker** and retry. If camera access fails, use the native capture input or upload, and check that the page is served from HTTPS or localhost. If saving fails, check browser storage availability; private browsing may limit IndexedDB. No app can guarantee mobile browsers will never crash.
