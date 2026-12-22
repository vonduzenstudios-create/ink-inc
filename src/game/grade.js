/** Grades by the least share of ink left, best first. */
export const GRADES = [
  { grade: 'S', from: 0.7, note: 'Outstanding!' },
  { grade: 'A', from: 0.5, note: 'Very neat work.' },
  { grade: 'B', from: 0.3, note: 'Good. Try using less ink.' },
  { grade: 'C', from: 0, note: 'Messy, but it works.' },
];

export function gradeFor(share) {
  // Rounded like the percentage on screen, so 70% is always an S.
  const rounded = Math.round(share * 100) / 100;
  return GRADES.find(({ from }) => rounded >= from);
}
