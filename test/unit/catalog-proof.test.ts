import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { BROWSERS } from '../../src/catalog/browsers';
import { CLIENTS } from '../../src/catalog/clients';
import { CONTEXTS } from '../../src/catalog/contexts';
import { CPUS } from '../../src/catalog/cpus';
import { OPERATING_SYSTEMS } from '../../src/catalog/os';
import { VENDORS } from '../../src/catalog/vendors';
import { parse } from '../../src/parse';
import { parseRequest } from '../../src/server';

// Every catalog row must win at least one stored capture. The ids below predate that rule, so
// the list can only shrink: a row that gains a capture must leave it, and a new row never joins it.
const UNPROVEN_ROWS: Readonly<Record<string, readonly string[]>> = {
    browsers: [
        '360',
        'arc',
        'brave',
        'coc-coc',
        'duckduckgo',
        'ecosia',
        'ie',
        'pale-moon',
        'puffin',
        'qq',
        'uc-browser',
        'vivaldi',
        'whale',
        'yandex-browser',
    ],
    os: [
        'blackberry',
        'firefox-os',
        'fuchsia',
        'harmonyos',
        'kaios',
        'openharmony',
        'steamos',
        'symbian',
        'tvos',
        'watchos',
        'webos',
        'windows-phone',
    ],
    clients: [
        'ahrefsbot',
        'applebot',
        'axios',
        'bingbot',
        'bytespider',
        'ccbot',
        'chatgpt-user',
        'claudebot',
        'claude-user',
        'curl',
        'facebookexternalhit',
        'googlebot',
        'googlebot-image',
        'googlebot-video',
        'gptbot',
        'httpie',
        'oai-adsbot',
        'oai-searchbot',
        'okhttp',
        'perplexity-user',
        'perplexitybot',
        'playwright',
        'postman',
        'puppeteer',
        'python-requests',
        'selenium',
        'semrushbot',
        'thunderbird',
        'vlc',
        'wget',
        'yandexbot',
    ],
    contexts: ['messenger', 'wechat'],
    cpus: ['arm', 'mips', 'riscv', 'sparc'],
    vendors: [
        'amazon',
        'asus',
        'honor',
        'infinix',
        'itel',
        'lg',
        'meta',
        'motorola',
        'nokia',
        'nothing',
        'realme',
        'sony',
        'tecno',
        'zte',
    ],
};

interface Vector {
    readonly ua: string;
    readonly headers?: Readonly<Record<string, string>>;
}

const DATA = path.join(import.meta.dirname, '..', 'data');

// `user-agents.json` holds first-party captures. Each subdirectory holds one dimension.
function loadVectors(): Vector[] {
    const files = [path.join(DATA, 'user-agents.json')];
    for (const entry of readdirSync(DATA, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        for (const file of readdirSync(path.join(DATA, entry.name))) {
            if (file.endsWith('.json')) files.push(path.join(DATA, entry.name, file));
        }
    }
    return files.flatMap((file) => JSON.parse(readFileSync(file, 'utf8')) as Vector[]);
}

const INFOS = loadVectors().map((entry) =>
    entry.headers ? parseRequest({ ...entry.headers, 'user-agent': entry.ua }) : parse(entry.ua),
);

const won = (pick: (info: (typeof INFOS)[number]) => string | null): Set<string> =>
    new Set(INFOS.map(pick).filter((id): id is string => id !== null));

const DIMENSIONS = [
    ['browsers', Object.keys(BROWSERS), won((info) => info.browser.name)],
    ['os', Object.keys(OPERATING_SYSTEMS), won((info) => info.os.name)],
    ['clients', Object.keys(CLIENTS), won((info) => info.client.name)],
    ['contexts', Object.keys(CONTEXTS), won((info) => info.context.app ?? info.context.name)],
    ['cpus', Object.keys(CPUS), won((info) => info.cpu.architecture)],
    ['vendors', Object.keys(VENDORS), won((info) => info.device.vendor)],
] as const;

describe('catalog rows are proven by a stored capture', () => {
    it.each(DIMENSIONS)('%s', (dimension, ids, winners) => {
        const unproven = UNPROVEN_ROWS[dimension] ?? [];
        const problems = [
            ...ids
                .filter((id) => !winners.has(id) && !unproven.includes(id))
                .map(
                    (id) =>
                        `${dimension} "${id}": add a real capture under test/data with a src and a date`,
                ),
            ...unproven
                .filter((id) => !ids.includes(id))
                .map(
                    (id) => `${dimension} "${id}": not a catalog id, remove it from UNPROVEN_ROWS`,
                ),
            ...unproven
                .filter((id) => winners.has(id))
                .map(
                    (id) => `${dimension} "${id}": has a capture now, remove it from UNPROVEN_ROWS`,
                ),
        ];
        expect(problems).toEqual([]);
    });
});
