import path from 'node:path';
import { ESLint } from 'eslint';

// Lints a text buffer in place of `src/core/scan.ts` with the repository's real config, so the
// test fails when someone weakens the `src` bans. The path must be a tracked file, because the
// type-aware parser only accepts files that the TypeScript project contains.
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const FILE = path.join(ROOT, 'src', 'core', 'scan.ts');
const eslint = new ESLint({ cwd: ROOT });

async function ruleIds(code: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath: FILE });
    return (result?.messages ?? []).map((message) => message.ruleId ?? 'parse-error');
}

describe('src lint bans', () => {
    // The first type-aware lint of a run can return no messages while the project loads, so a
    // throwaway call comes first. Without it the first case fails in a full suite run.
    beforeAll(async () => {
        await ruleIds('export const warm = 1;\n');
    });

    it.each([
        ['a regex literal', 'export const r = /x/;'],
        ['new RegExp', "export const r = new RegExp('a');"],
        ['RegExp without new', "export const r = RegExp('a');"],
        ['new globalThis.RegExp', "export const r = new globalThis.RegExp('a');"],
        ['Reflect.construct', "export const r = Reflect.construct(RegExp, ['a']);"],
        ['a RegExp parameter with test', 'export const f = (r: RegExp, s: string) => r.test(s);'],
        ['a RegExp parameter with exec', 'export const f = (r: RegExp, s: string) => r.exec(s);'],
        ['a RegExp parameter with split', 'export const f = (r: RegExp, s: string) => s.split(r);'],
        ['String.prototype.match', "export const f = (s: string) => s.match('a');"],
    ])('rejects %s', async (_, code) => {
        expect(await ruleIds(code)).toContain('no-restricted-syntax');
    });

    it('rejects a non-null assertion', async () => {
        const code = 'export const f = (s: string | null) => s!;';
        expect(await ruleIds(code)).toContain('@typescript-eslint/no-non-null-assertion');
    });

    it('accepts clean code', async () => {
        const code = "export const f = (s: string) => s.includes('a');\n";
        expect(await ruleIds(code)).toEqual([]);
    });
});
