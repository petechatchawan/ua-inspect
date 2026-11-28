import {
    compileMatcher,
    mergeVersion,
    pick,
    strongestVersion,
    winnerSignal,
    type Candidate,
    type RowSpec,
} from '../../src/core/match';
import { readVersion, scan } from '../../src/core/scan';
import type { Version } from '../../src/types';

type Id = 'generic' | 'special' | 'other' | 'gated';

const ROWS: Readonly<Record<Id, RowSpec<Id>>> = {
    generic: { match: [{ product: 'Base', fallback: true }] },
    special: { match: ['Special'], beats: ['other'] },
    other: { match: ['Other'] },
    gated: { match: [{ product: 'Gated', os: ['android'], versionOptional: true }] },
};

function candidate(id: Id, overrides: Partial<Candidate<Id>> = {}): Candidate<Id> {
    return { id, source: 'ua', version: null, fallback: false, signal: null, ...overrides };
}

function version(full: string): Version {
    const parsed = readVersion(full);
    if (parsed === null) throw new Error(`Invalid test version: ${full}`);
    return parsed;
}

const matcher = compileMatcher(ROWS);

describe('matcher', () => {
    it('finds a candidate with its version', () => {
        expect(matcher.find(scan('Special/2.1'), null)).toMatchObject([
            { id: 'special', fallback: false, version: { full: '2.1' } },
        ]);
    });

    it('skips a product that has no version unless the signal allows it', () => {
        expect(matcher.find(scan('Special'), null)).toEqual([]);
        expect(matcher.find(scan('Gated'), 'android')).toHaveLength(1);
    });

    it('applies the OS gate', () => {
        expect(matcher.find(scan('Gated'), 'ios')).toEqual([]);
        expect(matcher.find(scan('Gated'), null)).toEqual([]);
    });

    it('accounts for every token a row names, including word prefixes', () => {
        const withWords = compileMatcher<'a' | 'b' | 'c', unknown>({
            a: { match: ['Alpha'] },
            b: { match: [{ words: 'two words' }] },
            c: { match: [{ words: 'pre*' }] },
        });

        expect(
            ['alpha', 'two words', 'prefix_1.2', 'unlisted'].map((name) =>
                withWords.accounts(name),
            ),
        ).toEqual([true, true, true, false]);
    });

    it('follows beats transitively and ignores cycles', () => {
        const chain = compileMatcher<'a' | 'b' | 'c', unknown>({
            a: { match: ['A'], beats: ['b'] },
            b: { match: ['B'], beats: ['c', 'a'] },
            c: { match: ['C'] },
        });

        expect(chain.beats('a', 'c')).toBe(true);
        expect(chain.beats('c', 'a')).toBe(false);
    });

    it('keeps the token version when a preferred source is absent', () => {
        const rows = compileMatcher<'app', unknown>({
            app: { match: [{ words: 'musical_ly*', versionPrefer: 'app_version' }] },
        });

        expect(rows.find(scan('musical_ly_2022803040 app_version/28.3.4'), null)).toMatchObject([
            { version: { full: '28.3.4' } },
        ]);
        expect(rows.find(scan('musical_ly_34.3.1'), null)).toMatchObject([
            { version: { full: '34.3.1' } },
        ]);
    });

    it('fails a strict versionFrom when its source is absent', () => {
        const rows = compileMatcher<'app', unknown>({
            app: { match: [{ words: 'musical_ly*', versionFrom: 'app_version' }] },
        });

        expect(rows.find(scan('musical_ly_34.3.1'), null)).toEqual([]);
    });

    it('filters a product signal by the product value', () => {
        const rows = compileMatcher<'facebook', unknown>({
            facebook: {
                match: [{ product: 'FBAN', productIs: ['FBIOS'], versionOptional: true }],
            },
        });

        expect(rows.find(scan('FBAN/FBIOS'), null)).toMatchObject([{ id: 'facebook' }]);
        expect(rows.find(scan('FBAN/OTHER'), null)).toEqual([]);
    });

    it('rejects a row whose fields contradict its signal', () => {
        expect(() =>
            compileMatcher<'a', unknown>({ a: { match: [{ product: 'A', skip: 1 }] } }),
        ).toThrow('skip without words');
        expect(() =>
            compileMatcher<'a', unknown>({ a: { match: [{ words: 'a', productIs: ['A'] }] } }),
        ).toThrow('productIs without a product');
        expect(() =>
            compileMatcher<'a', unknown>({
                a: { match: [{ product: 'A', versionFrom: 'x', versionPrefer: 'y' }] },
            }),
        ).toThrow('both versionFrom and versionPrefer');
        expect(() =>
            compileMatcher<'a', unknown>({
                a: { match: [{ product: 'A', versionOptional: true, versionRequired: true }] },
            }),
        ).toThrow('both versionOptional and versionRequired');
    });

    it('reads the version requirement from the catalog default', () => {
        const rows = { a: { match: ['A', { product: 'B', versionRequired: true as const }] } };
        const required = compileMatcher<'a', unknown>(rows);
        const optional = compileMatcher<'a', unknown>(rows, { versionDefault: 'optional' });
        expect(required.find(scan('A B/1'), null)).toHaveLength(1);
        expect(optional.find(scan('A B/1'), null)).toHaveLength(2);
        expect(required.find(scan('A B'), null)).toHaveLength(0);
        expect(optional.find(scan('A B'), null)).toHaveLength(1);
    });
});

describe('pick', () => {
    const beats = matcher.beats;

    it('prefers a specific candidate over a fallback one', () => {
        expect(
            pick([candidate('generic', { fallback: true }), candidate('special')], beats).id,
        ).toBe('special');
    });

    it('uses the fallback candidates when nothing is specific', () => {
        expect(pick([candidate('generic', { fallback: true })], beats).id).toBe('generic');
    });

    it('lets a row beat the rows it lists', () => {
        expect(pick([candidate('other'), candidate('special')], beats).id).toBe('special');
    });

    it('prefers the stronger source when ids conflict', () => {
        expect(pick([candidate('gated'), candidate('other', { source: 'hints' })], beats).id).toBe(
            'other',
        );
    });

    it('returns no id for an unresolved conflict and keeps the survivors', () => {
        const result = pick([candidate('gated'), candidate('other')], beats);

        expect(result.id).toBeNull();
        expect(result.survivors.map((item) => item.id).sort()).toEqual(['gated', 'other']);
    });

    it('returns no id without candidates', () => {
        expect(pick([], beats).id).toBeNull();
    });

    it('does not depend on candidate order', () => {
        const all = [
            candidate('generic', { fallback: true }),
            candidate('special'),
            candidate('other'),
            candidate('gated', { source: 'hints' }),
        ];
        const outcomes = new Set<string | null>();
        for (let shift = 0; shift < all.length; shift++) {
            const rotated = [...all.slice(shift), ...all.slice(0, shift)];
            outcomes.add(pick(rotated, beats).id);
            outcomes.add(pick([...rotated].reverse(), beats).id);
        }

        expect([...outcomes]).toHaveLength(1);
    });
});

describe('winnerSignal', () => {
    it('returns the signal for the picked id and ignores another id', () => {
        const picked = { product: 'Special' };
        const survivors = [
            candidate('other', { signal: { product: 'Other' } }),
            candidate('special', { signal: picked }),
        ];

        expect(winnerSignal('special', survivors)).toBe(picked);
        expect(winnerSignal('gated', survivors)).toBeNull();
        expect(winnerSignal(null, survivors)).toBeNull();
        expect(winnerSignal('other', [candidate('other')])).toBeNull();
    });
});

describe('strongestVersion', () => {
    it('takes the hint version when it names a different major', () => {
        const candidates = [
            candidate('special', { version: version('1.0') }),
            candidate('special', { source: 'hints', version: version('2.0') }),
            candidate('special', { source: 'hints', version: null }),
        ];

        expect(strongestVersion(candidates, 'special')).toEqual(version('2.0'));
        expect(strongestVersion(candidates, 'other')).toBeNull();
    });

    it('keeps User-Agent detail when the hint only names the major', () => {
        const candidates = [
            candidate('special', { version: version('150.0.0.0') }),
            candidate('special', { source: 'hints', version: version('150') }),
        ];

        expect(strongestVersion(candidates, 'special')).toEqual(version('150.0.0.0'));
    });

    it('uses a more detailed hint version', () => {
        const candidates = [
            candidate('special', { version: version('150.0.0.0') }),
            candidate('special', { source: 'hints', version: version('150.0.7339.80') }),
        ];

        expect(strongestVersion(candidates, 'special')).toEqual(version('150.0.7339.80'));
    });
});

describe('mergeVersion', () => {
    it('keeps the more detailed version when the majors agree', () => {
        expect(mergeVersion(version('150'), version('150.0.0.0'))).toEqual(version('150.0.0.0'));
    });

    it('keeps the preferred version when the majors differ', () => {
        expect(mergeVersion(version('151'), version('150.0.0.0'))).toEqual(version('151'));
    });

    it('keeps a more detailed preferred version', () => {
        expect(mergeVersion(version('150.0.7339.80'), version('150.0.0.0'))).toEqual(
            version('150.0.7339.80'),
        );
    });

    it('falls back to whichever side exists', () => {
        expect(mergeVersion(null, version('150'))).toEqual(version('150'));
        expect(mergeVersion(version('150'), null)).toEqual(version('150'));
        expect(mergeVersion(null, null)).toBeNull();
    });
});
