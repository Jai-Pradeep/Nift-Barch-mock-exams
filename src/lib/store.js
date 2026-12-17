import { db } from './db';
import { PRESET_CONFIGS } from './examConfigs';

/** Load all exam patterns, seeding any built-in preset that is not stored yet. */
export async function loadConfigs() {
  const list = await db.all('configs');
  const ids = new Set(list.map((c) => c.id));
  for (const p of PRESET_CONFIGS) {
    if (!ids.has(p.id)) {
      await db.put('configs', structuredClone(p));
      list.push(structuredClone(p));
    }
  }
  const order = (c) => {
    const i = PRESET_CONFIGS.findIndex((p) => p.id === c.id);
    return i === -1 ? 1000 : i;
  };
  return list.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
}

export async function restorePreset(id) {
  const p = PRESET_CONFIGS.find((c) => c.id === id);
  if (p) await db.put('configs', structuredClone(p));
}

export async function deleteTestWithAttempts(testId) {
  const attempts = await db.all('attempts');
  for (const a of attempts.filter((x) => x.testId === testId)) await db.del('attempts', a.id);
  await db.del('tests', testId);
}
