import { useCallback, useEffect, useState } from "react";
import { Toaster } from "sonner";
import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { Showcase } from "@/components/Showcase";
import { Funnels } from "@/components/Funnels";
import { Features } from "@/components/Features";
import { Demo } from "@/components/Demo";
import { Pricing } from "@/components/Pricing";
import { Footer } from "@/components/Footer";
import { CommandPalette } from "@/components/CommandPalette";

type Theme = "dark" | "light";

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem("vitrina-theme");
    return saved === "light" ? "light" : "dark";
  });
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("vitrina-theme", theme);
  }, [theme]);

  const toggle = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <Nav theme={theme} onToggleTheme={toggle} onOpenPalette={() => setPaletteOpen(true)} />
      <main>
        <Hero />
        <Showcase />
        <Funnels />
        <Features />
        <Demo />
        <Pricing />
        <Footer />
      </main>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} onToggleTheme={toggle} theme={theme} />
      <Toaster
        theme={theme}
        position="bottom-right"
        toastOptions={{
          style: { background: "var(--surface)", color: "var(--fg)", border: "1px solid var(--border)" },
        }}
      />
    </>
  );
}
