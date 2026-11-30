import { useCallback, useEffect, useState } from "react";
import { Toaster } from "sonner";
import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { Ticker } from "@/components/Ticker";
import { Demo } from "@/components/Demo";
import { Funnel } from "@/components/Funnel";
import { Styles } from "@/components/Styles";
import { Showcase } from "@/components/Showcase";
import { How } from "@/components/How";
import { Pricing } from "@/components/Pricing";
import { Faq } from "@/components/Faq";
import { Footer } from "@/components/Footer";
import { Admin } from "@/components/Admin";

type Theme = "dark" | "light";

export default function App() {
  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem("vitrina-theme") === "light" ? "light" : "dark"
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("vitrina-theme", theme);
  }, [theme]);

  const toggle = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), []);

  if (window.location.pathname.replace(/\/+$/, "") === "/admin") {
    return (
      <>
        <Admin />
        <Toaster theme={theme} position="bottom-right"
          toastOptions={{ style: { background: "var(--surface)", color: "var(--fg)", border: "1px solid var(--border)" } }} />
      </>
    );
  }

  return (
    <>
      <Nav theme={theme} onToggleTheme={toggle} />
      <main>
        <Hero />
        <Ticker />
        <Demo />
        <Funnel />
        <Styles />
        <Showcase />
        <How />
        <Pricing />
        <Faq />
        <Footer />
      </main>
      <Toaster theme={theme} position="bottom-right"
        toastOptions={{ style: { background: "var(--surface)", color: "var(--fg)", border: "1px solid var(--border)" } }} />
    </>
  );
}