// Pembantu kecil untuk menyusun query dinamis dengan parameterized query.

// Menyusun klausa WHERE. Gunakan '?' sebagai placeholder (boleh lebih dari satu
// '?' untuk nilai yang sama).
export class Where {
    constructor() {
        this.parts = [];
        this.values = [];
    }

    add(condition, value) {
        this.values.push(value);
        const index = this.values.length;
        this.parts.push(condition.replace(/\?/g, `$${index}`));
    }

    get sql() {
        return this.parts.length ? `WHERE ${this.parts.join(' AND ')}` : '';
    }
}

// Menyusun "kolom = $n, ..." untuk UPDATE dari objek; nilai undefined dilewati.
export function buildSet(fields, startIndex = 1) {
    const sets = [];
    const values = [];
    for (const [column, value] of Object.entries(fields)) {
        if (value === undefined) continue;
        values.push(value);
        sets.push(`${column} = $${startIndex + values.length - 1}`);
    }
    return { sets, values };
}
