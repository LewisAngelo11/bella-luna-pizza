// Repisa sujeta a los dos montantes de la mesa de preparación.
export function buildPizzaBoxes(r, table) {
  const { wood, metalDark } = r.mats;
  r.box(2.68,.075,.56,wood,0,1.99,.25,table);
  for (const x of [-1.26,1.26]) {
    r.box(.06,1.08,.06,metalDark,x,1.48,.46,table);
    r.box(.06,.06,.5,metalDark,x,1.92,.25,table);
  }
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < [3,5,2,4][i]; j++) {
      const y = 2.0675 + j*.082, x = -.9 + i*.6 + .014*Math.sin(j*7+i);
      r.box(.5,.08,.5,r.mat(0xd4b896),x,y,.25,table);
      r.box(.33,.021,.015,r.mat(0xaa3030),x,y,0,table);
    }
  }
}
