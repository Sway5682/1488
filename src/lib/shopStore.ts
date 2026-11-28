const STORAGE_KEY = 'aliexpress-tracker:shops';
const SCREENSHOT_KEY_PREFIX = 'aliexpress-tracker:screenshot:';

export interface Shop {
  id: string;
  platform: string;
  shop_name: string;
  seller_name: string;
  item_name: string;
  screenshot_path: string;
  recipient_full_name: string;
  recipient_phone: string;
  recipient_address: string;
  payment_method: string;
  hung_amount: number;
  sent_amount: number;
  arrived_amount: number;
  hung_at: string | null;
  sent_at: string | null;
  arrived_at: string | null;
  refund_method: string;
  status: string;
  created_at: string;
}

function readShops(): Shop[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Shop[]) : [];
  } catch {
    return [];
  }
}

function writeShops(shops: Shop[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(shops));
}

export function listShops(): Shop[] {
  return readShops().sort(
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
  const shop = readShops().find((item) => item.id === id);
  if (shop?.screenshot_path) deleteScreenshot(shop.screenshot_path);
  writeShops(readShops().filter((item) => item.id !== id));
}

export async function saveScreenshot(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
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
    // ignore storage failures on cleanup
  }
}
