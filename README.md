# ua-inspect

[![npm version](https://img.shields.io/npm/v/ua-inspect.svg)](https://www.npmjs.com/package/ua-inspect)
[![CI](https://github.com/petechatchawan/ua-inspect/actions/workflows/ci.yml/badge.svg)](https://github.com/petechatchawan/ua-inspect/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/ua-inspect.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-ready-blue.svg)](https://www.typescriptlang.org/)

**ua-inspect** is a zero-dependency TypeScript User-Agent parser with browser, operating-system, device, bot/client, WebView, in-app context, and User-Agent Client Hints support.

```ts
import { parse, is, isBot } from 'ua-inspect';

const info = parse(userAgent);

if (is(info, { browser: 'chrome-mobile', os: 'android', device: 'mobile' })) {
  info.browser.name; // narrowed to 'chrome-mobile'
}
if (isBot(info)) return new Response(null, { status: 403 });
```

Every snippet assumes its surrounding variables, such as `userAgent`, are already in scope. The compile-checked versions of the main examples live in [docs/examples](https://github.com/petechatchawan/ua-inspect/tree/master/docs/examples).

## Contents

- [Installation](#installation)
- [Quickstart](#quickstart)
- [Entry points](#entry-points)
- [Result model](#result-model)
- [Queries](#queries)
- [Query cookbook](#query-cookbook)
- [Common mistakes](#common-mistakes)
- [LINE and LIFF](#line-and-liif)
- [Client Hints merge behavior](#client-hints-merge-behavior)
- [What a User-Agent cannot tell you](#what-a-user-agent-cannot-tell-you)
- [Troubleshooting](#troubleshooting)
- [CommonJS](#commonjs)
- [Real-world usage](#real-world-usage)
- [Framework recipes](#framework-recipes)
- [Adding a browser, bot, vendor or app](#adding-a-browser-bot-vendor-or-app)
- [For AI assistants](#for-ai-assistants)
- [Trust boundary](#trust-boundary)
- [License](#license)

## Installation

```bash
npm install ua-inspect
```

Node.js 18 or newer is required for server-side usage. TypeScript declarations, ESM, and CommonJS exports are included.

## Quickstart

```ts
import { atLeast, is, isBot, labels, parse } from 'ua-inspect';

const info = parse(userAgent);

// Any Chromium browser on a handheld device.
if (is(info, { family: 'chromium', device: ['mobile', 'tablet'] })) {
  // ...
}

// Crawlers, AI crawlers, and unclassified bots.
if (isBot(info)) {
  // ...
}

// A version floor. `atLeast` is null-safe.
if (info.browser.name && atLeast(info.browser.version, '130')) {
  labels.browser[info.browser.name]; // 'Google Chrome'
}
```

- Use `parse()` for a string, `parseRequest()` for a request with Client Hints, and `detect()` in a browser.
- Every field is `null` when the evidence does not name it.
- The root entry exports `parse`, `is`, `atLeast`, the device predicates, and `labels`.

## Entry points

| Use case                          | Import               | Main API                                                                                 |
| --------------------------------- | -------------------- | ---------------------------------------------------------------------------------------- |
| Pure parsing and queries          | `ua-inspect`         | `parse()`, `is()`, `atLeast()`, `isBot()`, `describe()`, `label()`, predicates, `labels` |
| Queries only (smallest bundle)    | `ua-inspect/check`   | `is()`, `isBot()`, `isMobile()`, `isTablet()`, `isDesktop()`, `isIPad()`                 |
| HTTP request + Client Hints       | `ua-inspect/server`  | `parseRequest()`                                                                         |
| Current browser + runtime signals | `ua-inspect/browser` | `detect()`                                                                               |
| Display names only                | `ua-inspect/labels`  | `labels`                                                                                 |

The root entry re-exports the query helpers and `labels`. Use the subpaths when you need only one part and want the smallest bundle.

### Pure parser

```ts
import { parse } from 'ua-inspect';

const info = parse(userAgent);

info.browser.name;     // 'chrome'
info.browser.version;  // { full: '130.0.6723.92', major: 130, minor: 0, patch: 6723 }
info.os.name;          // 'android'
info.device;           // { type: 'mobile', vendor: 'samsung', model: 'SM-S928B' }
```

`parse()` is synchronous, deterministic, and does not access browser globals, HTTP headers, cookies, storage, or the network. It accepts `string`, `null` and `undefined` and never throws. Detection reads at most the first 1,024 characters, so oversized input cannot slow it down. `info.ua` still holds the full string.

### Server requests

```ts
import { parseRequest } from 'ua-inspect/server';

const info = parseRequest(request);
```

`parseRequest()` accepts a Request-like object, a `Headers`-like object, or a plain header record. A null or non-object input returns the empty result; TypeScript rejects those values.

```ts
const info = parseRequest({
  'user-agent': userAgent,
  'sec-ch-ua': '"Chromium";v="150", "Google Chrome";v="150"',
  'sec-ch-ua-mobile': '?1',
  'sec-ch-ua-platform': '"Android"',
});
```

It consumes the supported `Sec-CH-UA-*` headers that are already present. It does **not** emit or manage `Accept-CH`, `Critical-CH`, `Permissions-Policy`, caching headers, or framework response behavior. Client Hints headers are read up to 1,024 characters. The User-Agent is echoed in full in `info.ua`, while detection reads its first 1,024 characters.

### Current browser

```ts
import { detect } from 'ua-inspect/browser';

const info = await detect();
```

By default, `detect()` uses the User-Agent plus the available low-entropy Client Hints. It does not request high-entropy hints. For diagnostics that need more detail:

```ts
const info = await detect({ highEntropy: true });
```

The high-entropy opt-in requests exactly `architecture`, `bitness`, `fullVersionList`, `model` and `platformVersion`.

`detect()` also reads `platform` and `maxTouchPoints`. Safari sends no Client Hints, so this is the only way to spot an iPad in desktop mode, which sends a Macintosh User-Agent. A Mac reports no touch points, so a desktop Mac is never turned into an iPad.

`detect()` can fill a field from the User-Agent, Client Hints, or runtime evidence. The result does not name the source. The post-resolution overrides and known limits in [docs/coverage.md](https://github.com/petechatchawan/ua-inspect/blob/master/docs/coverage.md) list the cases that change the answer.

`detect()` throws outside a browser window or worker. This includes Node.js 21 and later, which define `navigator`. Use `parse()` or `parseRequest()` during SSR or other non-browser execution.

## Result model

`parse()`, `parseRequest()`, and `detect()` all return the same fixed-shape `UAInfo` object:

```ts
interface UAInfo {
  ua: string;
  browser: BrowserInfo;
  engine: EngineInfo;
  os: OSInfo;
  device: DeviceInfo;
  cpu: CPUInfo;
  client: ClientInfo;
  context: ContextInfo;
}
```

Top-level dimensions always exist. Unknown or unavailable values are `null`; there is no `"unknown"` sentinel.

```ts
const info = parse('');

info.browser; // { name: null, version: null, family: null, mode: null }
info.os;      // { name: null, version: null }
info.device;  // { type: null, vendor: null, model: null }
info.client;  // { type: null, name: null, token: null, version: null }
info.context; // { type: null, name: null, app: null, version: null }
```

Versions use one shape. A version is a product or platform version, not SemVer:

```ts
type Version = {
  full: string;
  major: number;
  minor: number | null;
  patch: number | null;
  toString(): string; // returns `full`
};
```

A string with no leading integer is not a version, so the field is `null`. `patch` is the third numeric segment, not a SemVer patch number. Template strings and `String(version)` return the dotted version. A `Version` copied through JSON or `structuredClone` is a plain `{ full, major, minor, patch }` with no `toString()`, so read `.full`.

### Stable identities

Every identity is a lowercase stable id, and every id is a type:

```ts
info.browser.name === 'chrome';
info.os.name === 'android';
info.engine.name === 'blink';
info.device.type === 'mobile';
info.device.vendor === 'samsung';
```

Use ids for program logic. For a person, use `labels`:

```ts
import { label, labels } from 'ua-inspect';

label('browser', info.browser.name); // 'Google Chrome' or 'Unknown'
label('os', null, 'n/a'); // 'n/a'
labels.browser.chrome; // 'Google Chrome'
labels.vendor.samsung; // 'Samsung'
```

For logs or a one-line UI label, use `describe()`:

```ts
import { describe } from 'ua-inspect';

describe(info); // 'Google Chrome 150.0.0.0 on Windows 10 (Desktop)'
```

`browser.name` and `browser.family` are independent evidence fields. Both of these states are valid:

```ts
// Product known, lineage not established.
{ name: 'brave', family: null }

// Chromium lineage known, product not established.
{ name: null, family: 'chromium' }
```

The parser does not invent a family to fill a field. A Chromium fork that has no catalog row reports `name: null, family: 'chromium'`, never `chrome`.

`device.model` is the raw string the device reported. It is never normalized or invented, and placeholders such as `K` are not models.

`client.name` is a listed client id, or `null` for a bot that no row lists. `client.token` is the lowercased product name from the User-Agent, so an unlisted bot still has a name to log.

`browser` describes the tokens in the string, not the visitor. A crawler can carry Chrome tokens, so a result can report `browser.name: 'chrome'` with `client.type: 'crawler'`. Check the client dimension or `isBot()` before you treat a result as a person's browser.

`context.name` is what the page runs as and `context.app` is the native app that hosts it. They differ only for a mini-app: LIFF has `name: 'liff'` and `app: 'line'`.

### Browsers

| Browser               | Id                 |
| --------------------- | ------------------ |
| Google Chrome         | `chrome`           |
| Chrome Mobile         | `chrome-mobile`    |
| Chromium              | `chromium`         |
| Android Browser       | `android-browser`  |
| Safari                | `safari`           |
| Safari Mobile         | `safari-mobile`    |
| Firefox               | `firefox`          |
| Firefox Mobile        | `firefox-mobile`   |
| Microsoft Edge        | `edge`             |
| Microsoft Edge Legacy | `edge-legacy`      |
| Internet Explorer     | `ie`               |
| Opera                 | `opera`            |
| Opera GX              | `opera-gx`         |
| Opera Mini            | `opera-mini`       |
| Opera Mobi            | `opera-mobi`       |
| Opera Tablet          | `opera-tablet`     |
| Samsung Internet      | `samsung-internet` |
| Brave                 | `brave`            |
| Vivaldi               | `vivaldi`          |
| Arc                   | `arc`              |
| Whale                 | `whale`            |
| DuckDuckGo Browser    | `duckduckgo`       |
| Ecosia                | `ecosia`           |
| Pale Moon             | `pale-moon`        |
| Puffin                | `puffin`           |
| QQ Browser            | `qq`               |
| 360 Browser           | `360`              |
| Coc Coc               | `coc-coc`          |
| Mi Browser            | `mi-browser`       |
| Huawei Browser        | `huawei-browser`   |
| UC Browser            | `uc-browser`       |
| Yandex Browser        | `yandex-browser`   |
| Vivo Browser          | `vivo-browser`     |

Android WebView is `browser.mode === 'webview'`, not a separate browser.

Chrome on a phone is `chrome-mobile`, and Safari on iOS is `safari-mobile`. Desktop and tablet builds stay `chrome` and `safari`. A phone build carries the `Mobile` token; both rows are fallbacks, so a specific product such as Samsung Internet or a specific fork still wins. Firefox on Android or iOS is `firefox-mobile`.

Known host-app metadata is ignored for the app that owns it. A TikTok Android WebView reports `chrome-mobile` with the Chrome build, and Discord desktop reports the Chromium host as `chrome`. The same products in a string with no known context still suppress a fallback browser identity.

The stock Android browser is `android-browser`. It is the only client that sends a `Version/` token on Android with no Chrome token. Android 4.4 rebuilt it on Chromium, so those builds carry `Chrome/` and stay `chrome-mobile`, which a modern in-app WebView also reports.

#### Migrating from 1.0 ids

1.1.0 split phone builds into their own ids. These strings now report a different `browser.name`:

| 1.0 result                             | 1.1 result       |
| -------------------------------------- | ---------------- |
| `chrome` on Android, HarmonyOS, or iOS | `chrome-mobile`  |
| `safari` on iOS                        | `safari-mobile`  |
| `firefox` on Android or iOS            | `firefox-mobile` |

`is(info, { browser: 'chrome' })` no longer matches a phone. Use `chrome-mobile`, both ids, or `family: 'chromium'`. Removing or renaming an id is a major release. See [CONTRIBUTING.md](https://github.com/petechatchawan/ua-inspect/blob/master/CONTRIBUTING.md) for the policy.

#### Migrating to 1.6.1

1.6.1 reports an iPad as `ios` and removes the `ipados` id and `isIPadOS`:

| 1.6.0 and earlier                     | 1.6.1                                                  |
| ------------------------------------- | ------------------------------------------------------ |
| `os: 'ipados'`                        | `os: 'ios'` plus `device: 'tablet'`, or `isIPad(info)` |
| `isIPadOS(info)`                      | `isIPad(info)`                                         |
| `is(info, { os: ['ios', 'ipados'] })` | `is(info, { os: 'ios' })`                              |

### Supported dimensions

| Dimension          | Count | Ids                                                                                                                                                                                                               |
| ------------------ | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser            | 33    | the table above                                                                                                                                                                                                   |
| Rendering engine   | 5     | `blink`, `edgehtml`, `gecko`, `presto`, `webkit`                                                                                                                                                                  |
| Operating system   | 19    | `android`, `ios`, `windows`, `macos`, `linux`, `chromeos`, `harmonyos`, `openharmony`, `fuchsia`, `tizen`, `kaios`, `blackberry`, `symbian`, `webos`, `windows-phone`, `firefox-os`, `steamos`, `tvos`, `watchos` |
| Device type        | 8     | `desktop`, `mobile`, `tablet`, `smart-tv`, `console`, `wearable`, `xr`, `embedded`                                                                                                                                |
| In-app context     | 9     | `line`, `facebook`, `instagram`, `tiktok`, `tiktok-lite`, `twitter`, `discord`, `messenger`, `wechat`                                                                                                             |
| Non-browser client | 31    | `labels.client`                                                                                                                                                                                                   |
| CPU architecture   | 8     | `x86`, `x86_64`, `arm`, `arm64`, `mips`, `powerpc`, `sparc`, `riscv`                                                                                                                                              |
| Device vendor      | 22    | `labels.vendor`                                                                                                                                                                                                   |

`labels` maps every id to display text.

## Queries

`is(info, query)` is the one way to ask a question. Keys combine with AND, and the values of one key combine with OR:

```ts
import { is } from 'ua-inspect/check';

is(info, { browser: 'chrome' });
is(info, { browser: 'chrome-mobile' });      // Chrome on a phone
is(info, { browser: ['chrome', 'edge'], os: 'windows' });
is(info, { family: 'chromium', mode: 'webview' });
is(info, { clientType: ['crawler', 'ai-crawler'] });
is(info, { app: 'line' });   // the LINE in-app browser or LIFF
is(info, { context: 'liff' });
```

The keys are `browser`, `family`, `mode`, `engine`, `os`, `device`, `vendor`, `client`, `clientType`, `context`, `contextType` and `app`. `is()` narrows every field that the query names, and a misspelled id fails to compile:

```ts
if (is(info, { browser: 'chrome' })) {
  const name: 'chrome' = info.browser.name;
}

is(info, { browser: 'chrom' });    // error
is(info, { browser: 'android' });  // error: an OS id is not a browser id
is(info, { vendor: 'Samsung' });   // error: vendor ids are lowercase
is(info, { browser: 'chrome', brwser: 'edge' }); // error: unknown key
is(info, { browser: [] });         // error: an empty array never matches
```

An unknown id never matches. At runtime, an unknown query key makes `is()` return `false` and warns in development. `device: 'tablet'` is exact, so a tablet is not `mobile`.

The device helpers read `device.type` directly and narrow it. `isMobile`, `isTablet` and
`isDesktop` match one type each. `isIPad` narrows `device.model` to `'iPad'`. An iPad reports
`os.name: 'ios'`:

```ts
import { isIPad, isMobile } from 'ua-inspect/check';

if (isMobile(info)) {
  info.device.type; // narrowed to 'mobile'
}
if (isIPad(info)) {
  info.device.model; // narrowed to 'iPad'
}
```

`isIPad` only reports what the evidence names. An iPad in desktop mode sends a Macintosh
User-Agent, so `parse()` cannot see it; only `detect()` recovers it through touch evidence.

`isInApp(info)` is true for an in-app browser or a mini-app. `isWebView(info)` narrows
`browser.mode` to `webview`:

```ts
if (isWebView(info)) {
  info.browser.mode; // 'webview'
}
if (isInApp(info)) {
  info.context.type; // 'in-app-browser' | 'mini-app'
}
```

`isBot(info)` is true for the client types `bot`, `crawler` and `ai-crawler`, and it narrows `client.type` to those three. The types are:

| Type                           | Meaning                                                  |
| ------------------------------ | -------------------------------------------------------- |
| `crawler`                      | Fetches pages to build a search or preview index.        |
| `ai-crawler`                   | Fetches pages to train or ground an AI model.            |
| `ai-assistant`                 | Fetches one page because a person asked an assistant to. |
| `bot`                          | An automated agent that no row classifies.               |
| `automation`                   | Drives a browser.                                        |
| `http-client`, `library`       | Make raw requests.                                       |
| `email-client`, `media-player` | Desktop applications.                                    |

Predicate results describe parsed evidence. They do not authenticate a browser, bot, application, or request origin.

### Query cookbook

Every example below takes the same `info` from `parse()`, `parseRequest()` or `detect()`.
Find the goal on the left, copy the query on the right:

| Goal                             | Query                                                        |
| -------------------------------- | ------------------------------------------------------------ |
| Phone                            | `isMobile(info)`                                             |
| Tablet                           | `isTablet(info)`                                             |
| Desktop                          | `isDesktop(info)`                                            |
| iPad the evidence names          | `isIPad(info)`                                               |
| Handheld layout                  | `is(info, { device: ['mobile', 'tablet'] })`                 |
| Any Chromium brand               | `is(info, { family: 'chromium' })`                           |
| Any Firefox, desktop or phone    | `is(info, { family: 'firefox' })`                            |
| Inside any WebView               | `isWebView(info)`                                            |
| Inside any host app              | `isInApp(info)`                                              |
| Inside a specific app            | `is(info, { context: 'line' })`                              |
| LINE or LIFF                     | `is(info, { app: 'line' })`                                  |
| Proven LIFF (needs `detect`)     | `is(info, { context: 'liff' })`                              |
| Apple touch device               | `is(info, { os: 'ios' })`                                    |
| Apple desktop only               | `is(info, { os: 'macos', device: 'desktop' })`               |
| Block indexers, allow assistants | `is(info, { clientType: ['bot', 'crawler', 'ai-crawler'] })` |
| Headless automation              | `is(info, { mode: 'headless' })`                             |
| Minimum version                  | `atLeast(info.browser.version, '130')`                       |
| One-line summary                 | `describe(info)`                                             |

```ts
// Gate a feature on a minimum browser version. `atLeast` is null-safe.
if (atLeast(info.browser.version, '120')) { /* ... */ }

// Or require a specific product and a floor.
if (is(info, { browser: 'chrome' }) && atLeast(info.browser.version, '120')) { /* ... */ }

// One layout for phones and tablets, another for everything else.
if (is(info, { device: ['mobile', 'tablet'] })) { /* handheld layout */ }

// Anything Chromium, whatever the brand: Chrome, Edge, Samsung Internet, Brave, forks.
if (is(info, { family: 'chromium' })) { /* ... */ }

// Firefox anywhere, desktop or phone.
if (is(info, { family: 'firefox' })) { /* ... */ }

// Safari on Apple hardware, desktop or phone.
if (is(info, { family: 'safari' })) { /* ... */ }

// Running inside any app's WebView, whichever app it is.
if (is(info, { mode: 'webview' })) { /* trimmed UI, no external navigation */ }

// Running inside a specific app.
if (is(info, { context: 'line' })) { /* LINE in-app browser */ }
if (is(info, { app: 'line' })) { /* LINE in-app browser or LIFF */ }
if (is(info, { context: 'tiktok' })) { /* TikTok in-app browser */ }

// iOS covers iPhone and iPad, whichever browser or WebView hosts the page.
if (is(info, { os: 'ios' })) { /* Apple touch device */ }

// Apple desktop only: macOS, not an iPhone, not an iPad.
if (is(info, { os: 'macos', device: 'desktop' })) { /* ... */ }

// Samsung phones on Samsung Internet.
if (is(info, { browser: 'samsung-internet', vendor: 'samsung' })) { /* ... */ }

// Block indexers but let a person's assistant through.
if (is(info, { clientType: ['bot', 'crawler', 'ai-crawler'] })) {
  return new Response(null, { status: 403 });
}

// Headless automation (tests, scrapers driving a real browser).
if (is(info, { mode: 'headless' })) { /* ... */ }

// Narrowing works on every key: inside the branch the field has the queried type.
if (is(info, { browser: ['chrome', 'edge'], os: 'windows' })) {
  info.browser.name; // 'chrome' | 'edge'
  info.os.name;      // 'windows'
}
```

`is()` does not compare versions. Use `atLeast()` for a minimum, and read `major`, `minor` and `patch` for a custom comparison. LIFF needs `detect({ liff })`, as below.

```ts
import { atLeast } from 'ua-inspect';

if (atLeast(info.browser.version, '130')) {
  // Chrome 130 or newer
}
```

A value that is not a `Version` returns `false`.

## Common mistakes

| Mistake                                      | What happens                                                           | Do this                                                 |
| -------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------- |
| `is(info, { browser: 'chrome' })` on a phone | `false` since 1.1.0                                                    | `chrome-mobile`, both ids, or `family: 'chromium'`      |
| `is(info, {})`                               | Always `true` in JavaScript; the TypeScript literal no longer compiles | Name at least one key                                   |
| `is(info, { browser: 'Chrome' })`            | Always `false`                                                         | Ids are lowercase                                       |
| `is(info, { brower: 'chrome' })`             | `false`, and a development warning                                     | Fix the key. TypeScript rejects it on an object literal |
| `info.browser.version > 120`                 | Always `false`                                                         | `atLeast(info.browser.version, '120')`                  |
| `` `${info.browser.version}` `` before 1.2   | `[object Object]`                                                      | `info.browser.version?.full`, or upgrade                |
| `labels.browser[info.browser.name]`          | `undefined` when no browser is known                                   | Guard the id, as the examples do                        |
| `parse(request)`                             | Every field is `null`                                                  | `parseRequest(request)`                                 |
| `detect()` during SSR                        | Throws                                                                 | `parse()` or `parseRequest()`                           |

In development, `is()` warns once per unknown query key, once for an empty query, and once for a key whose value is `undefined`. The return value does not change, and production builds are silent.

## LINE and LIFF

LINE and LIFF are different concepts. Pure User-Agent parsing may establish a LINE in-app browser:

```ts
const info = parse(lineUserAgent);

is(info, { context: 'line' }); // true
is(info, { context: 'liff' }); // false: User-Agent text alone does not prove LIFF
is(info, { app: 'line' });     // true
```

LIFF is established only from browser runtime evidence. Pass a structural adapter; the package does not depend on `@line/liff`:

```ts
import liff from '@line/liff';
import { detect } from 'ua-inspect/browser';

const info = await detect({ liff });

if (is(info, { context: 'liff' })) {
  // Runtime-confirmed LIFF: type 'mini-app', name 'liff', app 'line'.
}
```

The adapter only needs `isInClient(): boolean`. If it is absent, returns `false`, or throws, no LIFF result is produced.

## Client Hints merge behavior

Adapters normalize browser `userAgentData` or HTTP headers into one internal shape. Evidence from the User-Agent and from Client Hints competes under one rule. A specific product beats a generic one, a stronger source beats a weaker one, and a conflict that cannot be settled gives no identity instead of a guess:

- A generic `Chromium` brand never replaces a specific product such as Mi Browser. It only establishes the family.
- A `Brave` or `Edge` brand refines a Chrome-like User-Agent.
- A `Google Chrome` brand never replaces a specific product.
- An Android hint never replaces HarmonyOS.
- A mobile hint never turns an iPad into mobile, but it replaces a generic guess.
- A hint model brings its own vendor, and the User-Agent vendor is never kept for a different model.
- A low-entropy `Sec-CH-UA` hint keeps the version detail the User-Agent already reports. A hint wins when it names a different major or carries more segments.
- A bitness hint without an architecture hint is ignored, because it cannot identify a CPU on its own.
- Windows versions use one marketing scale. A `platformVersion` of 13 or more is Windows 11.

Applications remain responsible for Client Hints negotiation and cache behavior.

## What a User-Agent cannot tell you

These are limits of the string, not parser defects:

- macOS reports the frozen version `10.15.7`, and Windows 11 reports `10`. Only Client Hints (`parseRequest`, or `detect({ highEntropy: true })`) give the real version.
- iOS 26 and later freeze the platform token at `18.6`, so the release is read from the top-level `Version/` token instead. Other browsers on iOS carry no such token, so a frozen non-Safari string still reports the frozen version; Client Hints give the real one where the platform sends them.
- An iPad in desktop mode sends a Macintosh User-Agent, so `parse()` and `parseRequest()` report a Mac. Only `detect()` recovers it: a Mac-like platform that reports touch points is an iPad.
- Chrome reports a fixed Android version and no model in its reduced User-Agent.
- Chrome, Chrome Mobile and Chromium before version 28 report the `webkit` engine; version 28 is the first Blink release. The Blink engine version is `null`. It equals the Chrome version, so use `browser.version`.
- Any product whose name ends in `bot`, `spider`, or `crawler` is an unclassified bot. Most bot names are not separated (`FancyBot`), so a rare product such as `Robot/1.0` is also classified as a bot.
- A repeated `user-agent` header joins with `, ` before parsing. A value that names two clients is a conflict, so `client` stays `null`.

## Troubleshooting

### `detect()` throws "requires a browser window or worker"

`detect()` reads `navigator` and runtime signals, so it only runs in a browser window or worker. Node.js 21 and later also define `navigator`, but there is no `document`, so it still throws. Use `parse()` for a string or `parseRequest()` for a request on the server.

### `labels.browser[name]` is undefined

`browser.name` is `null` when no browser is known. Guard it:

```ts
const browser = info.browser.name ? labels.browser[info.browser.name] : 'Unknown';
```

### A version comparison is always false

`Version` is an object, not a string or a number. Use `atLeast(info.browser.version, '130')`, or read `version.major`, `version.minor`, and `version.patch`.

### A phone reports `chrome-mobile`, not `chrome`

That is the 1.1.0 id split. Use `chrome-mobile`, both ids, or `family: 'chromium'`.

### An iPad reports macOS

An iPad in desktop mode sends a Macintosh User-Agent. `parse()` and `parseRequest()` follow the string. Call `detect()` in the browser: a Mac-like platform with more than one touch point is an iPad.

### Client Hints are missing on the server

`parseRequest()` only reads the `Sec-CH-UA-*` headers that your platform forwards. It does not send `Accept-CH`. If you need them, add the response header yourself:

```ts
response.headers.set('Accept-CH', 'Sec-CH-UA, Sec-CH-UA-Mobile, Sec-CH-UA-Platform');
```

Then forward the request headers to `parseRequest()`.

### `parseRequest()` returns an empty result

Check that the header source is a `Request`, a `Headers` object, or a plain record with lowercased or mixed-case keys. A null or non-object source returns the empty result. A `user-agent` header is optional; an absent one yields empty fields, not an error.

### `is()` matches everything or nothing

TypeScript rejects an unknown key, a literal empty array, and an empty query. In JavaScript, an empty query is always true. A misspelled key returns `false`, and a key whose value is `undefined` does not filter. A query that is not an object, or is an array, returns `false`. Development builds warn once for each case. In production, add a test with a known `UAInfo` and a literal query.

## CommonJS

```js
const { parse, is } = require('ua-inspect');

const info = parse(userAgent);
if (is(info, { browser: 'chrome-mobile', device: 'mobile' })) {
  // ...
}
```

## Real-world usage

### Block bots in an Express middleware

```ts
import express from 'express';
import { parseRequest } from 'ua-inspect/server';
import { isBot } from 'ua-inspect/check';

const app = express();

app.use((req, res, next) => {
  const info = parseRequest(req.headers);
  if (isBot(info)) return res.status(403).end();
  next();
});
```

### Group analytics with display names

```ts
import { parse } from 'ua-inspect';
import { labels } from 'ua-inspect/labels';

const info = parse(userAgent);

const browser = info.browser.name ? labels.browser[info.browser.name] : 'Unknown';
const os = info.os.name ? labels.os[info.os.name] : 'Unknown';
const device = info.device.type ? labels.device[info.device.type] : 'Unknown';

track('page_view', { browser, os, device });
```

`labels` is display text. Log the ids (`info.browser.name`), not the labels, when the value feeds a query.

### Branch on LINE without a hard dependency

```ts
import { parse } from 'ua-inspect';
import { is } from 'ua-inspect/check';

const info = parse(userAgent);

if (is(info, { context: ['line', 'liff'] })) {
  // The page runs inside LINE, in the in-app browser or as a mini-app.
}
```

### Parse a Request in a worker or edge runtime

```ts
import { parseRequest } from 'ua-inspect/server';

export default {
  async fetch(request: Request) {
    const info = parseRequest(request);
    return Response.json(info);
  },
};
```

`parseRequest()` also reads Client Hints headers when your platform forwards them.

### Read high-entropy detail in the browser

```ts
import { detect } from 'ua-inspect/browser';

const info = await detect({ highEntropy: true });

info.cpu;    // { architecture: 'arm64', bitness: 64 }
info.device; // { type: 'mobile', vendor: 'samsung', model: 'SM-S928B' }
```

High-entropy hints are an opt-in round trip to the browser, so request them only when you need the extra fields.

## Framework recipes

The Web API, Node header, Hono, and Fastify recipes are compiled under [docs/examples](https://github.com/petechatchawan/ua-inspect/tree/master/docs/examples). The Next.js, Workers, and Express snippets use the same calls with their own request types.

### Next.js middleware

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { isBot } from 'ua-inspect';
import { parseRequest } from 'ua-inspect/server';

export function middleware(request: NextRequest) {
  const info = parseRequest(request);
  if (isBot(info)) return new NextResponse(null, { status: 403 });
  return NextResponse.next();
}

export const config = { matcher: '/((?!_next/static|favicon.ico).*)' };
```

### Hono

```ts
import { Hono } from 'hono';
import { isBot } from 'ua-inspect';
import { parseRequest } from 'ua-inspect/server';

const app = new Hono();

app.use('*', async (context, next) => {
  const info = parseRequest(context.req.raw);
  if (isBot(info)) return context.text('Forbidden', 403);
  await next();
});
```

### Fastify

```ts
import Fastify from 'fastify';
import { isBot } from 'ua-inspect';
import { parseRequest } from 'ua-inspect/server';

const app = Fastify();

app.addHook('onRequest', async (request, reply) => {
  const info = parseRequest(request.headers);
  if (isBot(info)) await reply.code(403).send();
});
```

### Cloudflare Workers

```ts
import { is } from 'ua-inspect';
import { parseRequest } from 'ua-inspect/server';

export default {
  async fetch(request: Request) {
    const info = parseRequest(request);
    if (is(info, { device: 'mobile' })) {
      // ...
    }
    return Response.json(info);
  },
};
```

### Express

See [Block bots in an Express middleware](#block-bots-in-an-express-middleware).

## Adding a browser, bot, vendor or app

Detection data lives in `src/catalog/`, one file per dimension, and rows are data, not code. A row cannot hold a regular expression, and ESLint rejects one in `src`. The id type, the `is()` query type, the Client Hints maps and `labels` all come from the rows.

1. Add the row to the catalog file, for example `whale: { label: 'Naver Whale', family: 'chromium', engine: 'blink', brands: [], match: ['Whale'] }` in `src/catalog/browsers.ts`.
2. Add a **real** captured string to `test/data/user-agents.json`: `{ "id": "whale-desktop", "ua": "Mozilla/5.0 (...)", "src": "observed:<where>@<date>", "expect": { "browser": { "name": "whale" } } }`. Nothing composed belongs there. A real string for one dimension goes in `test/data/<dimension>/<name>.json` instead (for example `browser/chrome.json`), with a `src` as well. Each file holds only the strings for that name. Both are read by the same runner, one row per case, and `note` explains any deliberate difference.
3. Run `npm test`. The row's `beats` references must exist, every id needs a label, every entry in `user-agents.json` must name its capture in `src`, and the new string must parse as its `expect` says.

See [CONTRIBUTING.md](https://github.com/petechatchawan/ua-inspect/blob/master/CONTRIBUTING.md) for the full checklist and the versioning policy.

## For AI assistants

The package is new, so models have little prior training data for its API. Read [llms.txt](https://github.com/petechatchawan/ua-inspect/blob/master/llms.txt) before generating code. It has the canonical imports, six recipes, the pitfalls, and the result contract in one page.

- [llms.txt](https://github.com/petechatchawan/ua-inspect/blob/master/llms.txt): one-page cheat sheet for code generation.
- [docs/api.md](https://github.com/petechatchawan/ua-inspect/blob/master/docs/api.md): the public API reference for every entry point.
- [AGENTS.md](https://github.com/petechatchawan/ua-inspect/blob/master/AGENTS.md): repository layout, commands, and catalog rules for an agent working in this repo.
- [CONTRIBUTING.md](https://github.com/petechatchawan/ua-inspect/blob/master/CONTRIBUTING.md): change checklist and semver policy.
- [docs/backlog.md](https://github.com/petechatchawan/ua-inspect/blob/master/docs/backlog.md): known and planned work.
- [docs/th-quickstart.md](https://github.com/petechatchawan/ua-inspect/blob/master/docs/th-quickstart.md): Thai quickstart.

## Trust boundary

User-Agent strings and Client Hints are client-provided claims. Detection is useful for compatibility, diagnostics, analytics, and UX branching, but it is not authentication or a security boundary.

Do not use a detected browser, device, bot, LINE context, or other identity as proof that a request originates from that product or platform.

## License

MIT
