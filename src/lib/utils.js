import { clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

import { fontSize, radii } from "@/theme/tokens";

// tailwind-merge only knows Tailwind's built-in scale. Without this, a custom size such as
// `text-label` reads as a text COLOUR, so cn("text-label", "text-white") would drop the size.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: Object.keys(fontSize),
      radius: Object.keys(radii),
    },
  },
});

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
