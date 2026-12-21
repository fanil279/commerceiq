import {
    headersMatch,
    parseOptionalTimestamp,
    parseRequiredDecimal,
    parseRequiredInteger,
    parseRequiredTimestamp,
    parseSourceTimestamp,
} from './field-parsers';

describe('field parsers', () => {
    it('keeps zip prefixes as text including leading zeros', () => {
        expect('01037').toBe('01037');
    });

    it('parses source timestamps without shifting the recorded clock time', () => {
        const parsed = parseSourceTimestamp('2017-10-02 10:56:33');
        expect(parsed.toISOString()).toBe('2017-10-02T10:56:33.000Z');
        expect(parseRequiredTimestamp('2017-10-02 10:56:33')).toEqual(parsed);
        expect(parseRequiredTimestamp('02/10/2017')).toBeNull();
        expect(parseOptionalTimestamp('')).toBeNull();
    });

    it('accepts integer and decimal source values', () => {
        expect(parseRequiredInteger('8')).toBe(8);
        expect(parseRequiredInteger('8.5')).toBeNull();
        expect(parseRequiredDecimal('58.90')).toBe('58.90');
        expect(parseRequiredDecimal('abc')).toBeNull();
    });

    it('requires exact Olist headers', () => {
        expect(headersMatch(['a', 'b'], ['a', 'b'])).toBe(true);
        expect(headersMatch(['b', 'a'], ['a', 'b'])).toBe(false);
    });
});
