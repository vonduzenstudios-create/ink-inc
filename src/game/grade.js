/** Grades by the least points, best first. A level gives up to 1000 for ink and 500 for time. */
export const GRADES = [
  { grade: 'S', from: 1000, note: 'Outstanding!' },
  { grade: 'A', from: 700, note: 'Very neat work.' },
  { grade: 'B', from: 400, note: 'Good. Try less ink or more speed.' },
  { grade: 'C', from: 0, note: 'Messy, but it works.' },
];

export const gradeFor = (points) => GRADES.find(({ from }) => points >= from);
