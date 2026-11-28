import type { RowSpec } from '../core/match';
import { osIn } from './os';

export interface DeviceSignal {
    /** Hardware that a User-Agent word names outright (`iPad`), when no model string follows. */
    readonly vendor?: string;
    readonly model?: string;
}

export interface DeviceRow extends RowSpec<string, DeviceSignal> {
    readonly label: string;
}

const specific = ['mobile', 'tablet', 'desktop'] as const;

// A form-factor marker beats the generic Android, iOS and desktop guesses. Generic guesses are `fallback`.
const rows = {
    console: {
        label: 'Game console',
        beats: [...specific],
        match: [
            { words: 'playstation' },
            { words: 'xbox' },
            { words: 'nintendo' },
            { words: 'steamdeck' },
        ],
    },
    desktop: {
        label: 'Desktop',
        match: [
            { words: 'windows', fallback: true },
            { words: 'macintosh', fallback: true, vendor: 'apple' },
            { words: 'cros', fallback: true },
            { words: 'x11', fallback: true },
            { words: 'linux x86_64', fallback: true },
            { words: 'linux i686', fallback: true },
        ],
    },
    embedded: {
        label: 'Embedded device',
        match: [{ words: 'esp32' }, { words: 'freertos' }, { words: 'zephyr' }],
    },
    mobile: {
        label: 'Mobile',
        match: [
            { words: 'iphone*', vendor: 'apple', model: 'iPhone' },
            { words: 'ipod', vendor: 'apple', model: 'iPod' },
            { words: 'windows phone' },
            { words: 'windows', os: osIn('windows-phone') },
            {
                words: 'mobile',
                os: osIn('android', 'blackberry', 'firefox-os', 'harmonyos'),
            },
        ],
    },
    'smart-tv': {
        label: 'Smart TV',
        beats: [...specific],
        match: [
            { words: 'smarttv' },
            { words: 'smart-tv' },
            { words: 'hbbtv' },
            { words: 'netcast' },
            { words: 'web0s' },
            { words: 'webos.tv' },
            { words: 'crkey' },
            { words: 'appletv*' },
            { words: 'tv', with: ['tizen'] },
        ],
    },
    tablet: {
        label: 'Tablet',
        match: [
            { words: 'ipad', vendor: 'apple', model: 'iPad' },
            { words: 'android', without: ['mobile'], fallback: true },
        ],
    },
    wearable: {
        label: 'Wearable',
        beats: [...specific],
        match: [{ words: 'watch' }, { words: 'watchos*' }, { words: 'wear os' }],
    },
    xr: {
        label: 'XR headset',
        beats: [...specific],
        match: [
            { words: 'quest', vendor: 'meta' },
            { product: 'OculusBrowser', vendor: 'meta' },
        ],
    },
} as const satisfies Readonly<Record<string, DeviceRow>>;

export type DeviceType = keyof typeof rows;
export const DEVICE_TYPES: Readonly<Record<DeviceType, DeviceRow>> = rows;
