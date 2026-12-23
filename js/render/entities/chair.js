export function addChair(r, parent, x = 0, z = 0.98) {
  const mat = r.mats.woodDark;
  r.box(0.48, 0.05, 0.48, mat, x, 0.48, z, parent);
  for (const dx of [-0.18, 0.18]) {
    r.box(0.05, 0.46, 0.05, mat, x + dx, 0.23, z - 0.18, parent);
    r.box(0.05, 1, 0.05, mat, x + dx, 0.5, z + 0.18, parent);
  }
  for (const y of [0.81, 0.96]) r.box(0.42, 0.095, 0.045, mat, x, y, z + 0.18, parent);
}
