import { ApiError } from './http.js';
import { isValidDateString } from './dates.js';

export const PAYMENT_METHODS = ['tunai', 'transfer_bank', 'qris_edc'];

export class FieldErrors {
    constructor() {
        this.errors = {};
    }

    add(field, message) {
        if (!(field in this.errors)) this.errors[field] = message;
    }

    throwIfAny() {
        if (Object.keys(this.errors).length > 0) {
            throw new ApiError(422, 'Data yang dikirim tidak valid.', this.errors);
        }
    }
}

// Aturan umum pembacaan field:
// - undefined  -> field tidak dikirim (dilewati jika partial, error jika wajib saat create)
// - null / ''  -> dianggap kosong (error jika wajib, null jika opsional)

export function readString(errs, body, field, label, { required = false, partial = false, max } = {}) {
    const value = body[field];
    if (value === undefined) {
        if (required && !partial) errs.add(field, `${label} wajib diisi.`);
        return undefined;
    }
    if (value === null || (typeof value === 'string' && value.trim() === '')) {
        if (required) {
            errs.add(field, `${label} wajib diisi.`);
            return undefined;
        }
        return null;
    }
    if (typeof value !== 'string') {
        errs.add(field, `${label} harus berupa teks.`);
        return undefined;
    }
    const text = value.trim();
    if (max && text.length > max) {
        errs.add(field, `${label} maksimal ${max} karakter.`);
        return undefined;
    }
    return text;
}

export function readInteger(errs, body, field, label, { required = false, partial = false, min, max } = {}) {
    const value = body[field];
    if (value === undefined || value === null || value === '') {
        if (required && !partial) errs.add(field, `${label} wajib diisi.`);
        else if (required && partial && value !== undefined) errs.add(field, `${label} wajib diisi.`);
        return undefined;
    }
    let number;
    if (typeof value === 'number') number = value;
    else if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) number = Number(value.trim());
    else number = NaN;

    if (!Number.isSafeInteger(number)) {
        errs.add(field, `${label} harus berupa bilangan bulat.`);
        return undefined;
    }
    if (min !== undefined && number < min) {
        errs.add(field, min === 1 ? `${label} harus lebih dari 0.` : `${label} minimal ${min}.`);
        return undefined;
    }
    if (max !== undefined && number > max) {
        errs.add(field, `${label} maksimal ${max}.`);
        return undefined;
    }
    return number;
}

export function readEnum(errs, body, field, label, allowed, { required = false, partial = false } = {}) {
    const value = body[field];
    if (value === undefined || value === null || value === '') {
        if (required && !partial) errs.add(field, `${label} wajib diisi.`);
        else if (required && partial && value !== undefined) errs.add(field, `${label} wajib diisi.`);
        return undefined;
    }
    if (!allowed.includes(value)) {
        errs.add(field, `${label} harus salah satu dari: ${allowed.join(', ')}.`);
        return undefined;
    }
    return value;
}

export function readBoolean(errs, body, field, label) {
    const value = body[field];
    if (value === undefined) return undefined;
    if (typeof value !== 'boolean') {
        errs.add(field, `${label} harus berupa true atau false.`);
        return undefined;
    }
    return value;
}

export function readDate(errs, body, field, label, { required = false, partial = false } = {}) {
    const value = body[field];
    if (value === undefined || value === null || value === '') {
        if (required && !partial) errs.add(field, `${label} wajib diisi.`);
        else if (required && partial && value !== undefined) errs.add(field, `${label} wajib diisi.`);
        return undefined;
    }
    if (!isValidDateString(value)) {
        errs.add(field, `${label} harus berformat YYYY-MM-DD dan merupakan tanggal yang valid.`);
        return undefined;
    }
    return value;
}

export function readPassword(errs, body, { required = false } = {}) {
    const value = body.password;
    if (value === undefined || value === null || value === '') {
        if (required) errs.add('password', 'Password wajib diisi.');
        return undefined;
    }
    if (typeof value !== 'string') {
        errs.add('password', 'Password harus berupa teks.');
        return undefined;
    }
    if (value.length < 8) {
        errs.add('password', 'Password minimal 8 karakter.');
        return undefined;
    }
    if (value.length > 72) {
        errs.add('password', 'Password maksimal 72 karakter.');
        return undefined;
    }
    return value;
}

export function readEmail(errs, body, field = 'email') {
    const value = readString(errs, body, field, 'Email', { max: 120 });
    if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        errs.add(field, 'Format email tidak valid.');
        return undefined;
    }
    return value;
}

// Daftar ID kamar: minimal 1, bilangan bulat positif, tanpa duplikat.
export function readIdArray(errs, body, field, label, { required = false, partial = false } = {}) {
    const value = body[field];
    if (value === undefined) {
        if (required && !partial) errs.add(field, `${label} wajib diisi.`);
        return undefined;
    }
    if (!Array.isArray(value) || value.length === 0) {
        errs.add(field, `${label} wajib berisi minimal 1 item.`);
        return undefined;
    }
    const ids = value.map((item) => (typeof item === 'string' && /^\d+$/.test(item) ? Number(item) : item));
    if (!ids.every((id) => Number.isSafeInteger(id) && id > 0)) {
        errs.add(field, `${label} harus berisi ID berupa bilangan bulat positif.`);
        return undefined;
    }
    if (new Set(ids).size !== ids.length) {
        errs.add(field, `${label} tidak boleh berisi item yang sama lebih dari sekali.`);
        return undefined;
    }
    return ids;
}

// Parameter query string opsional (mis. ?status=dipesan) yang harus salah satu dari daftar.
export function queryEnum(searchParams, name, allowed, label) {
    const value = searchParams.get(name);
    if (!value) return undefined;
    if (!allowed.includes(value)) {
        throw new ApiError(422, `${label} harus salah satu dari: ${allowed.join(', ')}.`);
    }
    return value;
}

export function queryDate(searchParams, name, label) {
    const value = searchParams.get(name);
    if (!value) return undefined;
    if (!isValidDateString(value)) {
        throw new ApiError(422, `${label} harus berformat YYYY-MM-DD dan merupakan tanggal yang valid.`);
    }
    return value;
}

export function queryId(searchParams, name, label) {
    const value = searchParams.get(name);
    if (!value) return undefined;
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) <= 0) {
        throw new ApiError(422, `${label} harus berupa ID yang valid.`);
    }
    return Number(value);
}
