import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconDownload,
  IconLoader2,
  IconPhoto,
  IconPhotoUp,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconX,
} from "@tabler/icons-react";
import {
  api,
  type CategoryGroup,
  type CategoryItem,
  type DemoStatus,
  type StyleGroup,
} from "@/lib/api";
import { useCta } from "@/lib/useCta";
import { CtaLink } from "@/components/CtaLink";

const USED_KEY = "vitrina-demo-used";
const STEPS = ["Загрузка", "Форма", "Вопросы", "Результат"] as const;

type Question = { q: string; options: string[] };
type Answer = { choice: string; text: string };

/* Сжимаем фото до 1024 px по длинной стороне — чтобы не гонять мегабайты. */
function compressImage(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.86));
    };
    img.onerror = () => reject(new Error("bad image"));
    img.src = dataUrl;
  });
}

/* Чип характеристики: клик — редактировать, × — удалить. */
function AttrChip({ value, onCommit, onRemove }: { value: string; onCommit: (v: string) => void; onRemove: () => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const commit = () => {
    const v = draft.trim();
    if (v) onCommit(v);
    else onRemove();
    setEditing(false);
  };
  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); commit(); }
          if (e.key === "Escape") { setDraft(value); setEditing(false); }
        }}
        className="min-w-0 rounded-full border-2 border-accent bg-surface px-2.5 py-1 font-mono text-[0.75rem] font-bold text-fg focus:outline-none"
        style={{ width: `${Math.max(draft.length, 6) + 2}ch` }}
      />
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border-2 border-edge bg-surface-2 py-1 pl-2.5 pr-1 font-mono text-[0.75rem] font-bold text-fg shadow-xs">
      <button type="button" onClick={() => { setDraft(value); setEditing(true); }} className="max-w-[15rem] truncate text-left" title="Изменить">
        {value}
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Удалить характеристику: ${value}`}
        className="grid size-6 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-danger hover:text-ink"
      >
        <IconX size={12} stroke={2.6} />
      </button>
    </span>
  );
}

function Seg({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-[44px] items-center rounded-full border-2 border-edge px-3.5 py-1.5 text-[0.875rem] font-bold transition-transform ${
        active
          ? "bg-accent text-ink shadow-xs"
          : "bg-surface text-fg-muted hover:-translate-y-0.5 hover:text-fg"
      }`}
    >
      {children}
    </button>
  );
}

export function Demo() {
  const { fullSet, pricing } = useCta();
  const [step, setStep] = useState(1);
  const [photo, setPhoto] = useState("");
  const [photoName, setPhotoName] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeErr, setAnalyzeErr] = useState("");
  const [limitMsg, setLimitMsg] = useState("");
  const [errorOpen, setErrorOpen] = useState(false);

  const [groups, setGroups] = useState<CategoryGroup[]>([]);
  const [styles, setStyles] = useState<StyleGroup[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [style, setStyle] = useState("");
  const [attrs, setAttrs] = useState<string[]>([]);
  const [attrInput, setAttrInput] = useState("");

  const [answers, setAnswers] = useState<Answer[]>([]);
  const [aiQuestions, setAiQuestions] = useState<Question[] | null>(null);

  const [job, setJob] = useState<DemoStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);
  // Лимит «одно демо на браузер»: читаем флаг при монтировании.
  // В рамках текущей сессии повторная генерация разрешена.
  const [exhausted, setExhausted] = useState(() => localStorage.getItem(USED_KEY) === "1");

  useEffect(() => {
    api.categories().then((r) => setGroups(r.items)).catch(() => setGroups([]));
    api.styles().then((r) => setStyles(r.items)).catch(() => setStyles([]));

    // предвыбор стиля из блока «Стили»: query ?style=code или localStorage-флаг
    const fromQuery = new URLSearchParams(window.location.search).get("style");
    const fromStore = (() => { try { return localStorage.getItem("vitrina-preselect-style"); } catch { return null; } })();
    const preset = fromQuery || fromStore;
    if (preset) { setStyle(preset); if (!fromQuery) setStep(2); }

    const onPreset = (e: Event) => {
      const code = (e as CustomEvent<string>).detail;
      if (code) { setStyle(code); setStep(2); }
    };
    window.addEventListener("vitrina:preselect-style", onPreset as EventListener);

    return () => {
      if (timer.current) window.clearInterval(timer.current);
      window.removeEventListener("vitrina:preselect-style", onPreset as EventListener);
    };
  }, []);

  useEffect(() => {
    if (!errorOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setErrorOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [errorOpen]);

  const catItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const selectedCat = useMemo<CategoryItem | undefined>(
    () => catItems.find((c) => c.code === category),
    [catItems, category],
  );
  const questions: Question[] = useMemo(
    () => aiQuestions ?? (selectedCat?.questions ?? []).map((q) => ({ q, options: ["Да", "Нет"] })),
    [aiQuestions, selectedCat],
  );

  const resetLimit = async () => {
    try {
      const r = await api.demoReset();
      localStorage.removeItem(USED_KEY);
      setExhausted(false);
      setLimitMsg("");
      toast.success(`Лимит сброшен (удалено записей: ${r.removed})`);
    } catch {
      toast.error("Не удалось сбросить лимит");
    }
  };

  const resetToStart = () => {
    setStep(1);
    setPhoto(""); setPhotoName(""); setAnalyzing(false); setAnalyzeErr("");
    setTitle(""); setDescription(""); setCategory(""); setStyle("");
    setAttrs([]); setAttrInput(""); setAnswers([]);
    setJob(null); setBusy(false);
    if (timer.current) { window.clearInterval(timer.current); timer.current = null; }
  };

  const runAnalyze = async (img: string) => {
    setAnalyzing(true); setAnalyzeErr("");
    try {
      const r = await api.analyze(img);
      if (r.title) setTitle(r.title);
      if (r.description) setDescription(r.description);
      if (r.category) setCategory(r.category);
      if (r.attributes?.length) setAttrs(r.attributes);
      if (r.questions?.length) setAiQuestions(r.questions);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Не удалось разобрать фото";
      if (/лимит|Демо уже|адреса|перегружено/i.test(msg)) setLimitMsg(msg);
      setAnalyzeErr(msg);
      toast.error("Анализ фото не удался — заполните поля вручную");
    } finally {
      setAnalyzing(false);
    }
  };

  const onFile = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Нужна картинка"); return; }
    if (file.size > 12 * 1024 * 1024) { toast.error("Файл больше 12 МБ — сожмите фото"); return; }
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result));
        fr.onerror = () => reject(new Error("read"));
        fr.readAsDataURL(file);
      });
      const small = await compressImage(dataUrl);
      setPhoto(small);
      setPhotoName(file.name);
      setStep(2);
      void runAnalyze(small);
    } catch {
      toast.error("Не удалось прочитать фото");
    }
  };

  const goByDescription = () => {
    setPhoto(""); setPhotoName(""); setAnalyzeErr(""); setAnalyzing(false);
    setStep(2);
  };

  const addAttr = () => {
    const v = attrInput.trim();
    if (!v) return;
    if (!attrs.includes(v)) setAttrs((a) => [...a, v]);
    setAttrInput("");
  };

  const toQuestions = async () => {
    if (title.trim().length < 2) { toast.error("Укажите название товара"); return; }
    if (!category) { toast.error("Выберите категорию"); return; }

    let qs = questions;
    if (!aiQuestions) {
      try {
        const r = await api.questions({ title: title.trim(), description: description.trim(), category });
        if (r.questions?.length) { setAiQuestions(r.questions); qs = r.questions; }
      } catch { /* остаёмся на вопросах категории */ }
    }
    setAnswers((prev) => (prev.length === qs.length ? prev : qs.map(() => ({ choice: "", text: "" } as Answer))));
    setStep(3);
  };

  const setChoice = (i: number, choice: string) =>
    setAnswers((prev) => prev.map((a, idx) => (idx === i ? { ...a, choice } : a)));
  const setCustom = (i: number, text: string) =>
    setAnswers((prev) => prev.map((a, idx) => (idx === i ? { ...a, text } : a)));

  const buildAttributes = (): string[] => {
    const out = [...attrs];
    questions.forEach((q, i) => {
      const a = answers[i];
      if (!a || !a.choice) return;
      const base = q.q.replace(/\s*\?+\s*$/, "").trim();
      if (a.choice === "yes") out.push(base);
      else if (a.choice === "no") out.push(`не ${base.charAt(0).toLowerCase()}${base.slice(1)}`);
      else if (a.choice === "custom" && a.text.trim()) out.push(a.text.trim());
      else if (a.choice) out.push(a.choice);
    });
    return Array.from(new Set(out.map((s) => s.trim()).filter(Boolean)));
  };

  const poll = (id: string) => {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = window.setInterval(async () => {
      try {
        const st = await api.demoStatus(id);
        setJob(st);
        if (st.status !== "running") {
          if (timer.current) window.clearInterval(timer.current);
          setBusy(false);
          if (st.status === "failed") {
            // провайдер не ответил: лимит не расходуем, можно повторить
            localStorage.removeItem(USED_KEY);
            setExhausted(false);
            setErrorOpen(true);
          } else if (st.cached) {
            localStorage.removeItem(USED_KEY);
            setExhausted(false);
            setErrorOpen(true);
          } else if (!st.cached) {
            localStorage.setItem(USED_KEY, "1");
            setExhausted(true);
          }
        }
      } catch {
        if (timer.current) window.clearInterval(timer.current);
        setBusy(false);
        toast.error("Не удалось получить статус");
      }
    }, 1500);
  };

  const generate = async () => {
    setBusy(true); setJob(null); setStep(4);
    try {
      const r = await api.demo({
        product: title.trim(),
        category,
        style,
        description: description.trim(),
        attributes: buildAttributes(),
        image_b64: photo || undefined,
      });
      poll(r.job_id);
    } catch (err) {
      setBusy(false);
      const msg = err instanceof Error ? err.message : "Не удалось запустить демо";
      if (/лимит|Демо уже|адреса|перегружено/i.test(msg)) {
        setLimitMsg(msg);
        setStep(2);
      } else {
        toast.error(msg);
      }
    }
  };

  const failed = job?.status === "failed";
  const pct = Math.round((job?.progress ?? 0) * 100);

  /* ---------------------------- шаги ---------------------------- */

  const stepOne = (
    <div className="mt-6">
      <label
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); void onFile(e.dataTransfer.files?.[0]); }}
        className={`flex min-h-[14rem] cursor-pointer flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed px-6 py-10 text-center transition-colors ${
          dragOver ? "border-accent bg-accent-soft" : "border-border-strong bg-surface-2 hover:border-accent-line"
        }`}
      >
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => { void onFile(e.target.files?.[0]); e.currentTarget.value = ""; }}
        />
        <span className="grid size-14 place-items-center rounded-full border-2 border-ink bg-accent text-ink shadow-sm">
          <IconPhotoUp size={26} stroke={1.8} />
        </span>
        <p className="text-[1rem] font-extrabold text-fg">Перетащите фото товара или нажмите</p>
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-fg-subtle">JPG · PNG · до 12 МБ</p>
      </label>
      <div className="mt-4 flex justify-center">
        <button type="button" onClick={goByDescription} className="btn btn-ghost btn-sm">
          Создать по описанию
        </button>
      </div>
    </div>
  );

  const stepTwo = (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-start">
      {/* превью фото */}
      <div className="mx-auto w-full max-w-[22rem] lg:mx-0">
        <div className="overflow-hidden rounded-md border-2 border-edge bg-surface-2 shadow-sm">
          <div className="aspect-[4/3] w-full lg:aspect-[3/4]">
            {photo ? (
              <img src={photo} alt={photoName ? `Фото: ${photoName}` : "Фото товара"} className="h-full w-full object-cover" />
            ) : (
              <div className="grid h-full place-items-center gap-2 px-4 text-center text-fg-subtle">
                <IconPhoto size={30} stroke={1.5} />
                <span className="text-[0.75rem] leading-tight">Без фото — соберём по описанию</span>
              </div>
            )}
          </div>
          {photo && (
            <div className="flex items-center justify-between gap-2 border-t-2 border-edge bg-surface px-3 py-2">
              <p className="min-w-0 flex-1 truncate text-[0.75rem] text-fg-muted">{photoName || "photo.jpg"}</p>
              <button type="button" onClick={() => { setPhoto(""); setPhotoName(""); }} className="btn btn-ghost btn-sm shrink-0">
                Заменить
              </button>
            </div>
          )}
        </div>
      </div>

      {/* поля */}
      <div className="space-y-4">
        {analyzing && (
          <div className="flex items-center gap-2 rounded-sm border-2 border-accent-line bg-accent-soft px-3 py-2.5 text-[0.875rem] font-bold text-accent-text">
            <IconLoader2 size={18} className="animate-spin" /> Смотрим фото… определяем товар и категорию
          </div>
        )}
        {!analyzing && analyzeErr && (
          <div className="rounded-sm border-2 border-danger/60 bg-danger/10 px-3 py-2.5 text-[0.875rem] text-danger">
            Не удалось разобрать фото — заполните поля вручную. {analyzeErr}
          </div>
        )}

        {analyzing ? (
          <div className="space-y-3" aria-hidden>
            <div className="skeleton h-9 w-1/3" />
            <div className="skeleton h-11" />
            <div className="skeleton h-24" />
            <div className="skeleton h-11 w-2/3" />
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="demo-category">Категория</label>
                <select
                  id="demo-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="field"
                >
                  <option value="">Выберите категорию</option>
                  <option value="other">Другое / не нашёл</option>
                  {groups.map((g) => (
                    <optgroup key={g.code} label={g.name}>
                      {g.items.map((it) => (
                        <option key={it.code} value={it.code}>{it.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="demo-style">Стиль съёмки</label>
                <select
                  id="demo-style"
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="field"
                >
                  <option value="">Без стиля — авто</option>
                  {styles.map((g) => (
                    <optgroup key={g.code} label={g.name}>
                      {g.styles.map((s) => (
                        <option key={s.code} value={s.code}>{s.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="demo-title">Название товара</label>
              <input
                id="demo-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Например: Кроссовки белые кожаные"
                className="field"
              />
            </div>

            <div>
              <label className="field-label" htmlFor="demo-desc">Описание</label>
              <textarea
                id="demo-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Материал, цвет, особенности — что важно показать на карточке"
                className="field resize-y"
              />
            </div>

            <div>
              <span className="field-label">Характеристики</span>
              <div className="flex flex-wrap gap-2">
                {attrs.map((a, i) => (
                  <AttrChip
                    key={`${a}-${i}`}
                    value={a}
                    onCommit={(v) => setAttrs((prev) => prev.map((x, idx) => (idx === i ? v : x)))}
                    onRemove={() => setAttrs((prev) => prev.filter((_, idx) => idx !== i))}
                  />
                ))}
                {attrs.length === 0 && <span className="text-[0.875rem] text-fg-subtle">Добавьте 2–3 характеристики — так точнее</span>}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  value={attrInput}
                  onChange={(e) => setAttrInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addAttr(); } }}
                  placeholder="Своя характеристика"
                  className="field !py-2 text-[0.875rem]"
                />
                <button type="button" onClick={addAttr} className="btn btn-ghost btn-sm shrink-0">
                  <IconPlus size={15} /> Добавить
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );

  const stepThree = (
    <div className="mt-6">
      <p className="text-[1rem] text-fg-muted">
        {aiQuestions?.length ? "Пара уточнений по вашему товару — чтобы карточка была точнее." : selectedCat ? `Пара уточнений по категории «${selectedCat.name}» — чтобы карточка была точнее.` : "Пара уточнений — чтобы карточка была точнее."}
      </p>

      {questions.length === 0 ? (
        <div className="mt-4 rounded-sm border-2 border-edge bg-surface-2 px-4 py-6 text-center text-[0.875rem] text-fg-muted">
          Для этой категории уточняющих вопросов нет — можно генерировать карточку.
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {questions.map((q, i) => {
            const a = answers[i];
            return (
              <li key={q.q} className="rounded-md border-2 border-edge bg-surface-2 p-3 shadow-sm sm:p-4">
                <p className="text-[1rem] font-extrabold text-fg">{q.q}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {q.options.map((opt) => {
                    const val = opt === "Да" ? "yes" : opt === "Нет" ? "no" : opt;
                    return (
                      <Seg key={opt} active={a?.choice === val} onClick={() => setChoice(i, val)}>{opt}</Seg>
                    );
                  })}
                  <Seg active={a?.choice === "custom"} onClick={() => setChoice(i, "custom")}>Свой ответ</Seg>
                </div>
                {a?.choice === "custom" && (
                  <input
                    autoFocus
                    value={a.text}
                    onChange={(e) => setCustom(i, e.target.value)}
                    placeholder="Ваш вариант"
                    className="field mt-3"
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  const stepFour = (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
      <div className="mx-auto w-full max-w-[24rem] overflow-hidden rounded-md border-2 border-edge bg-bg-deep shadow-sm lg:mx-0">
        <div className="grid aspect-[3/4.5] w-full place-items-center">
          {job?.image ? (
            <img src={job.image} alt={job.product || "Результат"} className="h-full w-full object-contain" />
          ) : (
            <div className="grid place-items-center gap-3 px-6 text-center">
              <IconLoader2 size={28} className={`text-accent ${failed ? "hidden" : "animate-spin"}`} />
              <p className="text-[0.875rem] text-fg-muted">
                {failed ? "Генерация не удалась — запустите ещё раз" : "Собираем карточку — это около 40 секунд"}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between gap-3">
            <span className={`text-[0.875rem] font-bold ${failed ? "text-danger" : "text-fg"}`}>
              {job?.status === "done" ? "Готово" : failed ? "Не получилось сгенерировать" : job?.stage ?? (busy ? "Ставим в очередь…" : "Готовим…")}
            </span>
            <span className="font-mono text-[0.75rem] text-fg-subtle">{job ? `${pct}%` : ""}</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full border-2 border-edge bg-surface-3">
            <div
              className={`h-full transition-[width] duration-500 ease-out ${failed ? "bg-danger" : "bg-accent"}`}
              style={{ width: `${job ? Math.max(4, pct) : 4}%` }}
            />
          </div>
        </div>

        {job?.cached && (
          <p className="rounded-sm border-2 border-edge bg-surface-2 px-3 py-2 text-[0.75rem] text-fg-subtle">
            Провайдер не ответил — показан похожий результат из кэша
          </p>
        )}

        {job?.image ? (
          <div className="flex flex-wrap gap-2">
            <a href={job.image} download className="btn btn-ghost btn-sm">
              <IconDownload size={15} /> Скачать
            </a>
            {import.meta.env.DEV && (
              <button type="button" onClick={resetToStart} className="btn btn-primary btn-sm">
                <IconRefresh size={15} /> Сделать ещё
              </button>
            )}
            <CtaLink href={fullSet} className="btn btn-lime btn-sm">Полный комплект</CtaLink>
          </div>
        ) : failed ? (
          <button type="button" onClick={() => { if (title.trim() && category) void generate(); else resetToStart(); }} className="btn btn-ghost btn-sm w-full">
            <IconRefresh size={15} /> Повторить
          </button>
        ) : (
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-fg-subtle">
            результат — ИИ · одна генерация на браузер
          </p>
        )}
      </div>
    </div>
  );

  const stepBody = step === 1 ? stepOne : step === 2 ? stepTwo : step === 3 ? stepThree : stepFour;

  return (
    <section id="demo" className="section-y">
      <div className="container-x">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="sticker">демо</span>
            <span className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-fg-subtle">4 шага</span>
            {import.meta.env.DEV && (
              <button onClick={resetLimit} className="ml-auto inline-flex min-h-[40px] items-center rounded-sm border border-dashed border-border-strong px-2.5 font-mono text-[0.75rem] uppercase tracking-[0.1em] text-fg-subtle hover:text-fg" title="Только для разработки">
                сбросить лимит (тест)
              </button>
            )}
          </div>
          <h2 className="display-md max-w-2xl text-fg">Соберите карточку из&nbsp;одного фото</h2>
          {limitMsg && (
            <div role="alert" className="rounded-md border-2 border-edge bg-accent-2/15 p-4">
              <p className="text-[0.875rem] font-semibold text-fg">{limitMsg}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <CtaLink href={pricing} className="btn btn-primary btn-sm">Посмотреть тарифы</CtaLink>
                <a href="https://t.me/morzex" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">Написать нам</a>
                <button onClick={() => setLimitMsg("")} className="btn btn-ghost btn-sm">Закрыть</button>
              </div>
            </div>
          )}
          <ul className="flex flex-wrap gap-2">
            {[
              { label: "без регистрации", cls: "" },
              { label: "без оплаты", cls: "" },
              { label: "≈40 секунд", cls: "chip-accent" },
            ].map((b) => (
              <li key={b.label} className={`chip ${b.cls}`}>{b.label}</li>
            ))}
          </ul>
        </div>

        {exhausted ? (
          <div className="mt-8 card-surface p-6 text-center sm:p-10">
            <div className="mx-auto grid size-14 place-items-center rounded-full border-2 border-ink bg-accent-2 text-ink shadow-sm">
              <IconCheck size={26} stroke={2.4} />
            </div>
            <h3 className="display-md mt-4 text-fg">Демо уже использовано</h3>
            <p className="mx-auto mt-2 max-w-md text-[1rem] text-fg-muted">
              Одно демо на браузер — так очередь не забивается. Полный комплект открывает неограниченную генерацию.
            </p>
            <CtaLink href={fullSet} className="btn btn-primary mt-5">Создать полный комплект</CtaLink>
          </div>
        ) : (
          <div className="mt-8 card-surface p-4 sm:p-6 lg:p-8">
            {/* степпер */}
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-2">
              {STEPS.map((label, i) => {
                const n = i + 1;
                const active = step === n;
                const done = step > n;
                return (
                  <li key={label} className="flex items-center gap-2">
                    <span
                      className={`grid size-7 place-items-center rounded-full border-2 font-mono text-[0.75rem] font-bold shadow-xs ${
                        active || done ? "border-ink" : "border-edge"
                      } ${
                        active ? "bg-accent text-ink" : done ? "bg-accent-2 text-ink" : "bg-surface-2 text-fg-subtle"
                      }`}
                    >
                      {done ? <IconCheck size={14} stroke={3} /> : n}
                    </span>
                    <span className={`text-[0.75rem] font-bold ${active ? "text-fg" : "text-fg-subtle"}`}>{label}</span>
                    {i < STEPS.length - 1 && <span className="mx-1 h-0.5 w-4 bg-border sm:w-6" aria-hidden />}
                  </li>
                );
              })}
            </ol>

            {stepBody}

            {/* футер навигации */}
            {step === 2 && (
              <div className="mt-6 flex items-center justify-between gap-3 border-t-2 border-border pt-4">
                <button type="button" onClick={() => setStep(1)} className="btn btn-ghost btn-sm">
                  <IconArrowLeft size={15} /> Назад
                </button>
                <button type="button" onClick={toQuestions} disabled={analyzing} className="btn btn-primary btn-sm disabled:opacity-50">
                  Далее <IconArrowRight size={15} />
                </button>
              </div>
            )}
            {step === 3 && (
              <div className="mt-6 flex items-center justify-between gap-3 border-t-2 border-border pt-4">
                <button type="button" onClick={() => setStep(2)} className="btn btn-ghost btn-sm">
                  <IconArrowLeft size={15} /> Назад
                </button>
                <button type="button" onClick={generate} className="btn btn-primary btn-sm">
                  <IconSparkles size={15} /> Сгенерировать карточку
                </button>
              </div>
            )}

            {step === 1 && (
              <p className="mt-6 border-t-2 border-border pt-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-fg-subtle">
                одна генерация · результат — ИИ
              </p>
            )}
          </div>
        )}
      </div>

      {errorOpen && (
        <div
          className="fixed inset-0 z-[80] grid place-items-center bg-ink/70 p-4 backdrop-blur-sm"
          role="dialog" aria-modal="true" aria-labelledby="demo-error-title"
          onClick={(e) => { if (e.target === e.currentTarget) setErrorOpen(false); }}
        >
          <div className="w-[min(30rem,100%)] rounded-lg border-2 border-edge bg-surface p-6 shadow-lg">
            <span className="inline-flex size-11 items-center justify-center rounded-full border-2 border-ink bg-accent-2 text-[1.25rem]">!</span>
            <h3 id="demo-error-title" className="mt-4 font-display text-[1.5rem] font-bold text-fg">
              Упс, генерация не удалась
            </h3>
            <p className="mt-2 text-[0.875rem] leading-relaxed text-fg-muted">
              {job?.cached
                ? "Модель не ответила вовремя, поэтому мы показываем похожий пример из кэша — он ниже. Лимит бесплатной генерации не списан."
                : "Модель не ответила. Лимит бесплатной генерации не списан — можно спокойно попробовать ещё раз."}
            </p>
            <p className="mt-2 text-[0.875rem] text-fg-muted">
              Обычно помогает повторить через минуту. Если не выходит — напишите нам, разберёмся.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={() => { setErrorOpen(false); void generate(); }} className="btn btn-lime btn-sm">
                <IconRefresh size={15} /> Попробовать снова
              </button>
              <button type="button" onClick={() => setErrorOpen(false)} className="btn btn-ghost btn-sm">
                {job?.cached ? "Посмотреть пример" : "Закрыть"}
              </button>
            </div>
            <a href="https://t.me/morzex" target="_blank" rel="noreferrer"
               className="mt-3 inline-block text-[0.875rem] text-fg-muted underline decoration-fg/30 underline-offset-4 hover:text-fg">
              Не помогло? Напишите нам — разберёмся
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
