export class AgentError extends Error {
    public readonly status: number;

    constructor(status: number, message: string) {
        super(message);
        this.name = 'AgentError';
        this.status = status;
    }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function assertNonEmptyString(value: unknown, fieldName: string): string {
    if (typeof value !== 'string' || !value.trim()) {
        throw new AgentError(400, `${fieldName} must be a non-empty string`);
    }
    return value.trim();
}

export function asOptionalTrimmedString(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
}

export function assertUuid(value: unknown, fieldName: string): string {
    const str = assertNonEmptyString(value, fieldName);
    if (!UUID_RE.test(str)) {
        throw new AgentError(400, `${fieldName} must be a valid UUID`);
    }
    return str;
}

export function asOptionalUuid(value: unknown, fieldName: string): string | undefined {
    if (value === undefined || value === null || value === '') return undefined;
    return assertUuid(value, fieldName);
}

export function assertIsoDate(value: unknown, fieldName: string): string {
    const str = assertNonEmptyString(value, fieldName);
    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) {
        throw new AgentError(400, `${fieldName} must be a valid ISO-8601 date/time string`);
    }
    return parsed.toISOString();
}

export function asOptionalPositiveNumber(value: unknown, fieldName: string): number | undefined {
    if (value === undefined || value === null || value === '') return undefined;
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) {
        throw new AgentError(400, `${fieldName} must be a positive number`);
    }
    return num;
}

export function asOptionalFiniteNumber(value: unknown, fieldName: string): number | undefined {
    if (value === undefined || value === null || value === '') return undefined;
    const num = Number(value);
    if (!Number.isFinite(num)) {
        throw new AgentError(400, `${fieldName} must be a finite number`);
    }
    return num;
}

export function asStringArray(value: unknown, fieldName: string): string[] {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value)) {
        throw new AgentError(400, `${fieldName} must be an array`);
    }
    return value.map((item) => assertNonEmptyString(item, `${fieldName}[]`));
}
