import { eq } from 'drizzle-orm';
import { DEFAULT_RULES, type Rules } from '#lib/calc.ts';
import { db } from './db/index.ts';
import { settings } from './db/schema.ts';

const KEY = 'rules';

export function getRules(): Rules {
	const row = db.select().from(settings).where(eq(settings.key, KEY)).get();
	return row ? { ...DEFAULT_RULES, ...(JSON.parse(row.value) as Partial<Rules>) } : DEFAULT_RULES;
}

export function saveRules(rules: Rules) {
	const value = JSON.stringify(rules);
	db.insert(settings).values({ key: KEY, value }).onConflictDoUpdate({ target: settings.key, set: { value } }).run();
}
