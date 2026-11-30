import { Command } from "cmdk";
import { Moon, Sun, Zap, ArrowRight, Sparkles, Gauge } from "lucide-react";

const NAV = [
  { id: "showcase", label: "Витрина карточек", icon: Sparkles },
  { id: "funnels", label: "Фотоворонка", icon: ArrowRight },
  { id: "features", label: "Возможности", icon: Gauge },
  { id: "pricing", label: "Тарифы", icon: ArrowRight },
  { id: "demo", label: "Живая демонстрация", icon: Zap },
  { id: "contact", label: "Оставить заявку", icon: ArrowRight },
];

export function CommandPalette({
  open,
  onOpenChange,
  onToggleTheme,
  theme,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onToggleTheme: () => void;
  theme: "dark" | "light";
}) {
  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Команды"
      className="fixed inset-0 z-[100]"
      overlayClassName="fixed inset-0 bg-black/55 backdrop-blur-sm"
      contentClassName="fixed left-1/2 top-[18vh] w-[92vw] max-w-[35.0rem] -translate-x-1/2 overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface shadow-[var(--shadow-lg)]"
    >
      <Command.Input
        placeholder="Куда идём? Тарифы, демо, заявка…"
        className="w-full border-b border-border bg-transparent px-4 py-3.5 text-sm outline-none placeholder:text-fg-subtle"
      />
      <Command.List className="max-h-[20.0rem] overflow-y-auto p-2">
        <Command.Empty className="px-3 py-6 text-center text-sm text-fg-subtle">Ничего не нашлось</Command.Empty>
        <Command.Group heading="Разделы" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[0.625rem] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-widest [&_[cmdk-group-heading]]:text-fg-subtle">
          {NAV.map((n) => (
            <Command.Item
              key={n.id}
              value={n.label}
              onSelect={() => {
                document.getElementById(n.id)?.scrollIntoView({ behavior: "smooth" });
                onOpenChange(false);
              }}
              className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-sm text-fg-muted aria-selected:bg-accent-soft aria-selected:text-fg"
            >
              <n.icon className="size-4 text-accent" /> {n.label}
            </Command.Item>
          ))}
        </Command.Group>
        <Command.Group heading="Действия" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[0.625rem] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-widest [&_[cmdk-group-heading]]:text-fg-subtle">
          <Command.Item
            value="сменить тему"
            onSelect={() => { onToggleTheme(); onOpenChange(false); }}
            className="flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-sm text-fg-muted aria-selected:bg-accent-soft aria-selected:text-fg"
          >
            {theme === "dark" ? <Sun className="size-4 text-accent" /> : <Moon className="size-4 text-accent" />}
            {theme === "dark" ? "Светлая тема" : "Тёмная тема"}
          </Command.Item>
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
