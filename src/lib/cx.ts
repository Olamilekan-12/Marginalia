import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Join class names, letting the last Tailwind utility win. */
export const cx = (...parts: ClassValue[]) => twMerge(clsx(parts));
