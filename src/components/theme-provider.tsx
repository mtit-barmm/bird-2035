import * as React from "react"
import { createContext, useCallback, useContext, useEffect, useState } from "react"

/**
 * Light, dark or the device's own setting. The choice is kept in this browser
 * under "bird-theme", which the public pages read too.
 *
 * Dark is the brand palette and the default. Light comes from the variables that
 * theme-colors.mjs builds out of the color classes, plus the tokens in index.css.
 * Put the class `dark` on a section that should stay dark in both.
 */
export type Theme = "dark" | "light" | "system"

type ThemeContextType = {
  theme: Theme
  /** The theme on screen now: "system" already worked out. */
  resolvedTheme: "dark" | "light"
  setTheme: (theme: Theme) => void
}

const ThemeContext = createContext<ThemeContextType | null>(null)
const prefersLight = () => window.matchMedia("(prefers-color-scheme: light)")

function readTheme(storageKey: string, fallback: Theme): Theme {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved === "light" || saved === "dark" || saved === "system") return saved
  } catch { /* storage unavailable: use the default */ }
  return fallback
}

export function ThemeProvider({ children, defaultTheme = "dark", storageKey = "bird-theme" }: {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
}) {
  const [theme, setThemeState] = useState<Theme>(() => readTheme(storageKey, defaultTheme))
  const [systemLight, setSystemLight] = useState(() => prefersLight().matches)
  const resolvedTheme = theme === "system" ? (systemLight ? "light" : "dark") : theme

  useEffect(() => {
    const media = prefersLight()
    const onSystem = () => setSystemLight(media.matches)
    // Another tab, or a public page open beside the platform.
    const onStorage = (e: StorageEvent) => { if (e.key === storageKey) setThemeState(readTheme(storageKey, defaultTheme)) }
    media.addEventListener("change", onSystem)
    window.addEventListener("storage", onStorage)
    return () => { media.removeEventListener("change", onSystem); window.removeEventListener("storage", onStorage) }
  }, [storageKey, defaultTheme])

  React.useLayoutEffect(() => {
    const root = document.documentElement
    root.classList.remove("light", "dark")
    root.classList.add(resolvedTheme)
    root.style.colorScheme = resolvedTheme
  }, [resolvedTheme])

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next)
    try { localStorage.setItem(storageKey, next) } catch { /* the choice lasts until the page closes */ }
  }, [storageKey])

  return <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>{children}</ThemeContext.Provider>
}

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext)
  if (!context) throw new Error("useTheme must be used within a ThemeProvider")
  return context
}
