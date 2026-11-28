# Coverage: base browsers, OS, vendors

Target: cover every product that appears often enough in real logs to be worth a catalog row.

Data source: StatCounter, October 2026, worldwide (`ww`) and Thailand (`th`). Percentages are
the highest figure across the desktop and mobile cuts for that product. UA tokens are the literal
strings clients send, taken from captured traffic and vendor documentation.

Rule for a row: one product id, one or more UA tokens, a tier.

## Snapshot

Tier 1 shipped. The counts below are the catalog today.

| Dimension         | Now | Tier 2 left | After tier 2 |
| ----------------- | --- | ----------- | ------------ |
| Browsers          | 33  | 8           | 41           |
| Operating systems | 19  | 4           | 23           |
| Device vendors    | 22  | 5           | 27           |
| In-app contexts   | 9   | 1           | 10           |

This table is **capability**: every row is implemented. The test corpora under `test/data/` pin the
behaviour that matters (see section 6); they are not a coverage score.

## 1. Browsers

### Have (33)

`360`, `android-browser`, `arc`, `brave`, `chrome`, `chrome-mobile`, `chromium`, `coc-coc`,
`duckduckgo`, `ecosia`, `edge`, `edge-legacy`, `firefox`, `firefox-mobile`, `huawei-browser`, `ie`,
`mi-browser`, `opera`, `opera-gx`, `opera-mini`, `opera-mobi`, `opera-tablet`, `pale-moon`, `puffin`,
`qq`, `safari`, `safari-mobile`, `samsung-internet`, `uc-browser`, `vivaldi`, `vivo-browser`,
`whale`, `yandex-browser`

`chrome-mobile`, `firefox-mobile` and `safari-mobile` are form-factor variants, not separate
products. A phone build carries the `Mobile` token: Chrome on Android, HarmonyOS, iOS (iPhone or iPad)
reports `chrome-mobile`, Safari on iOS reports `safari-mobile`, and the desktop and tablet builds
keep `chrome` and `safari`. Firefox on Android or iOS reports `firefox-mobile`; the
`FxiOS/` token names that build on its own.

`opera-mobi` and `opera-tablet` are the Presto-era mobile and tablet builds, reported separately from
`opera` because their token is a build code and the release sits in `Version/`.

`android-browser` is the stock Android browser: the only client that sends `Version/` on Android
with no Chrome token. Android 4.4 rebuilt it on Chromium, so those builds carry `Chrome/` and stay
`chrome-mobile`, which a modern in-app WebView also reports.

The early Chrome for Android `CrMo/` token (2012) reports `chrome-mobile`, and `HeadlessChrome`
reports `chrome` with `mode: 'headless'`, with or without a version.

These cover roughly 99% of measured traffic. The tail below is where forks, in-app WebViews and
old enterprise clients live.

### Tier 1 — shipped (12)

| id            | UA token                                         | ww % | th % | Notes                                                      |
| ------------- | ------------------------------------------------ | ---- | ---- | ---------------------------------------------------------- |
| `ie`          | `MSIE ` / `Trident/` + `rv`                      | 0.02 | 0.01 | Engine is `null`; IE 11 has no `MSIE` token                |
| `edge-legacy` | `Edge/`                                          | 0.02 | 0.01 | Engine `edgehtml`; family `null`, not `chromium`           |
| `opera-mini`  | `Opera Mini` / `OPiOS`                           | —    | —    | `presto` for the classic token, `webkit` for `OPiOS`       |
| `opera-gx`    | `OPX/` / `OPRGX/`                                | —    | —    | Chromium fork                                              |
| `360`         | `360SE` / `360EE` / `QHBrowser` / `QihooBrowser` | 0.37 | —    | Version is the Chrome build it wraps                       |
| `coc-coc`     | `coc_coc_browser`                                | 0.11 | —    | Vietnamese/Thai Chromium fork                              |
| `qq`          | `MQQBrowser` / `QQBrowser`                       | 0.15 | —    | Suppressed when `MicroMessenger` is present                |
| `pale-moon`   | `PaleMoon/`                                      | 0.05 | 2.54 | Goanna is a Gecko fork, reported as `gecko`                |
| `duckduckgo`  | `Ddg/` / `DuckDuckGo/`                           | —    | —    | iOS sends `Macintosh`, so the platform it reports is macOS |
| `whale`       | `Whale/`                                         | 0.06 | —    | Naver; Chromium fork                                       |
| `ecosia`      | `Ecosia/` / `(Ecosia android@…)`                 | 0.06 | —    | Chromium fork with a distinct token                        |
| `puffin`      | `Puffin/`                                        | 0.01 | —    | Proxy browser; engine and family are `null`                |

### Tier 2 — add (8)

| id        | UA token                       | Why later                |
| --------- | ------------------------------ | ------------------------ |
| `sogou`   | `MetaSr` / `SE 2.X`            | China-only, 0.05         |
| `baidu`   | `baidubrowser` / `BIDUBrowser` | China-only               |
| `maxthon` | `Maxthon`                      | Small but long-lived     |
| `silk`    | `Silk/`                        | Fire tablets and Fire TV |
| `aloha`   | `AlohaBrowser/`                | Privacy browsers on iOS  |
| `qwant`   | `QwantMobile/` / `QwantiOS/`   | EU privacy browser       |
| `heytap`  | `HeyTapBrowser/`               | ColorOS system browser   |
| `quark`   | `Quark/`                       | Alibaba; mostly China    |

### Skip

IE Mobile, NetFront, Konqueror, Lynx, Links, Sleipnir, Lunascape, SlimBrowser, Otter, Dooble,
Falkon, Epiphany, Midori. Either dead or below 0.01% on every cut, with no in-app presence.

### In-app contexts (separate dimension)

Context rows are not browsers. They describe the host app wrapping the WebView.

Have (9): `discord`, `facebook`, `instagram`, `line`, `messenger`, `tiktok`, `tiktok-lite`, `twitter`,
`wechat`

Known host-app metadata products are ignored for the context row that owns them. TikTok and
TikTok Lite Android WebViews report `chrome-mobile`, and Discord desktop reports `chrome`. An
unknown string with the same products still reports no browser.

| id            | UA token                                                    | Tier | Status                                                                 |
| ------------- | ----------------------------------------------------------- | ---- | ---------------------------------------------------------------------- |
| `tiktok`      | `musical_ly_*` / `tiktok*` / `trill_*` / `BytedanceWebview` | 1    | Shipped; `app_version/<semver>` wins, the token suffix is the fallback |
| `tiktok-lite` | `AppName/ultralite`                                         | 1    | Shipped; the release comes from `app_version/`                         |
| `twitter`     | `TwitterAndroid` / `Twitter for iPhone/<release>`           | 1    | Shipped                                                                |
| `discord`     | `discord/` / `Discord/`                                     | 1    | Shipped                                                                |
| `zalo`        | `Zalo`                                                      | 2    | Needs a captured string; none in the public fixture suites             |

## 2. Operating systems

### Have (19)

`android`, `blackberry`, `chromeos`, `firefox-os`, `fuchsia`, `harmonyos`, `ios`, `kaios`,
`linux`, `macos`, `openharmony`, `steamos`, `symbian`, `tizen`, `tvos`, `watchos`,
`webos`, `windows`, `windows-phone`

### Tier 1 — shipped (10)

| id              | UA token                                                         | Notes                                      |
| --------------- | ---------------------------------------------------------------- | ------------------------------------------ |
| `windows-phone` | `Windows Phone` / `XBLWP7` / `ZuneWP7` / `IEMobile`              | Beats `windows`, `android` and `ios`       |
| `blackberry`    | `BB10` / `BlackBerry` / `RIM Tablet OS`                          | —                                          |
| `symbian`       | `SymbianOS` / `Symbian` / `Series60`                             | —                                          |
| `webos`         | `webOS` / `hpwOS` / `web0S`                                      | Beats `linux`; pairs with `smart-tv`       |
| `firefox-os`    | `Firefox OS`, or mobile `rv:` + `Firefox` with no platform token | Excludes KaiOS                             |
| `steamos`       | `SteamDeck` / `Valve Steam`                                      | Beats `linux`; device type `console`       |
| `fuchsia`       | `Fuchsia`                                                        | Chromecast                                 |
| `openharmony`   | `OpenHarmony`                                                    | Beats `windows`, `android` and `harmonyos` |
| `watchos`       | `watchOS/`                                                       | Device type `wearable`                     |
| `tvos`          | `AppleTV/`                                                       | Device type `smart-tv`                     |

### Tier 2 — add (4)

`sailfish`, `ubuntu-touch`, `series40`, `windows-ce`

### Skip

Bada, Maemo, MeeGo, Roku OS, Vega OS, NetCast. Below 0.01% or single-vendor TV firmware with no
real traffic.

## 3. Device vendors

### Have (22)

`apple`, `amazon`, `asus`, `google`, `honor`, `huawei`, `infinix`, `itel`, `lg`, `meta`,
`motorola`, `nokia`, `nothing`, `oneplus`, `oppo`, `realme`, `samsung`, `sony`, `tecno`, `vivo`,
`xiaomi`, `zte`

### Tier 1 — shipped (9)

| id        | Model prefixes / tokens                     | ww % | th % |
| --------- | ------------------------------------------- | ---- | ---- |
| `infinix` | `Infinix `, `X68`, `X6`, `X5`, `X7`, `X3`   | 2.10 | 2.86 |
| `honor`   | `HONOR `, `GDI-`, `JDN-`, `BKL-`, `BVL-`    | 2.06 | 1.17 |
| `tecno`   | `TECNO `, `KC`                              | 1.61 | 0.59 |
| `nothing` | `A06`, `A05`, `A02`, `A14`, `A01`           | 0.39 | 0.06 |
| `zte`     | `ZTE `, `BLADE`                             | 0.17 | 0.41 |
| `asus`    | `ASUS`                                      | 0.04 | 0.06 |
| `nokia`   | `Nokia `, `Nokia-`, `TA-`                   | 0.10 | 0.04 |
| `lg`      | `LG-`, `LM-`                                | 0.07 | —    |
| `itel`    | `itel `, `A6`, `A5`, `A7`, `A1`, `P5`, `L6` | 0.28 | 0.03 |

### Tier 2 — add (5)

`lenovo` (`Lenovo `, `TB-`), `sharp` (`SH-`, `AQUOS`), `tcl` (`TCL `), `nubia` (`Nubia `, `NX`), `wiko` (`WIKO`)

### Skip

Alcatel, HTC, Lava, BBK, T-Mobile, Oale, Meizu, BlackBerry, Palm. Each below 0.05% on both cuts
or long discontinued.

## 4. What "done" means per row

A row is done when it is in the catalog and `npm test` passes. The catalog checks every `beats`
reference, label, Client Hints brand, and vendor model prefix, so a broken row fails the build.

A match signal uses these fields. `compileMatcher` validates the combinations when the catalog loads, so a
contradictory row throws before any string is parsed.

| Field              | Use                    | Rule                                                                                 |
| ------------------ | ---------------------- | ------------------------------------------------------------------------------------ |
| `product`          | A `Name/Version` token | Exactly one of `product` or `words`                                                  |
| `words`            | A run of words         | Exactly one of `product` or `words`                                                  |
| `productIs`        | Product value filter   | Only with `product`                                                                  |
| `skip`             | Version word offset    | Only with `words`                                                                    |
| `versionFrom`      | Version source token   | A missing source fails the signal                                                    |
| `versionPrefer`    | Preferred version      | A missing source falls back to the token; not with `versionFrom`                     |
| `with` / `without` | Presence checks        | Product or word names                                                                |
| `os`               | OS gate                | OS ids                                                                               |
| `versionOptional`  | Allow no version       | Boolean; the default for the browser, client and context catalogs                    |
| `versionRequired`  | Drop without a version | Boolean; the default for the OS, device and CPU catalogs; not with `versionOptional` |
| `fallback`         | Generic identity       | Boolean                                                                              |

Reference strings live in the corpora under `test/data/` and are checked by `test/unit/user-agents.test.ts`.
Adding one is a single entry in the matching file; the runner picks it up with no code change. Nothing
composed goes in: a string that no client sent proves nothing about a real client.

## 5. Engine ids

Current: `blink`, `edgehtml`, `gecko`, `presto`, `webkit`.

`edgehtml` and `presto` were added with the two legacy browsers. `trident` is deliberately absent:
only IE needs it, and IE reports `null` instead of a version nobody branches on.

`pale-moon` sends `Goanna/` (a Gecko fork) and reports `gecko`, because no consumer branches on
Goanna. `puffin` reports `null` for engine and family because its rendering is server-side.

Chrome, Chrome Mobile and Chromium before version 28 report `webkit`: version 28 is the first Blink
release. Other chromium-family rows use their own version scale, so the boundary does not apply to
them, and Samsung Internet 3.0 stays `blink`.

## 6. Fixture provenance

There are two sets of stored strings:

- `test/data/user-agents.json` holds this project's own captures. Every entry has a
  `src` of the form `observed:<where>@<date>`, and the test fails without it. 27 entries today.
- `test/data/<dimension>/<name>.json` (dimensions `browser`, `context`, `cpu`, `device`, `engine`, `os`) hold
  one real string per case. Each file holds only one name, such as `browser/chrome.json`
  or `os/android.json`, and strings with no name go in that dimension's `unknown.json`. 110 entries today.
- Nothing composed goes in: a made-up string proves nothing about a real client.

Every new vector under `test/data` needs a `src` with one of three prefixes and an `@YYYY-MM-DD`
date: `observed:<where>`, `vendor-doc:<url>`, or `corpus:<name>`. `user-agents.json` is stricter
and accepts only `observed:`.

The 110 per-dimension entries above predate that rule. `test/unit/user-agents.test.ts` holds their
sorted ids as a snapshot, so the unproven set can only shrink: adding a vector without a `src`
fails the test. A composed string belongs in `test/unit`, not in `test/data`.

## 7. Post-resolution overrides

Some behavior is deliberate and easy to miss. This table indexes the exceptions to the plain matcher
path, whether the exception lives in code or in a catalog field.

| Exception                            | Function                                  | Condition                                                                                                                                                         |
| ------------------------------------ | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unaccounted-product fallback drop    | `resolveBrowser`, `hasUnaccountedProduct` | The picked browser is a fallback row and the string carries a top-level product that no browser row, context row, or `NEUTRAL_PRODUCTS` entry names.              |
| Context `ignores`                    | `contextIgnores`                          | A context row lists the products its host app adds, so the drop above skips them.                                                                                 |
| Old WebView mode                     | `isWebViewUserAgent`                      | A `wv` part is present, or `Version/4.0` appears before the first `Chrome/` product.                                                                              |
| Blink epoch                          | `resolveBrowser`                          | The picked id is `chrome`, `chrome-mobile`, or `chromium` and its version is below `CHROME_BLINK_EPOCH` (28), so the engine becomes `webkit`.                     |
| Frozen iOS version                   | `unfrozenIOSVersion`                      | The platform version is 18 or 19 and a top-level `Version/` reports 26 or later, so the `Version/` value replaces it.                                             |
| CPU hint compatibility               | `resolveCPU`                              | The hint names the same architecture without a bitness, or it names `arm` or `x86` while the User-Agent names `arm64` or `x86_64`, so the User-Agent value stays. |
| Lone bitness                         | `resolveCPU`                              | Client Hints report a bitness without an architecture, so the field is ignored.                                                                                   |
| LIFF and PWA overlay                 | `resolveContext`                          | Runtime evidence reports `liffInClient`, or `standalonePWA` with no matched context, so the context is replaced.                                                  |
| iPad from a Macintosh string         | `resolve`                                 | Runtime evidence reports `touchMac` and the User-Agent reads `macos`, so the result becomes `ios` with an `iPad` tablet.                                          |
| Windows version scale (catalog data) | `scaleVersion`                            | An OS row carries a `scale` table or hint function, and the reported version is rewritten through it.                                                             |

Try a catalog row field first. If code is required, add one named function with a test and a row in
this table.

`detect()` can fill a field from the User-Agent, Client Hints, or runtime evidence. The `UAInfo` shape
does not name the source. This table and the known limits below list the cases where the source changes
the answer, such as the iPad recovery and the hint merge.

## 8. Known limits

- DuckDuckGo on iOS claims `Macintosh`, so the platform reads `macos` and the engine `blink`: that
  is what the string says, and an app-to-OS guess table would be a lie.
- `symbian`, `blackberry` and `webos` report `device.type: null` when the string names no
  form-factor marker. Guessing `mobile` from the OS alone would misclassify tablets.
- Vendor rows match model-code prefixes, so an unknown prefix from a known brand reports
  `device.vendor: null` rather than a guess.
- Oppo and OnePlus share the `CPH` model prefix, and their tablets share `OPD`. The OnePlus row
  lists its known `CPH` and `OPD` codes in full. An unlisted `CPH` code falls through to the Oppo
  prefix, and an unlisted `OPD` code reports no vendor. Add OnePlus codes to that row when a
  capture or a public model listing proves them.
- A phone string that omits every `Mobile` token (Samsung Internet on `Pixel 8 Pro`) reports
  `device.type: 'tablet'`: Android without a form-factor marker is the documented tablet shape.
  Fixing it needs a per-browser override, which would guess for tablets too.
- The model inside an in-app parenthetical is not scanned. Instagram sends
  `... Android (37/17; ...; samsung; SM-S948B; ...)`, but model extraction reads only the comment
  group that carries the OS token, so `device.vendor` and `model` stay `null`.
- An iPad in desktop mode sends a Macintosh User-Agent, so `parse()` follows the string and reports
  a Mac. `detect()` recovers it from the runtime: a Mac-like platform that reports more than one
  touch point is an iPad, and a real Mac reports zero.
- `Version/` plus a Chrome token on Android is not separable from a modern in-app WebView. The
  Facebook capture sends the same tokens as an Android 4.4 stock browser, so both stay
  `chrome-mobile`; only a `Version/` token with no Chrome token is `android-browser`.
