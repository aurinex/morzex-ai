import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { IconBolt, IconDownload, IconPlayerPlay, IconRefresh, IconUpload } from "@tabler/icons-react";
import { api, type DemoStatus, type StyleGroup } from "@/lib/api";

const CATEGORIES = [
  ["auto", "Категория: авто"],
  ["shoes", "Обувь"],
  ["clothes", "Одежда"],
  ["bags", "Сумки и аксессуары"],
  ["furniture", "Мебель"],
  ["cosmetics", "Косметика"],
  ["home", "Дом и кухня"],
  ["other", "Другое"],
];

const USED_KEY = "vitrina-demo-used";

export function Demo() {
  const [product, setProduct] = useState("");
  const [photo, setPhoto] = useState<string>("");
  const [photoName, setPhotoName] = useState("");
  const [used, setUsed] = useState<boolean>(() => localStorage.getItem(USED_KEY) === "1");
  const [category, setCategory] = useState("auto");
  const [style, setStyle] = useState("");
  const [groups, setGroups] = useState<StyleGroup[]>([]);
  const [job, setJob] = useState<DemoStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    api.styles().then((r) => setGroups(r.items)).catch(() => {});
    return () => { if (timer.current) window.clearInterval(timer.current); };
  }, []);

  const poll = (id: string) => {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = window.setInterval(async () => {
      try {
        const st = await api.demoStatus(id);
        setJob(st);
        if (st.status !== "running") {
          if (timer.current) window.clearInterval(timer.current);
          setBusy(false);
          if (st.status === "failed") toast.error("Провайдер не ответил — попробуйте ещё раз");
        }
      } catch {
        if (timer.current) window.clearInterval(timer.current);
        setBusy(false);
        toast.error("Не удалось получить статус");
      }
    }, 1500);
  };

  const pickPhoto = async (file?: File | null) => {
    if (!file) { setPhoto(""); setPhotoName(""); return; }
    if (!file.type.startsWith("image/")) return toast.error("Нужна картинка");
    const dataUrl = await new Promise<string>((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.readAsDataURL(file);
    });
    // сжимаем до 1024 px по длинной стороне, чтобы не гонять 5 МБ
    const img = await new Promise<HTMLImageElement>((resolve) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.src = dataUrl;
    });
    const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    setPhoto(canvas.toDataURL("image/jpeg", 0.88));
    setPhotoName(file.name);
  };

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    if (used) return;
    if (product.trim().length < 2) return toast.error(photo ? "Опишите товар" : "Напишите название товара");
    setBusy(true);
    setJob(null);
    try {
      const r = await api.demo({ product: product.trim(), category, style, image_b64: photo || undefined });
      localStorage.setItem(USED_KEY, "1");
      setUsed(true);
      poll(r.job_id);
    } catch (err) {
      setBusy(false);
      toast.error(err instanceof Error ? err.message : "Не удалось запустить демо");
    }
  };

  const failed = job?.status === "failed";
  const pct = Math.round((job?.progress ?? 0) * 100);

  return (
    <section id="demo" className="border-y border-border bg-bg-deep" style={{ paddingBlock: "var(--section-y)" }}>
      <div className="container-x grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
        <div>
          <p className="eyebrow">Демо</p>
          <h2 className="display-lg mt-4 text-fg">Проверьте очередь<br />прямо здесь</h2>
          <p className="mt-4 max-w-[40ch] text-[15.5px] text-fg-muted">
            Введите любой товар — сервис действительно сгенерирует карточку: тот же API, та же база, что и в продукте.
          </p>

          <ul className="mt-6 flex flex-wrap gap-2">
            {[
              { icon: "без регистрации", cls: "border-border text-fg-muted" },
              { icon: "без оплаты", cls: "border-border text-fg-muted" },
              { icon: "≈40 секунд", cls: "border-accent-line text-accent-strong" },
            ].map((b) => (
              <li key={b.icon} className={`chip ${b.cls}`}>{b.icon}</li>
            ))}
          </ul>

          <form onSubmit={start} className="mt-7 space-y-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <input
                value={product}
                onChange={(e) => setProduct(e.target.value)}
                placeholder={photo ? "Описание: белые кожаные кроссовки на белой подошве" : "Например: Кроссовки белые"}
                className="h-11 w-full rounded-sm border border-border bg-surface px-3 text-[14px] text-fg placeholder:text-fg-subtle focus:border-accent-line focus:outline-none"
              />
              <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-sm border border-border bg-surface px-3 text-[13px] text-fg-muted transition-colors hover:border-border-strong hover:text-fg">
                <input type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
                <><IconUpload size={15} /> {photoName ? "Заменить" : "Загрузить фото"}</>
              </label>
            </div>
            {photo && (
              <div className="flex items-center gap-3 rounded-sm border border-border bg-surface-2 p-2">
                <img src={photo} alt="Ваше фото" className="size-12 rounded-sm object-cover" />
                <p className="min-w-0 flex-1 truncate text-[12px] text-fg-muted">{photoName}</p>
                <button type="button" onClick={() => pickPhoto(null)} className="text-[12px] text-fg-subtle hover:text-fg">Убрать</button>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <select value={category} onChange={(e) => setCategory(e.target.value)}
                className="h-11 w-full rounded-sm border border-border bg-surface px-3 text-[14px] text-fg focus:border-accent-line focus:outline-none">
                {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <select value={style} onChange={(e) => setStyle(e.target.value)}
                className="h-11 w-full rounded-sm border border-border bg-surface px-3 text-[14px] text-fg focus:border-accent-line focus:outline-none">
                <option value="">Без стиля — авто</option>
                {groups.map((g) => (
                  <optgroup key={g.code} label={g.name}>
                    {g.styles.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            <button disabled={busy || used} className="btn btn-primary w-full disabled:opacity-50">
              {busy ? <><IconRefresh size={16} className="animate-spin" /> Генерируем…</> : used ? <>Демо уже использовано</> : <><IconPlayerPlay size={16} /> Запустить демо</>}
            </button>
            {used && (
              <div className="space-y-2">
                <p className="text-[12px] text-fg-subtle">Одно демо на браузер — так очередь не забивается.</p>
                <a href="#cta" className="btn btn-ghost w-full">Создать полный комплект</a>
              </div>
            )}
          </form>

          <p className="mt-3 text-[12px] text-fg-subtle">
            Одна генерация на демо, дальше — очередь. Результат помечен C2PA как ИИ-изображение.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-fg-subtle">{job?.status === "done" ? "Результат" : "Очередь"}</p>
            <span className="font-mono text-[11px] text-fg-subtle">{job?.elapsed ? `${job.status === "done" ? "готово за" : "прошло"} ${job.elapsed.toFixed(0)} с` : "—"}</span>
          </div>

          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
            <div className={`h-full transition-all duration-700 ${failed ? "bg-danger" : "bg-accent"}`} style={{ width: `${job ? Math.max(4, pct) : 0}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-[12.5px]">
            <span className={failed ? "text-danger" : "text-fg-muted"}>{failed ? "Провайдер не ответил — попробуйте ещё раз" : (job?.stage ?? (busy ? "Ставим в очередь…" : "Ожидание запуска"))}</span>
            <span className="font-mono text-fg-subtle">{job ? `${pct}%` : ""}</span>
          </div>

          <div className="mt-4 overflow-hidden rounded-md border border-border bg-bg-deep">
            {job?.image ? (
              <>
                <img src={job.image} alt={job.product} className="aspect-[3/4] w-full object-cover" />
                {job.cached && (
                  <p className="border-t border-border bg-surface-2 px-3 py-1.5 text-[11px] text-fg-subtle">
                    Провайдер не ответил — показан похожий результат из кэша
                  </p>
                )}
              </>
            ) : (
              <div className="relative grid aspect-[3/4] place-items-center px-6 text-center">
                <img src="/img/s01.webp" alt="Пример результата" className="absolute inset-0 size-full object-cover opacity-25" />
                <div className="relative">
                  <IconBolt size={26} stroke={1.4} className="mx-auto text-fg-muted" />
                  <p className="mt-2 text-[13px] text-fg-muted">
                    {busy ? "Картинка появится здесь, когда провайдер ответит" : failed ? "Генерация не удалась. Запустите ещё раз — очередь свободна" : "Пример результата — ваша карточка появится здесь"}
                  </p>
                </div>
              </div>
            )}
          </div>

          {job?.image && (
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={job.image} download className="btn btn-ghost btn-sm"><IconDownload size={15} /> Скачать</a>
              <a href="#cta" className="btn btn-primary btn-sm">Полный комплект из 6 слайдов</a>
            </div>
          )}
          {failed && (
            <button onClick={start} className="btn btn-ghost btn-sm mt-3 w-full"><IconRefresh size={15} /> Повторить</button>
          )}
        </div>
      </div>
    </section>
  );
}