/**
 * Helper to safely localize a key, falling back to a default string if the key is not found.
 */
export function localize(key: string, fallback?: string): string;
export function localize(key: string | null | undefined, fallback?: string | null): string | null;
export function localize(key: string | null | undefined, fallback?: string | null): string | null {
    const defaultStr = fallback !== undefined ? fallback : key;
    if (!key) return defaultStr ?? '';
    if (!game.i18n) return defaultStr ?? null;
    if (game.i18n.has(key)) {
        return game.i18n.localize(key) ?? defaultStr ?? null;
    }
    const val = game.i18n.localize?.(key);
    return (Boolean(val) && val !== key) ? val : (defaultStr ?? null);
}

/**
 * Helper to safely format a localized template string with data variables.
 */
export function format(key: string, data: Record<string, unknown> = {}, fallback?: string): string {
    const defaultStr = fallback !== undefined ? fallback : key;
    if (!key) return defaultStr ?? '';
    if (game.i18n?.format) {
        if (game.i18n.has(key)) {
            return game.i18n.format(key, data);
        }
        const val = game.i18n.format(key, data);
        if (val && val !== key) return val;
    }
    let str = localize(key, fallback);
    if (!str || str === key) {
        str = defaultStr;
    }
    if (data && str) {
        return str.replace(/\{(\w+)\}/g, (match: string, p1: string) => String(data[p1] ?? match));
    }
    return str;
}

/**
 * Checks whether a value is a non-null object (excluding primitives).
 */
export function isObjectRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && value !== undefined && Object(value) === value && !Array.isArray(value);
}

/**
 * Recursively freezes an object, its nested objects, and arrays.
 * Handles circular references safely via WeakSet.
 */
export function deepFreeze<T>(obj: T, seen: WeakSet<object> = new WeakSet()): Readonly<T> {
    if (obj === null || obj === undefined || Object(obj) !== obj) {
        return obj;
    }
    const target = obj as unknown as object;
    if (seen.has(target)) {
        return obj;
    }
    seen.add(target);
    Object.freeze(target);
    for (const key of Reflect.ownKeys(target)) {
        const val = (target as Record<string | symbol, unknown>)[key];
        if (val !== null && val !== undefined && Object(val) === val && !Object.isFrozen(val)) {
            deepFreeze(val, seen);
        }
    }
    return obj;
}

/**
 * Strips HTML tags and normalizes whitespace into a plain display label.
 */
export function stripHtmlToText(raw: string): string {
    if (!raw) return '';
    return raw
        .replace(/<\/?(?:p|div|br|li|tr|h[1-6])\b[^>]*>/gi, ' ')
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/\s+/g, ' ')
        .trim();
}
