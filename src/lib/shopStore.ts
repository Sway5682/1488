const STORAGE_KEY = 'aliexpress-tracker:shops';
const TRASH_STORAGE_KEY = 'aliexpress-tracker:trash';
const SCREENSHOT_KEY_PREFIX = 'aliexpress-tracker:screenshot:';
const EVIDENCE_KEY_PREFIX = 'aliexpress-tracker:evidence:';

export interface Shop {
  id: string;
  platform: string;
  shop_name: string;
  seller_name: string;
  item_name: string;
  screenshot_path: string;
  recipient_first_name: string;
  recipient_last_name: string;
  recipient_phone: string;
  recipient_email: string;
  recipient_address: string;
  recipient_zip: string;
  payment_method: string;
  hung_amount: number;
  hung_currency: string;
  sent_amount: number;
  sent_currency: string;
  hung_at: string | null;
  sent_at: string | null;
  warmup_amount: number;
  warmup_currency: string;
  warmup_units: number;
  warmup_at: string | null;
  warmup_sent_at: string | null;
  refund_method: string;
  refund_reason: string;
  evidence_path: string;
  evidence_paths: string[];
  evidence_caption: string;
  arbitration_amount: number;
  status: string;
  created_at: string;
}

function normalizeShops(parsed: unknown): Shop[] {
  if (!Array.isArray(parsed)) return [];
  return (parsed as Shop[]).map((shop) => ({
    ...shop,
    recipient_first_name: shop.recipient_first_name ?? (shop as Shop & { recipient_full_name?: string }).recipient_full_name ?? '',
    recipient_last_name: shop.recipient_last_name ?? '',
    recipient_zip: shop.recipient_zip ?? '',
    recipient_email: shop.recipient_email ?? '',
    hung_currency: shop.hung_currency ?? 'UAH',
    sent_currency: shop.sent_currency ?? 'UAH',
    warmup_amount: shop.warmup_amount ?? 0,
    warmup_currency: shop.warmup_currency ?? 'UAH',
    warmup_units: shop.warmup_units ?? 0,
    warmup_at: shop.warmup_at ?? null,
    warmup_sent_at: shop.warmup_sent_at ?? null,
    refund_method: shop.refund_method ?? '',
    refund_reason: shop.refund_reason ?? '',
    evidence_path: shop.evidence_path ?? '',
    evidence_paths: shop.evidence_paths ?? (shop.evidence_path ? [shop.evidence_path] : []),
    evidence_caption: shop.evidence_caption ?? '',
    arbitration_amount: shop.arbitration_amount ?? 0,
  }));
}

function readStoredShops(key: string): Shop[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? normalizeShops(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

function readShops(): Shop[] {
  return readStoredShops(STORAGE_KEY);
}

function readTrash(): Shop[] {
  return readStoredShops(TRASH_STORAGE_KEY);
}

function writeShops(shops: Shop[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(shops));
}

function writeTrash(shops: Shop[]) {
  localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(shops));
}

export function listShops(): Shop[] {
  return readShops().sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export function listTrash(): Shop[] {
  return readTrash().sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export function addShop(payload: Omit<Shop, 'id' | 'created_at'>): Shop {
  const shop: Shop = {
    ...payload,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };
  writeShops([shop, ...readShops()]);
  return shop;
}

export function updateShop(id: string, payload: Partial<Omit<Shop, 'id' | 'created_at'>>): void {
  writeShops(readShops().map((shop) => (shop.id === id ? { ...shop, ...payload } : shop)));
}

export function deleteShop(id: string): void {
  const shops = readShops();
  const shop = shops.find((item) => item.id === id);
  if (!shop) return;
  writeShops(shops.filter((item) => item.id !== id));
  writeTrash([shop, ...readTrash().filter((item) => item.id !== id)]);
}

export function restoreShop(id: string): void {
  const trash = readTrash();
  const shop = trash.find((item) => item.id === id);
  if (!shop) return;
  writeTrash(trash.filter((item) => item.id !== id));
  writeShops([shop, ...readShops().filter((item) => item.id !== id)]);
}

export async function saveScreenshot(file: File): Promise<string> {
  const dataUrl = await fileToDataUrl(file);
  const path = crypto.randomUUID();
  localStorage.setItem(SCREENSHOT_KEY_PREFIX + path, dataUrl);
  return path;
}

export function getScreenshot(path: string): string {
  try {
    return localStorage.getItem(SCREENSHOT_KEY_PREFIX + path) ?? '';
  } catch {
    return '';
  }
}

export function deleteScreenshot(path: string): void {
  try {
    localStorage.removeItem(SCREENSHOT_KEY_PREFIX + path);
  } catch {
    // ignore
  }
}

export async function saveEvidence(file: File): Promise<string> {
  const dataUrl = await fileToDataUrl(file);
  const path = crypto.randomUUID();
  localStorage.setItem(EVIDENCE_KEY_PREFIX + path, dataUrl);
  return path;
}

export function getEvidence(path: string): string {
  try {
    return localStorage.getItem(EVIDENCE_KEY_PREFIX + path) ?? '';
  } catch {
    return '';
  }
}

export function deleteEvidence(path: string): void {
  try {
    localStorage.removeItem(EVIDENCE_KEY_PREFIX + path);
  } catch {
    // ignore
  }
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
