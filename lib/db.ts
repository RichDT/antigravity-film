import { attachDatabasePool } from '@vercel/functions';
import { Pool, type QueryResult } from 'pg';

// The database accepts 200 connections across every running copy of the site, so each copy takes few and
// hands them back quickly. Extra reads wait their turn for one of these.
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
    max: 3,
    idleTimeoutMillis: 5000,
});
// Vercel freezes an idle copy, and its timers with it, so without this it would keep its connections open
attachDatabasePool(pool);
// An idle connection dropped by the server is replaced on the next read; unhandled, it would crash the process
pool.on('error', err => console.warn('Idle database connection dropped:', err.message));

const RETRY_DELAYS_MS = [300, 800, 1800, 3500];
/** The database turned the connection away before running anything, so trying again is safe, for writes too. */
const wasTurnedAway = (e: unknown) => /EMAXCONN|max client connections|too many (clients|connections)/i.test((e as Error)?.message ?? '');

async function run(text: string, params?: any[]): Promise<QueryResult<any>> {
    for (const delay of RETRY_DELAYS_MS) {
        try {
            return await pool.query(text, params);
        } catch (e) {
            if (!wasTurnedAway(e)) throw e;
            await new Promise(resolve => setTimeout(resolve, delay * (0.75 + Math.random() / 2)));
        }
    }
    return pool.query(text, params);
}

export async function query(text: string, params?: any[]) {
    const start = Date.now();
    const res = await run(text, params);
    const duration = Date.now() - start;
    // console.log('executed query', { text, duration, rows: res.rowCount });
    return res;
}

import { unstable_cache } from 'next/cache';

// Cached database reads. The cache key includes the site's data version (bumped after every admin write,
// lib/refresh-site.ts), so reads made after a write are fresh. No cache tag: a shared tag would make every
// page on the site depend on it, and clearing it would mark all ~37,000 pages stale at once.
export const cachedQuery = unstable_cache(
    async (text: string, paramsStr?: string, _dataVersion?: string) => {
        const params = paramsStr ? JSON.parse(paramsStr) : undefined;
        const res = await run(text, params);
        return { rows: res.rows, rowCount: res.rowCount };
    },
    ['cached-db-query-v3'],
    // a week, to match the film and person pages: the data version in the key makes any write show up at once,
    // and a shorter time here would pull those pages back to refreshing daily
    { revalidate: 604800 }
);

// The version is read at most every few seconds per server instance
let versionMemo = { value: '0', at: 0 };
async function dataVersion(): Promise<string> {
    if (Date.now() - versionMemo.at < 3000) return versionMemo.value;
    try {
        const res = await run('SELECT version FROM site_data_version WHERE id = 1');
        versionMemo = { value: String(res.rows[0]?.version ?? 0), at: Date.now() };
    } catch {
        versionMemo = { value: versionMemo.value, at: Date.now() };
    }
    return versionMemo.value;
}

/** After an admin write: later cached reads miss the cache and see the change. */
export async function bumpDataVersion() {
    const res = await run('UPDATE site_data_version SET version = version + 1, updated_at = now() WHERE id = 1 RETURNING version');
    versionMemo = { value: String(res.rows[0]?.version ?? Date.now()), at: Date.now() };
}

export async function queryCached(text: string, params?: any[]) {
    return await cachedQuery(text, params ? JSON.stringify(params) : undefined, await dataVersion());
}
