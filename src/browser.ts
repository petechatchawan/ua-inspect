import { isGreaseBrand, isValidBrandVersion } from './client-hints';
import { resolve } from './core/resolve';
import type { BrandVersion, ClientHints, RuntimeEvidence } from './input';
import type { UAInfo } from './types';

/** A structural adapter for a LINE LIFF client. The package does not depend on `@line/liff`. */
export interface LiffAdapter {
    isInClient(): boolean;
}

/** Options for `detect()`. */
export interface DetectOptions {
    /** Request the five documented high-entropy hints. Defaults to `false`. */
    readonly highEntropy?: boolean;
    /** Runtime evidence for LIFF. When absent, no LIFF result is produced. */
    readonly liff?: LiffAdapter;
}

interface UserAgentDataLike {
    readonly brands?: readonly BrandVersion[];
    readonly mobile?: boolean;
    readonly platform?: string;
    getHighEntropyValues?(hints: readonly string[]): Promise<Record<string, unknown>>;
}

interface NavigatorLike {
    readonly userAgent?: string;
    readonly userAgentData?: UserAgentDataLike;
    readonly standalone?: boolean;
    readonly platform?: string;
    readonly maxTouchPoints?: number;
}

const TOUCH_MAC_PLATFORMS: ReadonlySet<string> = new Set(['MacIntel', 'MacARM', 'Macintosh']);

const HIGH_ENTROPY_HINTS = [
    'architecture',
    'bitness',
    'fullVersionList',
    'model',
    'platformVersion',
] as const;

function normalizeBitness(value: unknown): 32 | 64 | null {
    if (value === 32 || value === '32') return 32;
    if (value === 64 || value === '64') return 64;
    return null;
}

function normalizeBrands(value: unknown): readonly BrandVersion[] | null {
    if (!Array.isArray(value)) return null;
    const brands = value.filter((item): item is BrandVersion => {
        if (!item || typeof item !== 'object') return false;
        const candidate = item as { brand?: unknown; version?: unknown };
        return (
            typeof candidate.brand === 'string' &&
            typeof candidate.version === 'string' &&
            isValidBrandVersion(candidate.version) &&
            !isGreaseBrand(candidate.brand)
        );
    });
    return brands.length > 0 ? brands : null;
}

async function readClientHints(
    data: UserAgentDataLike | undefined,
    highEntropy: boolean,
): Promise<ClientHints | null> {
    if (!data) return null;

    let values: Record<string, unknown> | null = null;
    if (highEntropy && typeof data.getHighEntropyValues === 'function') {
        try {
            values = await data.getHighEntropyValues([...HIGH_ENTROPY_HINTS]);
        } catch {
            values = null;
        }
    }

    const fullBrands = normalizeBrands(values?.fullVersionList);
    const lowEntropyBrands = normalizeBrands(data.brands);
    return {
        brands: fullBrands ?? lowEntropyBrands ?? [],
        mobile: typeof data.mobile === 'boolean' ? data.mobile : null,
        platform: typeof data.platform === 'string' ? data.platform : null,
        platformVersion:
            typeof values?.platformVersion === 'string' ? values.platformVersion : null,
        architecture: typeof values?.architecture === 'string' ? values.architecture : null,
        bitness: normalizeBitness(values?.bitness),
        model: typeof values?.model === 'string' && values.model.length > 0 ? values.model : null,
    };
}

function readLiff(options: DetectOptions): boolean | null {
    if (!options.liff) return null;
    try {
        return options.liff.isInClient();
    } catch {
        return null;
    }
}

function readStandalonePWA(navigatorValue: NavigatorLike): boolean | null {
    if (navigatorValue.standalone === true) return true;
    const media = (
        globalThis as typeof globalThis & {
            matchMedia?: (query: string) => { readonly matches: boolean };
        }
    ).matchMedia;
    if (typeof media !== 'function') return null;
    try {
        return media('(display-mode: standalone)').matches;
    } catch {
        return null;
    }
}

// An iPad is iOS. Safari on an iPad (iOS 13 and later) requests the desktop site, so the User-Agent
// is a Macintosh string. Safari sends no Client Hints, so the only remaining evidence is the
// runtime: a Mac-like platform that reports more than one touch point is an iPad. A real Mac
// reports zero. A missing value is null, never a guess.
function readTouchMac(navigatorValue: NavigatorLike): boolean | null {
    const { platform, maxTouchPoints } = navigatorValue;
    if (typeof platform !== 'string' || typeof maxTouchPoints !== 'number') return null;
    return maxTouchPoints > 1 && TOUCH_MAC_PLATFORMS.has(platform);
}

interface BrowserGlobals {
    readonly navigator?: NavigatorLike;
    readonly document?: unknown;
    readonly WorkerGlobalScope?: unknown;
}

// Node.js 21+ also defines `navigator`, so a navigator alone does not prove a browser runtime.
function readBrowserNavigator(): NavigatorLike | null {
    const globals = globalThis as BrowserGlobals;
    const isBrowserRuntime =
        globals.document !== undefined || globals.WorkerGlobalScope !== undefined;
    return isBrowserRuntime && globals.navigator ? globals.navigator : null;
}

/**
 * Detects the current browser from `navigator.userAgent`, the low-entropy Client Hints, and
 * the runtime signals that Safari exposes. It also recovers an iPad in desktop mode from
 * `platform` and `maxTouchPoints`.
 *
 * It throws outside a browser window or worker. Use `parse()` or `parseRequest()` on the server,
 * including Node.js 21 and later, which define `navigator`.
 *
 * @example
 * const info = await detect();
 * const detailed = await detect({ highEntropy: true });
 */
export async function detect(options: DetectOptions = {}): Promise<UAInfo> {
    const navigatorValue = readBrowserNavigator();
    if (!navigatorValue) {
        throw new Error(
            'detect() requires a browser window or worker. Use parse() or parseRequest() outside the browser.',
        );
    }

    const ua = navigatorValue.userAgent ?? '';
    const clientHints = await readClientHints(
        navigatorValue.userAgentData,
        options.highEntropy === true,
    );
    const runtime: RuntimeEvidence = {
        standalonePWA: readStandalonePWA(navigatorValue),
        liffInClient: readLiff(options),
        touchMac: readTouchMac(navigatorValue),
    };
    return resolve(ua, clientHints, runtime);
}
