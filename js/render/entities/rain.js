import { rainSheet } from "../weather.js";

export function buildRain(r) {
  r.rainMap = rainSheet(r.root, -3, 1.86, 12.89, 3.72, 2.13, 0.8);
  const rain = r.root.children.at(-1).clone();
  rain.position.x = 3;
  r.root.add(rain);
}
