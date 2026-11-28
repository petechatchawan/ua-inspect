import type { BrowserId } from './catalog/browsers';
import type { ClientId } from './catalog/clients';
import type { AppId, ContextId } from './catalog/contexts';
import type { CPUArchitecture } from './catalog/cpus';
import type { DeviceType } from './catalog/devices';
import type { OSId } from './catalog/os';
import type { VendorId } from './catalog/vendors';

export type { AppId, BrowserId, ClientId, ContextId, CPUArchitecture, DeviceType, OSId, VendorId };

/**
 * A product or platform version, not SemVer. `full` is the dotted digits as reported and `major`,
 * `minor` and `patch` are its leading integers. `patch` is the third numeric segment, not a
 * SemVer patch number. A value that has no leading integer is not a version
 * and is reported as `null` instead.
 *
 * @example
 * const version = parse(userAgent).browser.version;
 * version?.full; // '130.0.6723.92'
 * `${version}`; // '130.0.6723.92'
 */
export interface Version {
    readonly full: string;
    readonly major: number;
    readonly minor: number | null;
    readonly patch: number | null;
    /**
     * The dotted version as reported. Template strings and `String()` use it. A copy made with
     * JSON or `structuredClone` is a plain object with no `toString()`, so read `full`.
     */
    toString(): string;
}

export type BrowserFamily = 'chromium' | 'firefox' | 'safari';
export type BrowserMode = 'browser' | 'webview' | 'headless';
export type EngineId = 'blink' | 'edgehtml' | 'gecko' | 'presto' | 'webkit';

/** The product and its lineage are independent evidence. Either field can be `null`. */
export interface BrowserInfo {
    readonly name: BrowserId | null;
    readonly version: Version | null;
    readonly family: BrowserFamily | null;
    readonly mode: BrowserMode | null;
}

/** The rendering engine, when the evidence names one. */
export interface EngineInfo {
    readonly name: EngineId | null;
    readonly version: Version | null;
}

/** The operating system, when the evidence names one. */
export interface OSInfo {
    readonly name: OSId | null;
    readonly version: Version | null;
}

/** The hardware class, vendor and model. A field is `null` when the evidence does not name it. */
export interface DeviceInfo {
    readonly type: DeviceType | null;
    readonly vendor: VendorId | null;
    /** The model string as the device reported it. It is never normalized or invented. */
    readonly model: string | null;
}

/** The CPU architecture and bitness, when the evidence names them. */
export interface CPUInfo {
    readonly architecture: CPUArchitecture | null;
    readonly bitness: 32 | 64 | null;
}

export type ClientType =
    | 'bot'
    | 'crawler'
    | 'ai-crawler'
    | 'ai-assistant'
    | 'automation'
    | 'http-client'
    | 'library'
    | 'email-client'
    | 'media-player';

export interface ClientInfo {
    readonly type: ClientType | null;
    /** The listed client, or null for an unlisted bot that only has a `token`. */
    readonly name: ClientId | null;
    /** The product name from the User-Agent, lowercased. Set for every matched client. */
    readonly token: string | null;
    readonly version: Version | null;
}

export type ContextType = 'in-app-browser' | 'mini-app' | 'pwa';

export interface ContextInfo {
    readonly type: ContextType | null;
    /** What the page runs as. `liff` is a LINE mini-app, so `name` is `liff` and `app` is `line`. */
    readonly name: ContextId | null;
    /** The native app that hosts the page. It differs from `name` only for a mini-app. */
    readonly app: AppId | null;
    /** The version of the hosting app. */
    readonly version: Version | null;
}

/** The fixed result shape returned by every entry point. Unknown values are `null`. */
export interface UAInfo {
    readonly ua: string;
    readonly browser: BrowserInfo;
    readonly engine: EngineInfo;
    readonly os: OSInfo;
    readonly device: DeviceInfo;
    readonly cpu: CPUInfo;
    readonly client: ClientInfo;
    readonly context: ContextInfo;
}
