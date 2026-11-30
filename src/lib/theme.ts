export type Mode = "paper" | "ink";
export const MODE_KEY = "marginalia:mode";

/**
 * Runs before first paint. A saved choice wins; otherwise the operating system decides, so someone who
 * reads at night never gets a white flash. Light ("paper") is the absence of the attribute.
 */
export const modeBootScript = `try{var m=localStorage.getItem("${MODE_KEY}");if(m==="ink"||(!m&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.setAttribute("data-mode","ink")}catch(e){}`;
