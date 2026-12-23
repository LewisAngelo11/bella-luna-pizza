import { rainSheet } from "../weather.js";

export function buildRain(r) {
  r.rainMap = rainSheet(r.root, -2.6, 1.86, 12.89, 4.4, 2.13, 0.8);
}
