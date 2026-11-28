import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CalendarClock,
  Clock3,
  ExternalLink,
  ImagePlus,
  Inbox,
  Loader2,
  MapPin,
  PackageCheck,
  Pencil,
  Phone,
  Plus,
  Send,
  ShoppingBag,
  Store,
  Trash2,
  Upload,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import { supabase, type Shop } from '@/lib/supabase';

const STATUSES = ['Активный', 'Отправлен', 'Доехал', 'Рефанд'] as const;
const MAX_SCREENSHOT_SIZE = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

type FormState = {
  shop_name: string;
  seller_name: string;
  item_name: string;
  screenshot_path: string;
  recipient_full_name: string;
  recipient_phone: string;
  recipient_address: string;
  hung_amount: string;
  sent_amount: string;
  arrived_amount: string;
  hung_at: string;
  sent_at: string;
  arrived_at: string;
  refund_method: string;
  status: string;
};

const emptyForm: FormState = {
  shop_name: 'AliExpress',
  seller_name: '',
  item_name: '',
  screenshot_path: '',
  recipient_full_name: '',
  recipient_phone: '',
  recipient_address: '',
  hung_amount: '',
  sent_amount: '',
  arrived_amount: '',
  hung_at: '',
  sent_at: '',
  arrived_at: '',
  refund_method: '',
  status: 'Активный',
};

const statusStyles: Record<string, string> = {
  Активный: 'bg-amber-50 text-amber-700 ring-amber-200',
  Отправлен: 'bg-sky-50 text-sky-700 ring-sky-200',
  Доехал: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Рефанд: 'bg-rose-50 text-rose-700 ring-rose-200',
};

function money(value: number) {
  return value.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function toLocalInputValue(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return offsetDate.toISOString().slice(0, 16);
}

function toIsoValue(value: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function formatDateTime(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(date);
}

function formatTravelTime(start: string | null, end: string | null) {
  if (!start || !end) return '—';
  const difference = new Date(end).getTime() - new Date(start).getTime();
  if (difference <= 0) return '—';
  const minutes = Math.floor(difference / 60000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const restMinutes = minutes % 60;
  if (days > 0) return `${days} д ${hours} ч`;
  if (hours > 0) return `${hours} ч ${restMinutes} мин`;
  return `${restMinutes} мин`;
}

function fieldClassName() {
  return 'mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100';
}

export default function App() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [screenshotUrls, setScreenshotUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState('');
  const [screenshotLoading, setScreenshotLoading] = useState(false);
  const [screenshotRemoved, setScreenshotRemoved] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from('shops')
      .select('*')
      .order('created_at', { ascending: false });

    if (loadError) {
      setError('Не удалось загрузить записи');
      setLoading(false);
      return;
    }

    const nextShops = (data ?? []) as Shop[];
    const nextScreenshotUrls: Record<string, string> = {};
    await Promise.all(
      nextShops.filter((shop) => shop.screenshot_path).map(async (shop) => {
        const { data: signedData } = await supabase.storage
          .from('shop-screenshots')
          .createSignedUrl(shop.screenshot_path, 3600);
        if (signedData?.signedUrl) nextScreenshotUrls[shop.id] = signedData.signedUrl;
      }),
    );

    setShops(nextShops);
    setScreenshotUrls(nextScreenshotUrls);
    setError(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => shops.reduce(
    (acc, shop) => ({
      hung: acc.hung + Number(shop.hung_amount),
      sent: acc.sent + Number(shop.sent_amount),
      arrived: acc.arrived + Number(shop.arrived_amount),
    }),
    { hung: 0, sent: 0, arrived: 0 },
  ), [shops]);

  function closeModal() {
    setModalOpen(false);
    setScreenshotFile(null);
    setScreenshotPreview('');
    setScreenshotLoading(false);
    setScreenshotRemoved(false);
  }

  function openAdd() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setScreenshotFile(null);
    setScreenshotPreview('');
    setScreenshotRemoved(false);
    setModalOpen(true);
  }

  function openEdit(shop: Shop) {
    setEditingId(shop.id);
    setForm({
      shop_name: shop.shop_name || 'AliExpress',
      seller_name: shop.seller_name,
      item_name: shop.item_name,
      screenshot_path: shop.screenshot_path,
      recipient_full_name: shop.recipient_full_name,
      recipient_phone: shop.recipient_phone,
      recipient_address: shop.recipient_address,
      hung_amount: String(shop.hung_amount || ''),
      sent_amount: String(shop.sent_amount || ''),
      arrived_amount: String(shop.arrived_amount || ''),
      hung_at: toLocalInputValue(shop.hung_at),
      sent_at: toLocalInputValue(shop.sent_at),
      arrived_at: toLocalInputValue(shop.arrived_at),
      refund_method: shop.refund_method,
      status: shop.status,
    });
    setScreenshotFile(null);
    setScreenshotPreview('');
    setScreenshotRemoved(false);
    setModalOpen(true);
    if (shop.screenshot_path) {
      setScreenshotLoading(true);
      void supabase.storage.from('shop-screenshots').createSignedUrl(shop.screenshot_path, 3600).then(({ data }) => {
        setScreenshotPreview(data?.signedUrl ?? '');
        setScreenshotLoading(false);
      });
    }
  }

  function handleScreenshotChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type) || file.size > MAX_SCREENSHOT_SIZE) {
      setError('Выберите JPG, PNG или WEBP размером до 10 МБ');
      event.target.value = '';
      return;
    }
    setError(null);
    setScreenshotFile(file);
    setScreenshotPreview(URL.createObjectURL(file));
    setScreenshotRemoved(false);
  }

  async function uploadScreenshot(file: File) {
    const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `shops/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from('shop-screenshots').upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (uploadError) throw uploadError;
    return path;
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.seller_name.trim() || !form.item_name.trim()) return;

    setSaving(true);
    let uploadedPath = '';
    const existingShop = editingId ? shops.find((shop) => shop.id === editingId) : undefined;
    const previousScreenshotPath = existingShop?.screenshot_path || '';

    try {
      if (screenshotFile) uploadedPath = await uploadScreenshot(screenshotFile);
      const payload = {
        platform: 'AliExpress',
        shop_name: 'AliExpress',
        seller_name: form.seller_name.trim(),
        item_name: form.item_name.trim(),
        screenshot_path: screenshotRemoved ? '' : uploadedPath || form.screenshot_path,
        recipient_full_name: form.recipient_full_name.trim(),
        recipient_phone: form.recipient_phone.trim(),
        recipient_address: form.recipient_address.trim(),
        payment_method: 'Карта',
        hung_amount: Number(form.hung_amount) || 0,
        sent_amount: Number(form.sent_amount) || 0,
        arrived_amount: Number(form.arrived_amount) || 0,
        hung_at: toIsoValue(form.hung_at),
        sent_at: toIsoValue(form.sent_at),
        arrived_at: toIsoValue(form.arrived_at),
        refund_method: form.refund_method.trim(),
        status: form.status,
      };

      const result = editingId
        ? await supabase.from('shops').update(payload).eq('id', editingId)
        : await supabase.from('shops').insert(payload);

      if (result.error) throw result.error;

      const nextScreenshotPath = payload.screenshot_path;
      const oldPathToRemove = previousScreenshotPath && previousScreenshotPath !== nextScreenshotPath ? previousScreenshotPath : '';
      if (oldPathToRemove) await supabase.storage.from('shop-screenshots').remove([oldPathToRemove]);

      setSaving(false);
      closeModal();
      await load();
    } catch (cause) {
      console.error('shop save failed', cause);
      if (uploadedPath) await supabase.storage.from('shop-screenshots').remove([uploadedPath]);
      setSaving(false);
      setError('Не удалось сохранить запись. Проверьте данные и попробуйте ещё раз.');
    }
  }

  async function handleDelete(shop: Shop) {
    const { error: deleteError } = await supabase.from('shops').delete().eq('id', shop.id);
    if (deleteError) {
      setError('Не удалось удалить запись');
      return;
    }
    if (shop.screenshot_path) await supabase.storage.from('shop-screenshots').remove([shop.screenshot_path]);
    setShops((previous) => previous.filter((item) => item.id !== shop.id));
    setScreenshotUrls((previous) => {
      const next = { ...previous };
      delete next[shop.id];
      return next;
    });
  }

  return (
    <div className="min-h-screen bg-neutral-100 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#ff4b2b] text-white shadow-sm">
              <ShoppingBag size={21} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight">AliExpress tracker</h1>
                <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700 ring-1 ring-orange-200">ALIEXPRESS</span>
              </div>
              <p className="mt-0.5 text-sm text-neutral-500">Заказы, продавцы и полный путь доставки</p>
            </div>
          </div>
          <button onClick={openAdd} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[.98]">
            <Plus size={18} />
            Добавить заказ
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <SummaryCard icon={<Store size={15} />} label="Всего заказов" value={String(shops.length)} />
          <SummaryCard icon={<Inbox size={15} />} label="Повесил на карту" value={`$${money(totals.hung)}`} tone="amber" />
          <SummaryCard icon={<Send size={15} />} label="Отправлено" value={`$${money(totals.sent)}`} tone="sky" />
          <SummaryCard icon={<PackageCheck size={15} />} label="Доехало" value={`$${money(totals.arrived)}`} tone="emerald" />
        </div>

        {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

        <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-[0_8px_30px_rgba(0,0,0,.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-4 py-4 sm:px-5">
            <div>
              <h2 className="font-semibold">Все заказы</h2>
              <p className="mt-0.5 text-sm text-neutral-500">Оплата по умолчанию — банковская карта</p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-lg bg-neutral-50 px-3 py-2 text-xs font-medium text-neutral-500 ring-1 ring-neutral-200">
              <CalendarClock size={14} /> Время указано по местному времени
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-24 text-neutral-400"><Loader2 className="mr-2 animate-spin" size={20} /> Загрузка...</div>
          ) : shops.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-24 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400"><ShoppingBag size={25} /></div>
              <p className="font-medium text-neutral-700">Пока нет заказов</p>
              <p className="mt-1 text-sm text-neutral-400">Добавьте первый заказ с данными продавца и получателя</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1280px] text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50 text-left text-[11px] uppercase tracking-[.08em] text-neutral-500">
                    <th className="px-4 py-3 font-semibold">Площадка / продавец</th>
                    <th className="px-4 py-3 font-semibold">Предмет / скрин лота</th>
                    <th className="px-4 py-3 font-semibold">Данные заказа</th>
                    <th className="px-4 py-3 text-right font-semibold">Повесил</th>
                    <th className="px-4 py-3 font-semibold">Время этапов</th>
                    <th className="px-4 py-3 font-semibold">Доезд</th>
                    <th className="px-4 py-3 font-semibold">Рефаунд</th>
                    <th className="px-4 py-3 font-semibold">Статус</th>
                    <th className="px-4 py-3 pr-6 text-right font-semibold">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {shops.map((shop) => (
                    <tr key={shop.id} className="align-top transition-colors hover:bg-neutral-50/70">
                      <td className="px-4 py-4">
                        <div className="flex items-start gap-2.5">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600"><Store size={15} /></div>
                          <div>
                            <div className="font-semibold text-orange-700">AliExpress</div>
                            <div className="mt-1 max-w-[170px] truncate text-neutral-700" title={shop.seller_name}>{shop.seller_name || 'Продавец не указан'}</div>
                            <div className="mt-1 text-xs text-neutral-400"><CreditCardLabel /></div>
                          </div>
                        </div>
                      </td>
                      <td className="max-w-[230px] px-4 py-4">
                        <div className="font-medium text-neutral-800">{shop.item_name || 'Предмет не указан'}</div>
                        {screenshotUrls[shop.id] ? (
                          <a href={screenshotUrls[shop.id]} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-sky-600 hover:text-sky-700">
                            <img src={screenshotUrls[shop.id]} alt="Скриншот лота" className="h-11 w-14 rounded-lg border border-neutral-200 object-cover" />
                            Открыть скрин <ExternalLink size={12} />
                          </a>
                        ) : <span className="mt-2 inline-flex items-center gap-1 text-xs text-neutral-400"><ImagePlus size={13} /> Скрина нет</span>}
                      </td>
                      <td className="max-w-[220px] px-4 py-4">
                        <div className="flex items-start gap-2 text-neutral-700"><UserRound className="mt-0.5 shrink-0 text-neutral-400" size={14} /><span className="truncate" title={shop.recipient_full_name}>{shop.recipient_full_name || 'ФИО не указано'}</span></div>
                        <div className="mt-1 flex items-start gap-2 text-xs text-neutral-500"><Phone className="mt-0.5 shrink-0" size={13} /><span>{shop.recipient_phone || 'Телефон не указан'}</span></div>
                        <div className="mt-1 flex items-start gap-2 text-xs text-neutral-500"><MapPin className="mt-0.5 shrink-0" size={13} /><span className="line-clamp-2" title={shop.recipient_address}>{shop.recipient_address || 'Адрес не указан'}</span></div>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="font-semibold tabular-nums text-amber-600">${money(Number(shop.hung_amount))}</div>
                        <div className="mt-1 text-xs text-neutral-400">Карта</div>
                        <div className="mt-3 whitespace-nowrap text-xs text-sky-600">отправил ${money(Number(shop.sent_amount))}</div>
                        <div className="mt-1 whitespace-nowrap text-xs text-emerald-600">доехал ${money(Number(shop.arrived_amount))}</div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="space-y-1.5 whitespace-nowrap text-xs text-neutral-600">
                          <div className="flex items-center gap-1.5"><Clock3 size={13} className="text-amber-500" /> Повес: {formatDateTime(shop.hung_at)}</div>
                          <div className="flex items-center gap-1.5"><Send size={13} className="text-sky-500" /> Отправка: {formatDateTime(shop.sent_at)}</div>
                          <div className="flex items-center gap-1.5"><PackageCheck size={13} className="text-emerald-500" /> Приехал: {formatDateTime(shop.arrived_at)}</div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-semibold text-neutral-700">{formatTravelTime(shop.hung_at, shop.arrived_at)}</div>
                        <div className="mt-1 text-xs text-neutral-400">от повеса</div>
                      </td>
                      <td className="max-w-[150px] px-4 py-4"><span className="line-clamp-3 text-neutral-600">{shop.refund_method || 'Не указан'}</span></td>
                      <td className="px-4 py-4"><span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${statusStyles[shop.status] ?? 'bg-neutral-100 text-neutral-600 ring-neutral-200'}`}>{shop.status}</span></td>
                      <td className="whitespace-nowrap px-4 py-4 pr-6 text-right">
                        <button onClick={() => openEdit(shop)} className="rounded-lg p-2 text-neutral-400 transition-colors hover:bg-sky-50 hover:text-sky-600" title="Редактировать"><Pencil size={16} /></button>
                        <button onClick={() => void handleDelete(shop)} className="rounded-lg p-2 text-neutral-400 transition-colors hover:bg-rose-50 hover:text-rose-600" title="Удалить"><Trash2 size={16} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={closeModal} />
          <form onSubmit={(event) => void handleSave(event)} className="relative max-h-[94vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-2xl sm:rounded-3xl sm:p-7">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700 ring-1 ring-orange-200"><ShoppingBag size={13} /> AliExpress</div>
                <h2 className="text-xl font-semibold tracking-tight">{editingId ? 'Редактировать заказ' : 'Новый заказ'}</h2>
                <p className="mt-1 text-sm text-neutral-500">Заполните карточку заказа и этапы доставки</p>
              </div>
              <button type="button" onClick={closeModal} className="rounded-xl p-2 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"><X size={19} /></button>
            </div>

            <div className="space-y-5">
              <FormSection title="Продавец и лот">
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label="Название шопа" value="AliExpress" readOnly />
                  <TextField label="Название продавца" value={form.seller_name} onChange={(value) => setForm({ ...form, seller_name: value })} placeholder="Например, Best Store" required />
                </div>
                <TextField label="Что за предмет" value={form.item_name} onChange={(value) => setForm({ ...form, item_name: value })} placeholder="Название или краткое описание товара" required />
                <div>
                  <span className="text-sm font-medium text-neutral-700">Скрин лота</span>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-neutral-300 px-4 py-3 text-sm font-medium text-neutral-600 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700">
                      <Upload size={17} />
                      {screenshotFile ? 'Заменить скрин' : 'Загрузить скрин'}
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleScreenshotChange} className="sr-only" />
                    </label>
                    <span className="text-xs text-neutral-400">JPG, PNG или WEBP до 10 МБ</span>
                    {screenshotLoading && <Loader2 size={17} className="animate-spin text-neutral-400" />}
                    {screenshotPreview && <img src={screenshotPreview} alt="Предпросмотр скрина лота" className="h-14 w-20 rounded-lg border border-neutral-200 object-cover" />}
                    {form.screenshot_path && !screenshotRemoved && !screenshotFile && <button type="button" onClick={() => { setScreenshotRemoved(true); setScreenshotPreview(''); }} className="text-xs font-medium text-rose-600 hover:text-rose-700">Удалить скрин</button>}
                  </div>
                </div>
              </FormSection>

              <FormSection title="Данные получателя">
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label="ФИО" value={form.recipient_full_name} onChange={(value) => setForm({ ...form, recipient_full_name: value })} placeholder="Фамилия Имя Отчество" />
                  <TextField label="Номер телефона" value={form.recipient_phone} onChange={(value) => setForm({ ...form, recipient_phone: value })} placeholder="+7 ..." type="tel" />
                </div>
                <TextAreaField label="Адрес доставки" value={form.recipient_address} onChange={(value) => setForm({ ...form, recipient_address: value })} placeholder="Страна, город, улица, дом, квартира" />
              </FormSection>

              <FormSection title="Суммы и время">
                <div className="grid gap-4 sm:grid-cols-3">
                  <TextField label="Повесил ($)" value={form.hung_amount} onChange={(value) => setForm({ ...form, hung_amount: value })} placeholder="0.00" type="number" min="0" step="0.01" />
                  <TextField label="Отправил ($)" value={form.sent_amount} onChange={(value) => setForm({ ...form, sent_amount: value })} placeholder="0.00" type="number" min="0" step="0.01" />
                  <TextField label="Доехал ($)" value={form.arrived_amount} onChange={(value) => setForm({ ...form, arrived_amount: value })} placeholder="0.00" type="number" min="0" step="0.01" />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <TextField label="Во сколько повесил" value={form.hung_at} onChange={(value) => setForm({ ...form, hung_at: value })} type="datetime-local" />
                  <TextField label="Во сколько отправил" value={form.sent_at} onChange={(value) => setForm({ ...form, sent_at: value })} type="datetime-local" />
                  <TextField label="Во сколько приехал" value={form.arrived_at} onChange={(value) => setForm({ ...form, arrived_at: value })} type="datetime-local" />
                </div>
              </FormSection>

              <FormSection title="Рефаунд и статус">
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label="Метод рефаунда" value={form.refund_method} onChange={(value) => setForm({ ...form, refund_method: value })} placeholder="Напишите свой способ" />
                  <label className="block"><span className="text-sm font-medium text-neutral-700">Статус</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className={fieldClassName()}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-neutral-50 px-3 py-2.5 text-sm text-neutral-600"><Wallet size={16} className="text-emerald-600" /> Все повесы отмечаются как оплаченные банковской картой</div>
              </FormSection>
            </div>

            <div className="mt-7 flex gap-3 border-t border-neutral-100 pt-5">
              <button type="button" onClick={closeModal} className="flex-1 rounded-xl border border-neutral-300 px-4 py-3 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-50">Отмена</button>
              <button type="submit" disabled={saving || !form.seller_name.trim() || !form.item_name.trim()} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50">{saving && <Loader2 size={17} className="animate-spin" />}{editingId ? 'Сохранить изменения' : 'Добавить заказ'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ icon, label, value, tone = 'neutral' }: { icon: React.ReactNode; label: string; value: string; tone?: 'neutral' | 'amber' | 'sky' | 'emerald' }) {
  const colors = { neutral: 'text-neutral-900', amber: 'text-amber-600', sky: 'text-sky-600', emerald: 'text-emerald-600' };
  return <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-[0_8px_30px_rgba(0,0,0,.02)]"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.06em] text-neutral-500">{icon}{label}</div><p className={`mt-2 text-xl font-semibold tabular-nums sm:text-2xl ${colors[tone]}`}>{value}</p></div>;
}

function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-4 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 sm:p-5"><h3 className="text-sm font-semibold text-neutral-900">{title}</h3>{children}</section>;
}

function TextField({ label, value, onChange, placeholder, type = 'text', readOnly = false, required = false, min, step }: { label: string; value: string; onChange?: (value: string) => void; placeholder?: string; type?: string; readOnly?: boolean; required?: boolean; min?: string; step?: string }) {
  return <label className="block"><span className="text-sm font-medium text-neutral-700">{label}</span><input type={type} required={required} readOnly={readOnly} min={min} step={step} value={value} onChange={(event) => onChange?.(event.target.value)} placeholder={placeholder} className={`${fieldClassName()} ${readOnly ? 'bg-neutral-100 text-neutral-500' : ''}`} /></label>;
}

function TextAreaField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="block"><span className="text-sm font-medium text-neutral-700">{label}</span><textarea value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} rows={2} className={`${fieldClassName()} resize-none`} /></label>;
}

function CreditCardLabel() {
  return <span>Оплата: карта</span>;
}
