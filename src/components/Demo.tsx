import { useState } from "react";
import { motion } from "motion/react";
import { Loader2, Play, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { api, type DemoStatus } from "@/lib/api";
import { GlowButton, SectionHeading } from "@/components/ui";

const CATEGORIES = [
  { id: "shoes", label: "Обувь" },
  { id: "cosmetics", label: "Косметика" },
  { id: "bags", label: "Сумки" },
  { id: "furniture", label: "Мебель" },
];

export function Demo() {
  const [product, setProduct] = useState("Кроссовки court");
  const [category, setCategory] = useState("shoes");
  const [slides, setSlides] = useState(5);
  const [job, setJob] = useState<DemoStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    setJob(null);
    try {
      const { job_id } = await api.demo({ product, category, slides });
      toast.info("Задание в очереди", { description: "Сцена → слайды → проверка" });
      const poll = async () => {
        const s = await api.demoStatus(job_id);
        setJob(s);
        if (s.status !== "done") setTimeout(poll, 900);
        else {
          setBusy(false);
          toast.success("Комплект готов", { description: `${slides} слайдов · ${s.elapsed}s · ${s.cost_rub} ₽` });
        }
      };
      poll();
    } catch {
      setBusy(false);
      toast.error("Не получилось запустить демо");
    }
  };

  return (
    <section id="demo" className="relative py-[var(--section-y)]">
      <div className="container-x">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Живая демонстрация" title={<>Проверьте очередь<br />прямо здесь</>} lead="Введите название товара — задание уйдёт в очередь, и вы увидите этапы, которые проходит комплект. Это настоящий запрос к API и базе." />
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="chip">очередь 3 воркера</span>
              <span className="chip">прогресс по этапам</span>
              <span className="chip">кэш по фото</span>
            </div>
          </div>

          <div className="glow-ring rounded-[var(--radius-xl)] border border-border bg-surface p-5 shadow-[var(--shadow-lg)] sm:p-7">
            <div className="flex items-center gap-2 text-xs text-fg-subtle">
              <Sparkles className="size-3.5 text-accent" /> демо-задание
            </div>

            <label className="mt-5 block text-xs text-fg-subtle">Название товара</label>
            <input
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none transition-colors focus:border-accent-line"
              placeholder="Например: Кроссовки court"
            />

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-fg-subtle">Категория</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-accent-line"
                >
                  {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-fg-subtle">Слайдов</label>
                <input
                  type="range" min={1} max={8} value={slides}
                  onChange={(e) => setSlides(Number(e.target.value))}
                  className="mt-3 w-full accent-[var(--accent)]"
                />
                <p className="mt-1 font-mono text-[11px] text-fg-muted">{slides} слайдов</p>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-3">
              <GlowButton onClick={start} disabled={busy}>
                {busy ? <><Loader2 className="size-4 animate-spin" /> Собираем</> : <><Play className="size-4" /> Запустить демо</>}
              </GlowButton>
              <span className="text-[11px] text-fg-subtle">≈18 секунд</span>
            </div>

            {job && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-6">
                <div className="flex items-center justify-between text-[11px] text-fg-muted">
                  <span>{job.stage}</span>
                  <span className="font-mono">{Math.round(job.progress * 100)}%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
                  <motion.div className="h-full bg-accent" animate={{ width: `${job.progress * 100}%` }} transition={{ ease: "linear", duration: 0.5 }} />
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-[var(--radius-sm)] bg-surface-2 p-2">
                    <p className="font-display text-lg">{job.minutes_saved}</p>
                    <p className="text-[10px] text-fg-subtle">минут сэкономлено</p>
                  </div>
                  <div className="rounded-[var(--radius-sm)] bg-surface-2 p-2">
                    <p className="font-display text-lg">{job.cost_rub} ₽</p>
                    <p className="text-[10px] text-fg-subtle">себестоимость</p>
                  </div>
                  <div className="rounded-[var(--radius-sm)] bg-surface-2 p-2">
                    <p className="font-display text-lg">{job.elapsed}s</p>
                    <p className="text-[10px] text-fg-subtle">в очереди</p>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
