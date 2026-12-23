export function buildPizzaBoxes(r) {
  r.box(2.0, 0.08, 0.55, r.mats.wood, 4.4, 2.2, 8);
  for (const x of [3.45, 5.35]) r.box(0.06, 0.7, 0.5, r.mats.woodDark, x, 1.9, 8);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j <= i + 1; j++) {
      const y = 2.28 + j * 0.082;
      r.box(0.5, 0.08, 0.5, r.mat(0xd4b896), 3.84 + i * 0.56, y, 8);
      r.box(0.33, 0.021, 0.015, r.mat(0xaa3030), 3.84 + i * 0.56, y, 7.75);
    }
  }
}
