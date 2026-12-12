import { Color } from "three";

/**
 * Reads a theme token (for example "--primary") as a three.js Color, so the 3D scene uses the
 * same colors as the rest of the UI. The tokens are oklch, which three.js cannot parse, so we
 * let the browser paint one pixel and read back the sRGB value.
 */
export function readThemeColor(token: string): Color {
  const probe = document.createElement("span");
  probe.style.color = `var(${token})`;
  probe.style.display = "none";
  document.body.appendChild(probe);
  const css = getComputedStyle(probe).color;
  probe.remove();

  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!ctx) return new Color(1, 1, 1);
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return new Color().setRGB(r / 255, g / 255, b / 255, "srgb");
}
