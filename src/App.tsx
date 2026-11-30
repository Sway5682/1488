import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FocusEvent, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import {
  ChevronDown, Clock3, Coins, ExternalLink, Flame, Gavel, ImagePlus, Inbox, Loader2,
  MoreHorizontal, MapPin, Pencil, Phone, Plus, RotateCcw, Send, ShoppingBag, Store, Sun,
  Moon, Trash2, Upload, UserRound, X,
} from 'lucide-react';
import {
  addShop, deleteEvidence, deleteScreenshot, deleteShop, getEvidence, getScreenshot,
  listShops, listTrash, restoreShop, saveEvidence, saveScreenshot, updateShop, type Shop,
} from '@/lib/shopStore';

const REFUND_METHODS = ['Отказ от рефаунда', 'Полный рефаунд', 'Частичный рефаунд'] as const;
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

type FormState = {
  seller_name: string;
  item_name: string;
  screenshot_path: string;
  recipient_first_name: string;
  recipient_last_name: string;
  recipient_phone: string;
  recipient_email: string;
  recipient_address: string;
  recipient_zip: string;
  hung_amount: string;
  hung_currency: string;
  hung_at: string;
  sent_at: string;
  warmup_amount: string;
  warmup_currency: string;
  warmup_units: string;
  warmup_at: string;
  warmup_sent_at: string;
  refund_method: string;
  refund_reason: string;
  evidence_path: string;
  evidence_paths: string[];
  evidence_caption: string;
  arbitration_amount: string;
  status: string;
};

const emptyForm: FormState = {
  seller_name: '', item_name: '', screenshot_path: '', recipient_first_name: '',
  recipient_last_name: '', recipient_phone: '', recipient_email: '', recipient_address: '',
  recipient_zip: '', hung_amount: '', hung_currency: 'UAH', hung_at: '', sent_at: '',
  warmup_amount: '', warmup_currency: 'UAH', warmup_units: '', warmup_at: '', warmup_sent_at: '',
  refund_method: '', refund_reason: '', evidence_path: '', evidence_paths: [],
  evidence_caption: '', arbitration_amount: '', status: 'Активный',
};

const statusStyles: Record<string, string> = {
  Активный: 'bg-amber-50 text-amber-700 ring-amber-200',
  Отправлен: 'bg-sky-50 text-sky-700 ring-sky-200',
  Доехал: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Рефанд: 'bg-rose-50 text-rose-700 ring-rose-200',
};

const statusLabels: Record<string, string> = {
  Активный: 'Успешно повешен',
  Отправлен: 'В транзите',
  Доехал: 'На отделении',
  Рефанд: 'Решено',
};

function money(value: number, showDecimals = true) {
  return value.toLocaleString('ru-RU', showDecimals
    ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
    : { maximumFractionDigits: 0 });
}

function displayAmount(valueUah: number, showDecimals: boolean) {
  return '₴' + money(valueUah, showDecimals);
}

function orderAmount(amount: number, currency: string, exchangeRate: number, showDecimals: boolean) {
  const valueUah = currency === 'USD' ? amount * exchangeRate : amount;
  return displayAmount(valueUah, showDecimals);
}

function fieldClassName() {
  return 'mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none transition duration-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:border-emerald-400';
}

function toLocalInputValue(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toIsoValue(value: string) {
  if (!value) return null;
  const match = value.match(/^(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2})$/);
  const date = match ? new Date(`${match[3]}-${match[2]}-${match[1]}T${match[4]}:${match[5]}`) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function formatDateTimeInput(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 12);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8), digits.slice(8, 10), digits.slice(10, 12)];
  let formatted = parts[0];
  if (parts[1]) formatted += `.${parts[1]}`;
  if (parts[2]) formatted += `.${parts[2]}`;
  if (parts[3]) formatted += ` ${parts[3]}`;
  if (parts[4]) formatted += `:${parts[4]}`;
  return formatted;
}

function formatDateTime(value: string | null) {
  if (!value) return '00:00';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '00:00' : new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(date);
}

function formatPhone(digits: string) {
  const clean = digits.replace(/\D/g, '').replace(/^380/, '').slice(0, 9);
  if (!clean) return '';
  const groups = [clean.slice(0, 2), clean.slice(2, 5), clean.slice(5, 7), clean.slice(7, 9)].filter(Boolean);
  return `+380 ${groups.join(' ')}`;
}

function extractPhone(value: string) {
  return value.replace(/\D/g, '').replace(/^380/, '').slice(0, 9);
}

function formatPhoneMask(digits: string) {
  const clean = extractPhone(digits);
  const masked = clean + 'X'.repeat(9 - clean.length);
  return '+380 ' + [masked.slice(0, 3), masked.slice(3, 6), masked.slice(6, 9)].join(' ');
}

export default function App() {
  const [shops, setShops] = useState<Shop[]>(() => listShops());
  const [trash, setTrash] = useState<Shop[]>(() => listTrash());
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState('');
  const [screenshotRemoved, setScreenshotRemoved] = useState(false);
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [evidencePreviews, setEvidencePreviews] = useState<string[]>([]);
  const [evidenceRemoved, setEvidenceRemoved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuMounted, setMenuMounted] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [exchangeRate, setExchangeRate] = useState(() => Number(localStorage.getItem('aliexpress-tracker:usd-rate')) || 42);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('aliexpress-tracker:dark-mode') === 'true');
  const [showDecimals, setShowDecimals] = useState(() => localStorage.getItem('aliexpress-tracker:show-decimals') !== 'false');

  useEffect(() => localStorage.setItem('aliexpress-tracker:usd-rate', String(exchangeRate)), [exchangeRate]);
  useEffect(() => localStorage.setItem('aliexpress-tracker:dark-mode', String(darkMode)), [darkMode]);
  useEffect(() => localStorage.setItem('aliexpress-tracker:show-decimals', String(showDecimals)), [showDecimals]);
  useEffect(() => {
    if (!menuMounted) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) closeMenu();
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [menuMounted]);
  useEffect(() => () => {
    if (menuCloseTimer.current) clearTimeout(menuCloseTimer.current);
  }, []);

  const totals = useMemo(() => shops.reduce((acc, shop) => {
    acc.hungUah += shop.hung_currency === 'USD' ? Number(shop.hung_amount) * exchangeRate : Number(shop.hung_amount);
    acc.warmupUah += shop.warmup_currency === 'USD' ? Number(shop.warmup_amount) * exchangeRate : Number(shop.warmup_amount);
    acc.arbitration += Number(shop.arbitration_amount);
    return acc;
  }, { hungUah: 0, warmupUah: 0, arbitration: 0 }), [shops, exchangeRate]);

  const hungTotalUah = totals.hungUah;
  const warmupTotalUah = totals.warmupUah;
  const turnoverUah = hungTotalUah + warmupTotalUah;

  function resetUploads() {
    setScreenshotFile(null); setScreenshotPreview(''); setScreenshotRemoved(false);
    setEvidenceFiles([]); setEvidencePreviews([]); setEvidenceRemoved(false);
  }

  function closeModal() { setModalOpen(false); resetUploads(); }

  function closeMenu() {
    setMenuOpen(false);
    setTrashOpen(false);
    if (menuCloseTimer.current) clearTimeout(menuCloseTimer.current);
    menuCloseTimer.current = setTimeout(() => setMenuMounted(false), 140);
  }

  function toggleMenu() {
    if (menuOpen) {
      closeMenu();
      return;
    }
    if (menuCloseTimer.current) clearTimeout(menuCloseTimer.current);
    setMenuMounted(true);
    setMenuOpen(true);
  }

  function openAdd() { closeMenu(); setEditingId(null); setForm({ ...emptyForm }); resetUploads(); setModalOpen(true); }

  function openEdit(shop: Shop) {
    closeMenu();
    setEditingId(shop.id);
    setForm({
      seller_name: shop.seller_name, item_name: shop.item_name, screenshot_path: shop.screenshot_path,
      recipient_first_name: shop.recipient_first_name, recipient_last_name: shop.recipient_last_name,
      recipient_phone: extractPhone(shop.recipient_phone), recipient_email: shop.recipient_email ?? '',
      recipient_address: shop.recipient_address, recipient_zip: shop.recipient_zip,
      hung_amount: String(shop.hung_amount || ''), hung_currency: shop.hung_currency || 'UAH',
      hung_at: toLocalInputValue(shop.hung_at), sent_at: toLocalInputValue(shop.sent_at),
      warmup_amount: String(shop.warmup_amount || ''), warmup_currency: shop.warmup_currency || 'UAH',
      warmup_units: String(shop.warmup_units || ''), warmup_at: toLocalInputValue(shop.warmup_at), warmup_sent_at: toLocalInputValue(shop.warmup_sent_at),
      refund_method: shop.refund_method || '', refund_reason: shop.refund_reason ?? '',
      evidence_path: shop.evidence_path, evidence_paths: shop.evidence_paths ?? (shop.evidence_path ? [shop.evidence_path] : []),
      evidence_caption: shop.evidence_caption ?? '', arbitration_amount: String(shop.arbitration_amount || ''), status: shop.status,
    });
    resetUploads(); setModalOpen(true);
    if (shop.screenshot_path) setScreenshotPreview(getScreenshot(shop.screenshot_path));
    const paths = shop.evidence_paths ?? (shop.evidence_path ? [shop.evidence_path] : []);
    setEvidencePreviews(paths.map(getEvidence).filter(Boolean));
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>, kind: 'lot' | 'evidence') {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;
    if (files.some((file) => !ALLOWED_IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_SIZE)) {
      setError('Выберите JPG, PNG или WEBP размером до 10 МБ'); event.target.value = ''; return;
    }
    setError(null);
    if (kind === 'lot') { setScreenshotFile(files[0]); setScreenshotPreview(URL.createObjectURL(files[0])); setScreenshotRemoved(false); }
    else { setEvidenceFiles(files); setEvidencePreviews(files.map((file) => URL.createObjectURL(file))); setEvidenceRemoved(false); }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.seller_name.trim() || !form.item_name.trim()) return;
    const arrivedOrRefunded = form.status === 'Доехал' || form.status === 'Рефанд';
    if (form.refund_method && !arrivedOrRefunded) {
      setError('Рефаунд доступен только после статуса «На отделении».');
      return;
    }
    if (form.status === 'Рефанд' && !form.refund_method) {
      setError('Для статуса «Решено» выберите вариант рефаунда или отказ от него.');
      return;
    }
    if (form.refund_method === 'Отказ от рефаунда' && !form.refund_reason.trim()) return;
    setSaving(true);
    let newLotPath = ''; let newEvidencePaths: string[] = [];
    try {
      if (screenshotRemoved && form.screenshot_path) deleteScreenshot(form.screenshot_path);
      if (screenshotFile) { if (form.screenshot_path) deleteScreenshot(form.screenshot_path); newLotPath = await saveScreenshot(screenshotFile); }
      const previousEvidencePaths = form.evidence_paths.length ? form.evidence_paths : (form.evidence_path ? [form.evidence_path] : []);
      if (evidenceRemoved) previousEvidencePaths.forEach(deleteEvidence);
      if (evidenceFiles.length) { previousEvidencePaths.forEach(deleteEvidence); newEvidencePaths = await Promise.all(evidenceFiles.map(saveEvidence)); }
      const evidencePaths = evidenceRemoved ? [] : (newEvidencePaths.length ? newEvidencePaths : previousEvidencePaths);
      const payload = {
        platform: 'AliExpress', shop_name: 'AliExpress', seller_name: form.seller_name.trim(), item_name: form.item_name.trim(),
        screenshot_path: screenshotRemoved ? '' : newLotPath || form.screenshot_path,
        recipient_first_name: form.recipient_first_name.trim(), recipient_last_name: form.recipient_last_name.trim(),
        recipient_phone: form.recipient_phone.trim(), recipient_email: form.recipient_email.trim(), recipient_address: form.recipient_address.trim(), recipient_zip: form.recipient_zip.trim(),
        payment_method: 'Карта', hung_amount: Number(form.hung_amount) || 0, hung_currency: 'UAH', sent_amount: 0, sent_currency: 'UAH',
        hung_at: toIsoValue(form.hung_at), sent_at: toIsoValue(form.sent_at), warmup_amount: Number(form.warmup_amount) || 0, warmup_currency: 'UAH',
        warmup_units: Number(form.warmup_units) || 0, warmup_at: toIsoValue(form.warmup_at), warmup_sent_at: toIsoValue(form.warmup_sent_at), refund_method: form.refund_method, refund_reason: form.refund_reason.trim(),
        evidence_path: evidencePaths[0] ?? '', evidence_paths: evidencePaths, evidence_caption: form.evidence_caption.trim(), arbitration_amount: Number(form.arbitration_amount) || 0, status: form.status,
      };
      if (editingId) updateShop(editingId, payload); else addShop(payload);
      setShops(listShops()); closeModal();
    } catch (cause) {
      console.error('shop save failed', cause); if (newLotPath) deleteScreenshot(newLotPath); newEvidencePaths.forEach(deleteEvidence);
      setError('Не удалось сохранить запись. Проверьте данные и попробуйте ещё раз.');
    } finally { setSaving(false); }
  }

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-neutral-100 text-neutral-900 transition-colors duration-500 dark:bg-neutral-950 dark:text-neutral-100">
        <header className="border-b border-neutral-200 bg-white transition-colors duration-500 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
            <h1 className="text-xl font-semibold tracking-tight">AliExpress tracker</h1>
            <div className="flex items-center gap-2">
              <button onClick={openAdd} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-emerald-700 active:scale-95"><Plus size={18} />Добавить заказ</button>
              <div ref={menuRef} className="relative">
                <button onClick={toggleMenu} aria-label="Открыть меню" aria-expanded={menuOpen} className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-600 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-sky-300 hover:bg-sky-50 active:scale-95 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"><MoreHorizontal size={20} /></button>
                {menuMounted && <div className={`${menuOpen ? 'animate-popover-in' : 'animate-popover-out'} absolute right-0 top-full z-30 mt-2 w-72 rounded-2xl border border-neutral-200 bg-white p-2 shadow-xl dark:border-neutral-700 dark:bg-neutral-800`}>
                  <div className="rounded-xl bg-neutral-50 p-3 dark:bg-neutral-900">
                    <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-300">Курс доллара к гривне</label>
                    <input type="number" min="0.01" step="0.01" value={exchangeRate} onChange={(event) => setExchangeRate(Number(event.target.value) || 0)} onWheel={(event) => event.currentTarget.blur()} className={fieldClassName()} />
                  </div>
                  <ToggleRow icon={<Coins size={16} />} label="Показывать копейки" checked={showDecimals} onChange={() => setShowDecimals((value) => !value)} />
                  <button onClick={() => setDarkMode((mode) => !mode)} className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition hover:bg-neutral-100 dark:hover:bg-neutral-700"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-200 text-neutral-700 dark:bg-neutral-700 dark:text-neutral-200">{darkMode ? <Moon size={16} /> : <Sun size={16} />}</span><span className="flex-1">{darkMode ? 'Светлая тема' : 'Тёмная тема'}</span></button>
                  <button onClick={() => setTrashOpen((open) => !open)} className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition hover:bg-neutral-100 dark:hover:bg-neutral-700"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><Trash2 size={16} /></span><span className="flex-1">Корзина</span><span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-500 dark:bg-neutral-700 dark:text-neutral-300">{trash.length}</span></button>
                  {trashOpen && <div className="custom-scrollbar mt-2 max-h-64 overflow-y-auto rounded-xl border border-neutral-200 p-2 dark:border-neutral-700">{trash.length ? trash.map((shop) => <div key={shop.id} className="flex items-center gap-2 rounded-lg p-2 transition hover:bg-neutral-50 dark:hover:bg-neutral-700"><div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{shop.seller_name || 'Шоп без названия'}</div><div className="truncate text-xs text-neutral-500 dark:text-neutral-400">{shop.item_name || 'Лот без названия'}</div></div><button onClick={() => { restoreShop(shop.id); setShops(listShops()); setTrash(listTrash()); }} className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/10" title="Восстановить"><RotateCcw size={14} />Вернуть</button></div>) : <p className="px-2 py-3 text-center text-xs text-neutral-500 dark:text-neutral-400">Корзина пуста</p>}</div>}
                </div>}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SummaryCard icon={<Store size={15} />} label="Всего заказов" value={String(shops.length)} />
            <SummaryCard icon={<Inbox size={15} />} label="Паки" value={displayAmount(hungTotalUah, showDecimals)} tone="amber" />
            <SummaryCard icon={<Flame size={15} />} label="Прогрев" value={displayAmount(warmupTotalUah, showDecimals)} tone="sky" />
            <SummaryCard icon={<Gavel size={15} />} label="Оборот" value={displayAmount(turnoverUah, showDecimals)} tone="rose" />
          </div>
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
          <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-[0_8px_30px_rgba(0,0,0,.03)] transition-colors duration-500 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-4 py-4 sm:px-5 dark:border-neutral-800"><h2 className="font-semibold">Все заказы</h2></div>
            {shops.length === 0 ? <div className="flex flex-col items-center justify-center px-4 py-24 text-center"><div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400 dark:bg-neutral-800"><ShoppingBag size={25} /></div><p className="font-medium">Пока нет заказов</p><p className="mt-1 text-sm text-neutral-400">Добавьте первый заказ с данными продавца и получателя</p></div> : <div className="table-scrollbar overflow-x-auto"><table className="w-full min-w-[1280px] text-sm"><thead><tr className="border-b border-neutral-200 bg-neutral-50 text-left text-[11px] uppercase tracking-[.08em] text-neutral-500 dark:border-neutral-800 dark:bg-neutral-800">{['Шоп', 'Лот', 'Получатель', 'Пак', 'Тайм инфо', 'Прогрев', 'Статус', 'Решение арбитража', 'Действия'].map((heading) => <th key={heading} className="px-4 py-3 font-semibold">{heading}</th>)}</tr></thead><tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">{shops.map((shop) => <OrderRow key={shop.id} shop={shop} exchangeRate={exchangeRate} showDecimals={showDecimals} onEdit={() => openEdit(shop)} onDelete={() => { deleteShop(shop.id); setShops(listShops()); setTrash(listTrash()); }} />)}</tbody></table></div>}
          </section>
        </main>

        {modalOpen && <OrderModal form={form} setForm={setForm} editingId={editingId} saving={saving} screenshotPreview={screenshotPreview} screenshotFile={screenshotFile} evidencePreviews={evidencePreviews} evidenceFiles={evidenceFiles} onImageChange={handleImageChange} onClose={closeModal} onSave={handleSave} onPhoneChange={(value) => setForm({ ...form, recipient_phone: extractPhone(value) })} />}
      </div>
    </div>
  );
}

function OrderRow({ shop, exchangeRate, showDecimals, onEdit, onDelete }: { shop: Shop; exchangeRate: number; showDecimals: boolean; onEdit: () => void; onDelete: () => void }) {
  const paths = shop.evidence_paths ?? (shop.evidence_path ? [shop.evidence_path] : []);
  return <tr className="align-top transition-colors duration-200 hover:bg-neutral-50 dark:hover:bg-neutral-800/60">
    <td className="px-4 py-4"><div className="flex items-start gap-2.5"><div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600 transition-colors duration-300 dark:bg-orange-500/15 dark:text-orange-300"><Store size={15} /></div><div className="min-w-0"><div className="max-w-[170px] truncate font-semibold text-orange-700 transition-colors duration-300 dark:text-orange-300">{shop.seller_name || 'Шоп не указан'}</div></div></div></td>
    <td className="max-w-[230px] px-4 py-4"><div className="font-medium">{shop.item_name || 'Лот не указан'}</div>{shop.screenshot_path && getScreenshot(shop.screenshot_path) ? <a href={getScreenshot(shop.screenshot_path)} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-sky-600"><img src={getScreenshot(shop.screenshot_path)} alt="Скриншот лота" className="h-11 w-14 rounded-lg border object-cover" />Открыть скрин <ExternalLink size={12} /></a> : <span className="mt-2 inline-flex items-center gap-1 text-xs text-neutral-400"><ImagePlus size={13} /> Скрина нет</span>}</td>
    <td className="max-w-[240px] px-4 py-4"><div className="flex items-start gap-2"><UserRound className="mt-0.5 shrink-0 text-neutral-400" size={14} /><span className="truncate">{[shop.recipient_last_name, shop.recipient_first_name].filter(Boolean).join(' ') || 'ФИО не указано'}</span></div><div className="mt-1 flex items-start gap-2 text-xs text-neutral-500"><Phone size={13} /><span>{shop.recipient_phone ? formatPhone(shop.recipient_phone) : 'Телефон не указан'}</span></div>{shop.recipient_email && <div className="mt-1 truncate text-xs text-neutral-500">{shop.recipient_email}</div>}<div className="mt-1 flex items-start gap-2 text-xs text-neutral-500"><MapPin size={13} /><span className="line-clamp-2">{shop.recipient_address || 'Адрес не указан'}</span></div>{shop.recipient_zip && <div className="mt-1 text-xs text-neutral-400">Индекс: {shop.recipient_zip}</div>}</td>
    <td className="px-4 py-4 text-right"><div className="font-semibold text-amber-600">{orderAmount(Number(shop.hung_amount), shop.hung_currency, exchangeRate, showDecimals)}</div></td>
    <td className="px-4 py-4"><div className="space-y-1.5 whitespace-nowrap text-xs text-neutral-600 dark:text-neutral-300"><div className="flex items-center gap-1.5"><Clock3 size={13} /> Пак: {formatDateTime(shop.hung_at)}</div><div className="flex items-center gap-1.5"><Send size={13} /> Пак отправлен: {formatDateTime(shop.sent_at)}</div><div className="flex items-center gap-1.5"><Flame size={13} /> Прогрев: {formatDateTime(shop.warmup_at)}</div><div className="flex items-center gap-1.5"><Send size={13} /> Прогрев отправлен: {formatDateTime(shop.warmup_sent_at)}</div></div></td>
    <td className="px-4 py-4"><div className="font-semibold">{shop.warmup_units ? `${shop.warmup_units} ед.` : '—'}</div><div className="mt-1 text-xs text-orange-600">{orderAmount(Number(shop.warmup_amount), shop.warmup_currency, exchangeRate, showDecimals)}</div></td>
    <td className="px-4 py-4"><span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${statusStyles[shop.status] ?? 'bg-neutral-100 text-neutral-600 ring-neutral-200'}`}>{statusLabels[shop.status] ?? shop.status}</span></td>
    <td className="max-w-[180px] px-4 py-4"><div className="line-clamp-2 text-neutral-600 dark:text-neutral-300">{shop.refund_method || 'Не указан'}</div>{shop.refund_reason && <div className="mt-1 text-xs text-neutral-400">{shop.refund_reason}</div>}{paths[0] && getEvidence(paths[0]) && <a href={getEvidence(paths[0])} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-rose-600"><img src={getEvidence(paths[0])} alt="Доказательства" className="h-10 w-12 rounded border object-cover" />{paths.length > 1 ? `${paths.length} скрина` : 'Скрин'}</a>}{shop.arbitration_amount > 0 && <div className="mt-1.5 font-semibold text-rose-600">{displayAmount(Number(shop.arbitration_amount), showDecimals)}</div>}</td>
    <td className="whitespace-nowrap px-4 py-4 text-right"><button onClick={onEdit} className="rounded-lg p-2 text-neutral-400 transition duration-200 hover:-translate-y-0.5 hover:bg-sky-50 hover:text-sky-600 active:scale-90"><Pencil size={16} /></button><button onClick={onDelete} className="rounded-lg p-2 text-neutral-400 transition duration-200 hover:-translate-y-0.5 hover:bg-rose-50 hover:text-rose-600 active:scale-90"><Trash2 size={16} /></button></td>
  </tr>;
}

function OrderModal({ form, setForm, editingId, saving, screenshotPreview, screenshotFile, evidencePreviews, evidenceFiles, onImageChange, onClose, onSave, onPhoneChange }: { form: FormState; setForm: (form: FormState) => void; editingId: string | null; saving: boolean; screenshotPreview: string; screenshotFile: File | null; evidencePreviews: string[]; evidenceFiles: File[]; onImageChange: (event: ChangeEvent<HTMLInputElement>, kind: 'lot' | 'evidence') => void; onClose: () => void; onSave: (event: FormEvent<HTMLFormElement>) => void; onPhoneChange: (value: string) => void }) {
  const update = (key: keyof FormState, value: string) => setForm({ ...form, [key]: value });
  const focusPhoneInput = (event: FocusEvent<HTMLInputElement>) => {
    const position = 5 + Math.min(form.recipient_phone.length, 9);
    requestAnimationFrame(() => event.currentTarget.setSelectionRange(position, position));
  };
  const handlePhoneKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Backspace' && event.key !== 'Delete') return;
    const input = event.currentTarget;
    if (input.selectionStart !== input.selectionEnd) return;
    const position = input.selectionStart ?? input.value.length;
    const digitsBeforeCursor = input.value.slice(5, position).replace(/\D/g, '').length;
    const digits = extractPhone(form.recipient_phone);
    const digitIndex = event.key === 'Backspace' ? digitsBeforeCursor - 1 : digitsBeforeCursor;
    if (digitIndex < 0 || digitIndex >= digits.length) return;
    event.preventDefault();
    onPhoneChange(digits.slice(0, digitIndex) + digits.slice(digitIndex + 1));
    requestAnimationFrame(() => input.setSelectionRange(Math.max(5, position - (event.key === 'Backspace' ? 1 : 0)), Math.max(5, position - (event.key === 'Backspace' ? 1 : 0))));
  };
  const hasRefundEvidence = form.refund_method === 'Полный рефаунд' || form.refund_method === 'Частичный рефаунд';
  const refundIsAvailable = form.status === 'Доехал' || form.status === 'Рефанд';
  const handleStatusChange = (status: string) => {
    if (status === 'Рефанд' && !form.refund_method) return;
    if (status !== 'Доехал' && status !== 'Рефанд') {
      setForm({ ...form, status, refund_method: '', refund_reason: '', evidence_path: '', evidence_paths: [], evidence_caption: '', arbitration_amount: '' });
      return;
    }
    setForm({ ...form, status });
  };
  const handleRefundMethodChange = (value: string) => {
    const refundDecision = value === 'Полный рефаунд' || value === 'Частичный рефаунд';
    setForm({
      ...form,
      refund_method: value,
      status: value ? 'Рефанд' : form.status,
      refund_reason: value === 'Отказ от рефаунда' ? form.refund_reason : '',
      evidence_path: refundDecision ? form.evidence_path : '',
      evidence_paths: refundDecision ? form.evidence_paths : [],
      evidence_caption: refundDecision ? form.evidence_caption : '',
      arbitration_amount: refundDecision ? form.arbitration_amount : '',
    });
  };
  return <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"><div className="animate-modal-backdrop absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} /><form onSubmit={onSave} className="animate-modal-panel custom-scrollbar relative max-h-[94vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-neutral-900 sm:max-w-2xl sm:rounded-3xl sm:p-7"><div className="mb-6 flex items-start justify-between"><div><div className="mb-2 text-xs font-semibold text-orange-600">Площадка AliExpress</div><h2 className="text-xl font-semibold">{editingId ? 'Редактировать заказ' : 'Новый заказ'}</h2></div><button type="button" onClick={onClose} className="rounded-xl p-2 text-neutral-400 transition hover:bg-neutral-100 dark:hover:bg-neutral-800"><X size={19} /></button></div>
    <div className="space-y-5"><FormSection title="Продавец и лот"><TextField label="Название шопа" value={form.seller_name} onChange={(value) => update('seller_name', value)} required placeholder="Например, Best Store" /><TextField label="Название лота" value={form.item_name} onChange={(value) => update('item_name', value)} required placeholder="Название или описание товара" /><UploadField label="Скрин лота" multiple={false} preview={screenshotPreview} fileCount={screenshotFile ? 1 : 0} onChange={(event) => onImageChange(event, 'lot')} /></FormSection>
      <FormSection title="Данные аккаунта и получателя"><div className="grid gap-4 sm:grid-cols-2"><TextField label="First Name" value={form.recipient_first_name} onChange={(value) => update('recipient_first_name', value)} placeholder="Имя" /><TextField label="Second Name" value={form.recipient_last_name} onChange={(value) => update('recipient_last_name', value)} placeholder="Фамилия" /></div><TextField label="Gmail аккаунта" type="email" value={form.recipient_email} onChange={(value) => update('recipient_email', value)} placeholder="example@gmail.com" /><label className="block"><span className="text-sm font-medium">Номер телефона</span><input type="tel" value={formatPhoneMask(form.recipient_phone)} onFocus={focusPhoneInput} onKeyDown={handlePhoneKeyDown} onChange={(event) => onPhoneChange(event.target.value)} className={fieldClassName()} inputMode="numeric" /></label><div className="grid gap-4 sm:grid-cols-3"><div className="sm:col-span-2"><TextField label="Адрес доставки" value={form.recipient_address} onChange={(value) => update('recipient_address', value)} placeholder="Страна, город, улица, дом, квартира" /></div><TextField label="Почтовый индекс" value={form.recipient_zip} onChange={(value) => update('recipient_zip', value)} placeholder="01001" /></div></FormSection>
      <FormSection title="Суммы и время"><div className="grid gap-4 sm:grid-cols-2"><MoneyField label="Сумма прогрева (₴)" amount={form.warmup_amount} onAmount={(value) => update('warmup_amount', value)} /><TextField label="Единиц прогрева" type="number" min="0" step="1" value={form.warmup_units} onChange={(value) => update('warmup_units', value)} placeholder="0" /></div><MoneyField label="Сумма паков (₴)" amount={form.hung_amount} onAmount={(value) => update('hung_amount', value)} /><div className="grid gap-4 sm:grid-cols-2"><TextField label="Во сколько повесили прогрев" type="text" value={form.warmup_at} onChange={(value) => update('warmup_at', formatDateTimeInput(value))} placeholder="ДД.ММ.ГГГГ 00:00" dateTimeMask /><TextField label="Во сколько отправили прогрев" type="text" value={form.warmup_sent_at} onChange={(value) => update('warmup_sent_at', formatDateTimeInput(value))} placeholder="ДД.ММ.ГГГГ 00:00" dateTimeMask /><TextField label="Во сколько повесили пак" type="text" value={form.hung_at} onChange={(value) => update('hung_at', formatDateTimeInput(value))} placeholder="ДД.ММ.ГГГГ 00:00" dateTimeMask /><TextField label="Во сколько отправили пак" type="text" value={form.sent_at} onChange={(value) => update('sent_at', formatDateTimeInput(value))} placeholder="ДД.ММ.ГГГГ 00:00" dateTimeMask /></div></FormSection>
      <FormSection title="Статус заказа"><StatusPicker value={form.status} refundMethod={form.refund_method} onChange={handleStatusChange} /></FormSection>
      <FormSection title="Рефаунд и арбитраж">{!refundIsAvailable ? <div className="refund-locked"><div className="refund-locked-icon"><Clock3 size={18} /></div><div><p className="font-semibold">Рефаунд пока недоступен</p><p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">Сначала отметьте заказ как «На отделении», затем появятся варианты рефаунда.</p></div></div> : <><RefundMethodPicker value={form.refund_method} onChange={handleRefundMethodChange} /><AnimatedReveal show={Boolean(form.refund_method)}><div className="space-y-4 pt-1">{form.refund_method === 'Отказ от рефаунда' && <AnimatedReveal show><TextField label="Почему отказ от рефаунда" value={form.refund_reason} onChange={(value) => update('refund_reason', value)} required placeholder="Опишите причину отказа" /></AnimatedReveal>}{hasRefundEvidence && <AnimatedReveal show><div className="space-y-4"><UploadField label={`Скрины доказательств — ${form.refund_method.toLowerCase()}`} multiple preview={evidencePreviews[0] ?? ''} fileCount={evidenceFiles.length || form.evidence_paths.length} onChange={(event) => onImageChange(event, 'evidence')} /><TextField label="Подпись к скринам" value={form.evidence_caption} onChange={(value) => update('evidence_caption', value)} placeholder="Например, переписка с продавцом" /><TextField label="Конечная сумма решения арбитража (₴)" type="number" min="0" step="0.01" value={form.arbitration_amount} onChange={(value) => update('arbitration_amount', value)} placeholder="0.00" /></div></AnimatedReveal>}</div></AnimatedReveal></>}</FormSection></div>
    <div className="mt-7 flex gap-3 border-t border-neutral-100 pt-5 dark:border-neutral-800"><button type="button" onClick={onClose} className="flex-1 rounded-xl border border-neutral-300 px-4 py-3 text-sm font-semibold transition hover:bg-neutral-50 active:scale-95 dark:border-neutral-700 dark:hover:bg-neutral-800">Отмена</button><button type="submit" disabled={saving || !form.seller_name.trim() || !form.item_name.trim()} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-emerald-700 active:scale-95 disabled:opacity-50">{saving && <Loader2 size={17} className="animate-spin" />}{editingId ? 'Сохранить изменения' : 'Добавить заказ'}</button></div></form></div>;
}

function StatusPicker({ value, refundMethod, onChange }: { value: string; refundMethod: string; onChange: (value: string) => void }) {
  const hasRefundMethod = Boolean(refundMethod);
  const options = [
    { value: 'Активный', label: 'Успешно повешен', description: 'Пак успешно размещён', icon: <Clock3 size={17} />, tone: 'active' },
    { value: 'Отправлен', label: 'В транзите', description: 'Посылка в пути', icon: <Send size={17} />, tone: 'sent' },
    { value: 'Доехал', label: 'На отделении', description: 'Посылка прибыла', icon: <MapPin size={17} />, tone: 'arrived' },
    { value: 'Рефанд', label: 'Решено', description: 'Рефаунд или отказ завершён', icon: <RotateCcw size={17} />, tone: 'refund' },
  ];

  return <div><div className="status-picker-grid" role="radiogroup" aria-label="Статус заказа">{options.map((option) => {
    const disabled = option.value === 'Рефанд' && !hasRefundMethod;
    return <button type="button" role="radio" aria-checked={value === option.value} disabled={disabled} key={option.value} onClick={() => onChange(option.value)} className={`status-option status-option-${option.tone} ${value === option.value ? 'status-option-selected' : ''}`}><span className="status-option-icon">{option.icon}</span><span className="min-w-0 text-left"><span className="block font-semibold">{option.label}</span><span className="mt-0.5 block text-xs opacity-70">{option.description}</span></span></button>;
  })}</div>{!hasRefundMethod && <p className="mt-3 flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400"><span className="h-1.5 w-1.5 rounded-full bg-neutral-400" />Статус «Решено» откроется после выбора варианта рефаунда или отказа от него.</p>}</div>;
}

function RefundMethodPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  const selectedLabel = value || 'Выберите вариант';
  return <div ref={pickerRef} className="relative"><span className="text-sm font-medium">Тип рефаунда</span><button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((current) => !current)} className={`refund-picker mt-1.5 ${open ? 'refund-picker-open' : ''}`}><span className={value ? 'text-neutral-900 dark:text-neutral-100' : 'text-neutral-400 dark:text-neutral-500'}>{selectedLabel}</span><ChevronDown size={18} className={`shrink-0 text-neutral-400 transition-transform duration-300 ${open ? 'rotate-180 text-emerald-600' : ''}`} /></button><div className={`refund-options ${open ? 'refund-options-open' : ''}`} role="listbox" aria-hidden={!open}>{REFUND_METHODS.map((method) => <button type="button" role="option" aria-selected={value === method} tabIndex={open ? 0 : -1} key={method} onClick={() => { onChange(method); setOpen(false); }} className={`refund-option ${value === method ? 'refund-option-selected' : ''}`}><span className={`refund-option-dot ${value === method ? 'refund-option-dot-selected' : ''}`} />{method}</button>)}</div></div>;
}

function AnimatedReveal({ show, children }: { show: boolean; children: ReactNode }) {
  return <div className={`animated-reveal ${show ? 'animated-reveal-open' : ''}`} aria-hidden={!show}><div className="animated-reveal-inner">{children}</div></div>;
}

function ToggleRow({ icon, label, checked, onChange }: { icon: ReactNode; label: string; checked: boolean; onChange: () => void }) {
  return <button type="button" role="switch" aria-checked={checked} onClick={onChange} className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition hover:bg-neutral-100 dark:hover:bg-neutral-700"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-200 text-neutral-700 dark:bg-neutral-700 dark:text-neutral-200">{icon}</span><span className="flex-1">{label}</span><span className={`relative h-6 w-11 rounded-full transition-colors ${checked ? 'bg-emerald-600' : 'bg-neutral-300 dark:bg-neutral-600'}`}><span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} /></span></button>;
}

function UploadField({ label, multiple, preview, fileCount, onChange }: { label: string; multiple: boolean; preview: string; fileCount: number; onChange: (event: ChangeEvent<HTMLInputElement>) => void }) {
  return <div><span className="text-sm font-medium">{label}</span><div className="mt-1.5 flex flex-wrap items-center gap-3"><label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-neutral-300 px-4 py-3 text-sm font-medium transition hover:border-emerald-400 hover:bg-emerald-50 active:scale-95 dark:border-neutral-600 dark:hover:bg-neutral-800"><Upload size={17} />{fileCount ? `Выбрано скринов: ${fileCount}` : 'Загрузить скрины'}<input type="file" multiple={multiple} accept="image/jpeg,image/png,image/webp" onChange={onChange} className="sr-only" /></label>{preview && <img src={preview} alt="Предпросмотр" className="h-14 w-20 rounded-lg border object-cover" />}</div></div>;
}

function MoneyField({ label, amount, onAmount }: { label: string; amount: string; onAmount: (value: string) => void }) {
  return <label className="block min-w-0"><span className="text-sm font-medium">{label}</span><input type="number" min="0" step="0.01" value={amount} onChange={(event) => onAmount(event.target.value)} onWheel={(event) => event.currentTarget.blur()} placeholder="0.00" className={`${fieldClassName()} min-w-0`} /></label>;
}

function FormSection({ title, children }: { title: string; children: ReactNode }) { return <section className="space-y-4 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 dark:border-neutral-800 dark:bg-neutral-800/60 sm:p-5"><h3 className="text-sm font-semibold">{title}</h3>{children}</section>; }
function TextField({ label, value, onChange, placeholder, type = 'text', readOnly = false, required = false, min, step, dateTimeMask = false }: { label: string; value: string; onChange?: (value: string) => void; placeholder?: string; type?: string; readOnly?: boolean; required?: boolean; min?: string; step?: string; dateTimeMask?: boolean }) { return <label className="block"><span className="text-sm font-medium">{label}</span><input type={type} required={required} readOnly={readOnly} min={min} step={step} maxLength={dateTimeMask ? 16 : undefined} inputMode={dateTimeMask ? 'numeric' : undefined} value={value} onChange={(event) => onChange?.(event.target.value)} onWheel={type === 'number' ? (event) => event.currentTarget.blur() : undefined} placeholder={placeholder} className={`${fieldClassName()} ${readOnly ? 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800' : ''}`} /></label>; }
function SummaryCard({ icon, label, value, tone = 'neutral' }: { icon: ReactNode; label: string; value: string; tone?: 'neutral' | 'amber' | 'sky' | 'rose' }) { const colors = { neutral: 'text-neutral-900 dark:text-neutral-100', amber: 'text-amber-600', sky: 'text-sky-600', rose: 'text-rose-600' }; return <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-[0_8px_30px_rgba(0,0,0,.02)] transition duration-300 hover:-translate-y-1 dark:border-neutral-800 dark:bg-neutral-900"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.06em] text-neutral-500">{icon}{label}</div><p className={`mt-2 text-xl font-semibold tabular-nums sm:text-2xl ${colors[tone]}`}>{value}</p></div>; }
