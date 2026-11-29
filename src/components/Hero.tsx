import { motion } from "motion/react";
import { ArrowRight, CircleCheck, Sparkles } from "lucide-react";
import { GlowButton, GlowOrb, Marquee, TiltCard } from "@/components/ui";

const CHIPS = ["Wildberries", "Ozon", "Яндекс Маркет", "5 слайдов в комплекте", "3:4 · 900×1200", "A/B обложек", "модерация пройдена"];

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden pt-32 pb-16 sm:pt-40">
      <div className="beams" aria-hidden />
      <GlowOrb className="-top-40 -left-32 hidden sm:block" size={560} opacity={0.3} />
      <GlowOrb className="top-24 right-0 hidden sm:block" size={420} opacity={0.22} />

      <div className="container-x relative">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="chip mb-6 w-fit">
              <Sparkles className="size-3.5 text-accent" />
              ИИ-фотограф для карточек WB и Ozon
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.05, ease: [0.19, 1, 0.22, 1] }}
              className="display-xl uppercase"
            >
              Фото товара,<br />
              которое <span className="text-accent text-glow">продаёт</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.15 }}
              className="mt-6 max-w-xl text-base text-fg-muted sm:text-lg"
            >
              Одно фото на белом фоне — и через две минуты комплект сцен, обложек и слайдов,
              готовых к загрузке. Без студии, без дизайнера, без «ИИ-глянца».
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.25 }}
              className="mt-8 flex flex-wrap items-center gap-3"
            >
              <GlowButton href="#demo">
                Попробовать бесплатно <ArrowRight className="size-4" />
              </GlowButton>
              <GlowButton href="#pricing" variant="ghost">Посмотреть тарифы</GlowButton>
            </motion.div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-fg-subtle">
              <span className="inline-flex items-center gap-1.5"><CircleCheck className="size-4 text-success" /> товар не перерисовывается</span>
              <span className="inline-flex items-center gap-1.5"><CircleCheck className="size-4 text-success" /> 0,38 ₽ за картинку</span>
              <span className="inline-flex items-center gap-1.5"><CircleCheck className="size-4 text-success" /> 2 минуты на комплект</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[440px]">
            <TiltCard intensity={9}>
              <div className="glow-ring overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-lg)]">
                <div className="relative aspect-[3/4]">
                  <img src="/img/p1.webp" alt="Карточка товара: кроссовки" className="size-full object-cover" loading="eager" />
                  <div className="absolute inset-x-3 top-3 flex items-center justify-between">
                    <span className="rounded-full bg-black/55 px-2.5 py-1 font-mono text-[10px] tracking-widest text-white/90 backdrop-blur">WILDBERRIES</span>
                    <span className="rounded-full bg-accent px-2.5 py-1 font-mono text-[10px] tracking-widest text-accent-fg">3:4 · 900×1200</span>
                  </div>
                  <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-black/45 p-3 backdrop-blur-md">
                    <div className="flex items-center justify-between text-white">
                      <div>
                        <p className="font-display text-sm uppercase tracking-wide">Кроссовки court</p>
                        <p className="text-[11px] text-white/70">дуб · утренний свет</p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-[10px] text-white/60">CTR</p>
                        <p className="font-display text-lg leading-none text-white">+34%</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </TiltCard>

            <motion.div
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5, duration: 0.6 }}
              className="absolute -left-8 top-14 hidden rounded-2xl border border-border bg-surface/95 px-3 py-2 text-xs shadow-[var(--shadow-lg)] backdrop-blur sm:block"
            >
              <span className="font-mono text-[10px] text-fg-muted">модерация</span>
              <p className="font-display text-sm uppercase">пройдена</p>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.62, duration: 0.6 }}
              className="absolute -right-6 bottom-10 hidden rounded-2xl border border-border bg-surface/95 px-3 py-2 text-xs shadow-[var(--shadow-lg)] backdrop-blur sm:block"
            >
              <span className="font-mono text-[10px] text-fg-muted">сохранность товара</span>
              <p className="font-display text-sm uppercase">10 / 10</p>
            </motion.div>
          </div>
        </div>

        <div className="mt-16 border-y border-border py-3">
          <Marquee speed={38}>
            {CHIPS.map((c) => (
              <span key={c} className="mx-3 inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] uppercase text-fg-subtle">
                <span className="size-1 rounded-full bg-accent" />
                {c}
              </span>
            ))}
          </Marquee>
        </div>
      </div>
    </section>
  );
}