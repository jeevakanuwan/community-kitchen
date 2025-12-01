import fs from 'fs/promises';
import path from 'path';

const dataDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../data');

async function ensureFile(fileName, defaultValue) {
  const filePath = path.join(dataDir, fileName);
  try {
    await fs.access(filePath);
  } catch {
    await fs.writeFile(filePath, JSON.stringify(defaultValue, null, 2));
  }
  return filePath;
}

export async function readJson(fileName, fallback = []) {
  const filePath = await ensureFile(fileName, fallback);
  const raw = await fs.readFile(filePath, 'utf-8');
  return JSON.parse(raw || JSON.stringify(fallback));
}

export async function writeJson(fileName, data) {
  const filePath = await ensureFile(fileName, data);
  await fs.writeFile(filePath, JSON.stringify(data, null, 2));
}

export function nextId(items) {
  const ids = items.map((item) => Number(item.id) || 0);
  const max = ids.length ? Math.max(...ids) : 0;
  return String(max + 1);
}
