# LobbyLens V0

LobbyLens is a browser based parcel intake pilot for a condominium concierge desk. It reads shipping labels with Tesseract.js on the device, applies deterministic courier, field extraction and resident matching rules, then asks the concierge to confirm each registration. It has no backend, authentication or real notifications.

## Run locally

Requires Node.js 22 or newer and npm.

```sh
npm install
npm run dev
```

Open `http://localhost:5176/`. The first OCR run needs network access to download Tesseract's English model and engine files. The browser may cache them for later runs. Subsequent scans in the same intake session reuse a single worker. `npm run build` creates a static site in `dist/`.

## Architecture

- `src/pages`: dashboard, scanning, parcel register, directory, courier rules, OCR Lab and settings.
- `src/services/ocr`: lazy Tesseract worker, progress, timings, cancellation and text regions.
- `src/services/imageProcessing`: Canvas resize, crop, rotation, grayscale, contrast and thresholding.
- `src/services/courierClassification`, `fieldExtraction`, `residentMatching`: deterministic logic independent of React.
- `src/services/storage`: IndexedDB records, configuration and test history.
- `src/components/ParcelConfirmation`: shared extraction review, resident confirmation and parcel registration for browser and Apple OCR.
- `src/config`: app name, demonstration building and default courier rules.
- `src/data`: fictional residents and dynamically rendered synthetic label images.
- `src/tests/fixtures`: raw OCR text fixtures for rule tests; the scan UI never substitutes these for OCR output.

The pilot includes 50 fictional residents across 30 demonstration units, plus Venkata Aathee in unit 11. Demonstration emails use the reserved `example.com` domain. Synthetic labels are marked as test images and are processed by the same OCR engine as uploaded images.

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

Choose a synthetic label, upload a file, use the native photo input, or open the live camera preview. After capture, drag the crop handles around the label or move the selected area to remove unnecessary edges. Pinch with two fingers or use the Zoom control for 1× to 4× zoom, and drag to pan. At zoom, only the portion of the selected area visible in the crop window goes to OCR. The crop percentages and Reset crop button provide precise control. Review rotation and image size, then process the highlighted area. Check the extracted fields and match evidence; a verified resident is preselected for review before registration. Potential duplicate tracking numbers need an additional acknowledgment. The parcel then appears in the register and dashboard. Notifications are only simulated.

The phone's native **Use Photo** confirmation occurs inside its camera screen. If that camera offers pinch zoom, zoom before taking the photo; LobbyLens receives only the captured frame. The browser receives the image after confirmation, so the app's crop and zoom controls appear afterward. The **Open live camera** path frames the shot inside the app when browser camera access is available.

On the image review screen, choose the longest edge for the OCR image from 600 to 3000 pixels. The screen shows the estimated resized dimensions before processing. This choice applies to the current scan and resets to the Settings default for the next parcel. Smaller images are not enlarged.

The OCR Lab displays original and preprocessed images, raw text, bounding boxes, timings, rule scores, fields and match evidence. Editing OCR text reruns deterministic analysis without another recognition pass. Its history stores results and dimensions, never the image. Expected values can be entered for field level comparisons.

Courier rules are editable in the Courier Rules screen and are persisted in IndexedDB. Each rule is a word boundary keyword or a constrained regex with a weight and enable flag. The regex validator deliberately excludes unbounded quantifiers, groups and lookarounds to avoid slow expressions. Rules and local data can be imported or exported. Rule scores are heuristic, not probabilities. OCR confidence is not resident match confidence.

The default Amazon Logistics configuration uses a three-line recipient block: line 1 is the resident name, line 2 is the unit and building address, and line 3 is the postal code and city. The line positions and courier header markers can be edited in Courier Rules. The generic extractor remains available when the configured block cannot be located.

## Static deployment

The [GitHub Pages workflow](.github/workflows/deploy.yml) runs tests, builds the site and deploys `dist/` on every push to `main`, or on a manual run. In the repository's **Settings → Pages**, select **GitHub Actions** as the build source before the first deployment. The workflow uses the Pages base path reported by GitHub, so it works whether GitHub publishes this repository at the organization domain root or under a repository path. Use the deployed Apple OCR page's displayed return URL in the iOS shortcut.

To deploy elsewhere, run `npm run build`, then serve `dist/` with a static host that serves directory index files. The build includes `dist/scan/apple-ocr/index.html`, so direct navigation and refresh on `/scan/apple-ocr` work without an application server. Use HTTPS for camera, clipboard and service worker access on mobile. On a production HTTPS origin, the service worker pre-caches the Apple page and its static import graph; later visits reuse cached hashed assets. HTML is checked against the network first so deployments can update. The local Wi-Fi HTTP link cannot use the service worker. No backend routes or runtime environment variables are required. The English OCR model is fetched on first browser OCR use, so allow the model download path in the browser's network policy. Images are processed locally; no label image is sent to an OCR service.

## Storage and privacy

Residents, courier rules, settings, parcel records and OCR test history live in IndexedDB on the current browser and device. Original label images are discarded after registration unless image retention is turned on in Settings. JSON exports omit retained image blobs. Browser cache or storage clearing can remove local data. Export local data before clearing it. No real email or SMS is sent.

## Validation

```sh
npm run typecheck
npm test
npm run build
```

The automated tests cover classification, ambiguity, unknown couriers, extraction formats, sender and recipient separation, matching conflicts, name normalization, duplicate detection and configuration validation.

### Manual mobile procedure

On both iOS Safari and Android Chrome, open the HTTPS deployment and:

1. Confirm that all seven sections fit without horizontal page overflow at phone width.
2. Use rear camera capture, file upload and live preview where supported. Deny camera permission once and verify upload still works.
3. Process a clean label, inspect the raw OCR text, correct a field, select the resident and register.
4. Scan a second parcel in the same session and compare the initialization time in OCR Lab.
5. Test a missing unit, a wrong building address and an ambiguous recipient; confirm none register automatically.
6. Refresh, verify the register persists, mark a parcel collected, export data, and run 50 consecutive scans while monitoring memory and crashes.

Physical iOS and Android devices have **not** been tested in this workspace. The 50 scan stability target and the warm OCR time target require measurement on representative devices.

## Known limitations and troubleshooting

This is a V0 pilot. Barcode decoding, visual layout template editing, real notifications, authentication, cloud sync and production privacy controls are deferred. Rule patterns are illustrative and will need extension for real courier labels. Poor lighting, skew, label damage, handwriting and unrecognized formats can require manual correction. Browser support and memory limits vary, especially on mobile.

If OCR initialization fails, check network access for the first English model download, then use **Settings → Reset OCR worker** and retry. If camera access fails, use the native capture input or upload, and check that the page is served from HTTPS or localhost. If saving fails, check browser storage availability; private browsing may limit IndexedDB. No app can guarantee mobile browsers will never crash.
