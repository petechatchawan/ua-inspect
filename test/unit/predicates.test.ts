import {
    is,
    isBot,
    isDesktop,
    isIPad,
    isInApp,
    isMobile,
    isTablet,
    isWebView,
    type Query,
} from '../../src/check';
import { resolve } from '../../src/core/resolve';
import { parse } from '../../src/parse';
import type { BrowserId, UAInfo } from '../../src/types';

const chromeAndroid = parse(
    'Mozilla/5.0 (Linux; Android 16; Pixel 10 Pro) AppleWebKit/537.36 ' +
        '(KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36',
);
const edgeWindows = parse(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
        '(KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36 Edg/150.0.0.0',
);
const ipad = parse(
    'Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 ' +
        '(KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1',
);
const lineWebView = parse(
    'Mozilla/5.0 (Linux; Android 16; Pixel 10 Pro; wv) AppleWebKit/537.36 ' +
        '(KHTML, like Gecko) Version/4.0 Chrome/150.0.0.0 Mobile Safari/537.36 Line/26.11.0',
);
const googlebot = parse('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)');
const gptbot = parse(
    'Mozilla/5.0 AppleWebKit/537.36 (compatible; GPTBot/1.2; +https://openai.com/gptbot)',
);
const chatgptUser = parse('Mozilla/5.0 AppleWebKit/537.36 (compatible; ChatGPT-User/1.0)');
const curl = parse('curl/8.7.1');

// Compile-time contract. A failing line here fails `npm run typecheck`.
function assertTypes(info: UAInfo): void {
    if (is(info, { browser: 'chrome' })) {
        const name: 'chrome' = info.browser.name;
        void name;
    }
    if (is(info, { browser: ['chrome', 'edge'], os: ['android', 'harmonyos'], device: 'mobile' })) {
        const browser: 'chrome' | 'edge' = info.browser.name;
        const os: 'android' | 'harmonyos' = info.os.name;
        const device: 'mobile' = info.device.type;
        void [browser, os, device];
    }
    if (is(info, { client: 'gptbot' })) {
        const name: 'gptbot' = info.client.name;
        void name;
    }
    if (is(info, { app: 'line', vendor: 'google' })) {
        const app: 'line' = info.context.app;
        const vendor: 'google' = info.device.vendor;
        void [app, vendor];
    }

    // @ts-expect-error a misspelled browser id does not compile
    is(info, { browser: 'chrom' });
    // @ts-expect-error an OS id is not a browser id
    is(info, { browser: 'android' });
    // @ts-expect-error vendor ids are lowercase
    is(info, { vendor: 'Samsung' });
    // @ts-expect-error unknown query keys do not compile
    is(info, { colour: 'red' });
}
void assertTypes;

// Compile-time contract. An empty object literal would match everything, so it is rejected.
function assertEmptyQueryRejected(info: UAInfo): void {
    // @ts-expect-error an empty query matches everything
    is(info, {});
}
void assertEmptyQueryRejected;

// Compile-time contract. A typo, an unknown key beside a valid one, and a literal empty array are
// rejected. Widened and dynamic queries still compile.
function assertStrictQuery(info: UAInfo, widened: Query, ids: BrowserId[]): void {
    // @ts-expect-error an unknown key beside a valid key
    is(info, { browser: 'chrome', osx: 'android' });
    // @ts-expect-error a lone typo key
    is(info, { brwser: 'firefox' });
    // @ts-expect-error an empty array literal never matches
    is(info, { browser: [] });
    // @ts-expect-error an empty array literal beside a valid key
    is(info, { browser: 'chrome', os: [] });
    // @ts-expect-error a wrong dimension id
    is(info, { os: 'chrome' });

    is(info, { browser: ['chrome'] as const });
    is(info, widened);
    is(info, { browser: ids });
    if (is(info, { browser: ['chrome', 'edge'], os: 'windows' })) {
        const name: 'chrome' | 'edge' = info.browser.name;
        const os: 'windows' = info.os.name;
        // @ts-expect-error the name is not narrowed to a single id
        const only: 'chrome' = info.browser.name;
        void [name, os, only];
    }
}
void assertStrictQuery;

describe('is', () => {
    it('matches every key of the query', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(
            is(chromeAndroid, { browser: 'chrome-mobile', os: 'android', device: 'mobile' }),
        ).toBe(true);
        expect(is(chromeAndroid, { browser: 'chrome-mobile', os: 'ios' })).toBe(false);
        expect(is(chromeAndroid, {} as Query)).toBe(true);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('empty query'));
        warn.mockRestore();
    });

    it('returns false for a query that is not an object or is an array', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(is(chromeAndroid, 'chrome' as never)).toBe(false);
        expect(is(chromeAndroid, null as never)).toBe(false);
        expect(is(chromeAndroid, undefined as never)).toBe(false);
        expect(is(chromeAndroid, 1 as never)).toBe(false);
        expect(is(chromeAndroid, [] as never)).toBe(false);
        expect(is(chromeAndroid, ['chrome'] as never)).toBe(false);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('must be an object'));
        warn.mockRestore();
    });

    it('returns false for an unknown query key and warns', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(is(chromeAndroid, { browser: 'chrome-mobile', osx: 'android' } as never)).toBe(
            false,
        );
        expect(is(chromeAndroid, { brwser: 'chrome-mobile' } as never)).toBe(false);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('unknown query key'));
        warn.mockRestore();
    });

    it('matches any value of an array', () => {
        expect(is(edgeWindows, { browser: ['chrome', 'edge'] })).toBe(true);
        expect(is(edgeWindows, { browser: ['chrome', 'firefox'] })).toBe(false);
    });

    it('never matches an unknown field', () => {
        const unknown = parse('CustomAgent/1.0');
        expect(is(unknown, { browser: 'chrome' })).toBe(false);
        expect(is(unknown, { os: ['android', 'ios'] })).toBe(false);
        expect(is(unknown, { vendor: 'samsung' })).toBe(false);
    });

    it('reads family, mode, engine, client type, context and app', () => {
        expect(is(chromeAndroid, { family: 'chromium', engine: 'blink', mode: 'browser' })).toBe(
            true,
        );
        expect(
            is(lineWebView, {
                mode: 'webview',
                contextType: 'in-app-browser',
                context: 'line',
                app: 'line',
            }),
        ).toBe(true);
        expect(is(googlebot, { clientType: 'crawler', client: 'googlebot' })).toBe(true);
    });

    it('keeps a tablet distinct from mobile', () => {
        expect(is(ipad, { device: 'tablet', os: 'ios', vendor: 'apple' })).toBe(true);
        expect(is(ipad, { device: 'mobile' })).toBe(false);
    });
});

describe('host helpers', () => {
    it('names an app WebView', () => {
        expect(isWebView(lineWebView)).toBe(true);
        expect(isWebView(edgeWindows)).toBe(false);
        expect(isInApp(lineWebView)).toBe(true);
        expect(isInApp(edgeWindows)).toBe(false);
    });

    it('treats a LIFF mini-app as an in-app context', () => {
        const liff = resolve(lineWebView.ua, null, {
            standalonePWA: null,
            liffInClient: true,
            touchMac: null,
        });

        expect(liff.context.type).toBe('mini-app');
        expect(isInApp(liff)).toBe(true);
    });

    it('narrows the mode and the context type', () => {
        if (isWebView(lineWebView)) {
            const mode: 'webview' = lineWebView.browser.mode;
            void mode;
        }
        if (isInApp(lineWebView)) {
            const type: 'in-app-browser' | 'mini-app' = lineWebView.context.type;
            void type;
        }
    });
});

describe('device helpers', () => {
    it('reads the device type directly', () => {
        expect(isMobile(chromeAndroid)).toBe(true);
        expect(isMobile(ipad)).toBe(false);
        expect(isTablet(ipad)).toBe(true);
        expect(isTablet(chromeAndroid)).toBe(false);
        expect(isDesktop(edgeWindows)).toBe(true);
        expect(isDesktop(chromeAndroid)).toBe(false);
    });

    it('names an iPad by its device model', () => {
        const composed = parse(
            'Mozilla/5.0 (iPad; CPU OS 17_1 like Mac OS X) AppleWebKit/605.1.15 ' +
                '(KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1',
        );
        expect(composed.os).toMatchObject({ name: 'ios', version: { full: '17.1' } });
        expect(composed.device).toEqual({ type: 'tablet', vendor: 'apple', model: 'iPad' });
        expect(is(composed, { os: 'ios' })).toBe(true);
        expect(isIPad(composed)).toBe(true);
        expect(isIPad(ipad)).toBe(true);
        expect(isIPad(chromeAndroid)).toBe(false);
        const iphone = parse(
            'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 ' +
                '(KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1',
        );
        expect(isIPad(iphone)).toBe(false);
        // An app string can name `iPad` without the `CPU OS` token.
        expect(isIPad(parse('Discord/52.0 (iPad; iOS 14.4; Scale/2.00)'))).toBe(true);
    });

    it('narrows the device type', () => {
        if (isMobile(chromeAndroid)) {
            const type: 'mobile' = chromeAndroid.device.type;
            void type;
        }
        if (isTablet(ipad)) {
            const type: 'tablet' = ipad.device.type;
            void type;
        }
        if (isIPad(ipad)) {
            const model: 'iPad' = ipad.device.model;
            void model;
        }
        if (isDesktop(edgeWindows)) {
            const type: 'desktop' = edgeWindows.device.type;
            void type;
            // @ts-expect-error a desktop is not a phone
            const wrong: 'mobile' = edgeWindows.device.type;
            void wrong;
        }
    });
});

describe('isBot', () => {
    it('is true for bot, crawler and ai-crawler', () => {
        expect(isBot(googlebot)).toBe(true);
        expect(isBot(gptbot)).toBe(true);
        expect(isBot(parse('Mozilla/5.0 (compatible; MJ12bot/v1.4.8)'))).toBe(true);
    });

    it('is false for assistants, HTTP clients and people', () => {
        expect(isBot(chatgptUser)).toBe(false);
        expect(isBot(curl)).toBe(false);
        expect(isBot(chromeAndroid)).toBe(false);
    });

    it('narrows the client type', () => {
        if (isBot(googlebot)) {
            const type: 'bot' | 'crawler' | 'ai-crawler' = googlebot.client.type;
            void type;
            // @ts-expect-error an assistant is not a bot
            const wrong: 'ai-assistant' = googlebot.client.type;
            void wrong;
        }
    });
});
