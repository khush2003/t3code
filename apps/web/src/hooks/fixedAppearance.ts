import { createContext } from "react";

/**
 * A part of the page that keeps one look in every theme sets this for what it shows inside.
 * In a module of its own: tests replace `useTheme` whole, and this must still be there.
 */
export const FixedAppearance = createContext<"light" | "dark" | null>(null);
