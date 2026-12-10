import { describe, expect, it } from 'vitest';
import {
  GRADE_OPTIONS_FOR_KT,
  GRADE_TABLE,
  calculateCGPI,
  calculateLabPercent,
  calculateMinEndSem,
  calculateSGPI,
  calculateTheoryPercent,
  cgpiToPercentage,
  gradeToGradePoint,
  totalMarksToGrade,
} from './calculator';

describe('GRADE_TABLE', () => {
  it('lists MU REV-2019 boundaries from O down to F', () => {
    expect(GRADE_TABLE.map((row) => [row.min, row.grade, row.gp])).toEqual([
      [80, 'O', 10],
      [75, 'A+', 9],
      [70, 'A', 8],
      [60, 'B+', 7],
      [50, 'B', 6],
      [45, 'C', 5],
      [40, 'P', 4],
      [0, 'F', 0],
    ]);
  });

  it('offers only passing grades for KT recovery', () => {
    expect(GRADE_OPTIONS_FOR_KT).toEqual(['O', 'A+', 'A', 'B+', 'B', 'C', 'P']);
  });
});

describe('totalMarksToGrade', () => {
  it.each([
    [100, 'O', 10],
    [80, 'O', 10],
    [79.5, 'O', 10],
    [79.4, 'A+', 9],
    [75, 'A+', 9],
    [74.5, 'A+', 9],
    [74.4, 'A', 8],
    [70, 'A', 8],
    [69.5, 'A', 8],
    [69.4, 'B+', 7],
    [60, 'B+', 7],
    [59.5, 'B+', 7],
    [59.4, 'B', 6],
    [50, 'B', 6],
    [49.5, 'B', 6],
    [49.4, 'C', 5],
    [45, 'C', 5],
    [44.5, 'C', 5],
    [44.4, 'P', 4],
    [40, 'P', 4],
    [39.5, 'P', 4],
    [39.4, 'F', 0],
    [0, 'F', 0],
    [-5, 'F', 0],
    [120, 'O', 10],
  ])('maps %s to %s (%s)', (marks, grade, gp) => {
    const result = totalMarksToGrade(marks);
    expect(result).toMatchObject({ grade, gp });
    expect(result.label).toEqual(expect.any(String));
  });

  it('returns a copy so callers cannot mutate the shared table', () => {
    const result = totalMarksToGrade(90);
    result.gp = 0;
    result.grade = 'F';
    expect(GRADE_TABLE[0]).toMatchObject({ grade: 'O', gp: 10 });
  });
});

describe('gradeToGradePoint', () => {
  it.each([
    ['O', 10],
    ['A+', 9],
    ['A', 8],
    ['B+', 7],
    ['B', 6],
    ['C', 5],
    ['P', 4],
    ['F', 0],
  ])('maps %s to %s', (grade, gp) => {
    expect(gradeToGradePoint(grade)).toBe(gp);
  });

  it('returns 0 for an unknown grade', () => {
    expect(gradeToGradePoint('o')).toBe(0);
    expect(gradeToGradePoint('Z')).toBe(0);
    expect(gradeToGradePoint('')).toBe(0);
  });
});

describe('calculateTheoryPercent', () => {
  it('uses the default 20 IA + 80 end-sem scale', () => {
    expect(calculateTheoryPercent(20, 80)).toBe(100);
    expect(calculateTheoryPercent(16, 64)).toBe(80);
    expect(calculateTheoryPercent(10, 40)).toBe(50);
    expect(calculateTheoryPercent(20, 60)).toBe(80);
    expect(calculateTheoryPercent(20, 60, null)).toBe(80);
    expect(calculateTheoryPercent(20, 60, {})).toBe(80);
  });

  it('rounds to the nearest integer and treats missing marks as zero', () => {
    expect(calculateTheoryPercent(1, 1, { maxIA: 1, maxEndSem: 2 })).toBe(67);
    expect(calculateTheoryPercent(null, undefined)).toBe(0);
    expect(calculateTheoryPercent(0, 0)).toBe(0);
  });

  it('honors a custom scale and a partial config', () => {
    expect(calculateTheoryPercent(10, 20, { maxIA: 20, maxEndSem: 80 })).toBe(30);
    expect(calculateTheoryPercent(5, 5, { maxIA: 10, maxEndSem: 10 })).toBe(50);
    expect(calculateTheoryPercent(20, 60, { maxIA: 40 })).toBe(67);
  });

  it('returns 0 when the component has no maximum marks', () => {
    expect(calculateTheoryPercent(1, 1, { maxIA: 0, maxEndSem: 0 })).toBe(0);
  });
});

describe('calculateLabPercent', () => {
  it('uses the default 25 TW + 25 oral scale', () => {
    expect(calculateLabPercent(25, 25)).toBe(100);
    expect(calculateLabPercent(20, 15)).toBe(70);
    expect(calculateLabPercent(10, 10)).toBe(40);
    expect(calculateLabPercent(null, undefined)).toBe(0);
  });

  it('honors project-scale TW and oral maxima', () => {
    expect(calculateLabPercent(40, 40, { maxTW: 50, maxOral: 50 })).toBe(80);
    expect(calculateLabPercent(20, 15, { maxTW: 50, maxOral: 25 })).toBe(47);
  });

  it('returns 0 when the lab component has no maximum marks', () => {
    expect(calculateLabPercent(10, 10, { maxTW: 0, maxOral: 0 })).toBe(0);
  });
});

describe('calculateSGPI', () => {
  it('weights theory and lab grade points by their own credits', () => {
    const theoryPercent = calculateTheoryPercent(16, 64, { maxIA: 20, maxEndSem: 80 });
    const labPercent = calculateLabPercent(20, 15, { maxTW: 25, maxOral: 25 });

    const result = calculateSGPI([
      { rowType: 'theory', credits: 3, percent: theoryPercent, name: 'DBMS' },
      { rowType: 'lab', credits: 1, percent: labPercent, name: 'DBMS' },
    ]);

    expect(theoryPercent).toBe(80);
    expect(labPercent).toBe(70);
    expect(result.sgpi).toBe(9.5);
    expect(result.totalCredits).toBe(4);
    expect(result.earnedCredits).toBe(4);
    expect(result.rowResults).toEqual([
      expect.objectContaining({
        rowType: 'theory',
        grade: 'O',
        gradePoint: 10,
        creditGP: 30,
        computedPercent: 80,
      }),
      expect.objectContaining({
        rowType: 'lab',
        grade: 'A',
        gradePoint: 8,
        creditGP: 8,
        computedPercent: 70,
      }),
    ]);
  });

  it('keeps failed credits in the denominator but not in earned credits', () => {
    const result = calculateSGPI([
      { rowType: 'theory', credits: 3, percent: 28 },
      { rowType: 'lab', credits: 1, percent: 100 },
    ]);

    expect(result.sgpi).toBe(2.5);
    expect(result.totalCredits).toBe(4);
    expect(result.earnedCredits).toBe(1);
    expect(result.rowResults.map((row) => row.grade)).toEqual(['F', 'O']);
  });

  it('rounds SGPI to two decimal places', () => {
    const result = calculateSGPI([
      { rowType: 'theory', credits: 3, percent: 72 },
      { rowType: 'theory', credits: 4, percent: 61 },
      { rowType: 'lab', credits: 1, percent: 46 },
    ]);

    expect(result.rowResults.map((row) => row.gradePoint)).toEqual([8, 7, 5]);
    expect(result.sgpi).toBe(7.13);
  });

  it('uses a cleared KT grade instead of the scored percent', () => {
    const result = calculateSGPI([
      {
        rowType: 'theory',
        credits: 3,
        percent: 28,
        backlogOverride: { cleared: true, newGrade: 'A+' },
      },
      { rowType: 'lab', credits: 1, percent: 100 },
    ]);

    expect(result.sgpi).toBe(9.25);
    expect(result.earnedCredits).toBe(4);
    expect(result.rowResults[0]).toMatchObject({
      grade: 'A+',
      gradeLabel: 'Excellent',
      gradePoint: 9,
      creditGP: 27,
    });
  });

  it('ignores a backlog override that is not cleared or has no new grade', () => {
    const uncleared = calculateSGPI([
      {
        rowType: 'theory',
        credits: 4,
        percent: 80,
        backlogOverride: { cleared: false, newGrade: 'P' },
      },
    ]);
    const missingGrade = calculateSGPI([
      {
        rowType: 'theory',
        credits: 4,
        percent: 80,
        backlogOverride: { cleared: true, newGrade: '' },
      },
    ]);

    expect(uncleared.sgpi).toBe(10);
    expect(missingGrade.sgpi).toBe(10);
  });

  it('treats an unknown KT grade as zero points', () => {
    const result = calculateSGPI([
      {
        rowType: 'theory',
        credits: 4,
        percent: 90,
        backlogOverride: { cleared: true, newGrade: 'Z' },
      },
    ]);

    expect(result.sgpi).toBe(0);
    expect(result.earnedCredits).toBe(4);
    expect(result.rowResults[0]).toMatchObject({ grade: 'Z', gradePoint: 0, gradeLabel: '' });
  });

  it('treats a missing percent as a fail and returns zero for an empty semester', () => {
    const missing = calculateSGPI([{ rowType: 'theory', credits: 2, percent: undefined }]);
    const empty = calculateSGPI([]);

    expect(missing.sgpi).toBe(0);
    expect(missing.earnedCredits).toBe(0);
    expect(missing.rowResults[0].grade).toBe('F');
    expect(empty).toEqual({
      sgpi: 0,
      totalCredits: 0,
      earnedCredits: 0,
      rowResults: [],
    });
  });
});

describe('calculateCGPI', () => {
  it('averages semester SGPIs weighted by credits', () => {
    const cgpi = calculateCGPI([
      { sgpi: 7.5, totalCredits: 18 },
      { sgpi: 8.25, totalCredits: 22 },
    ]);

    expect(cgpi).toBe(7.91);
  });

  it('skips semesters with no SGPI or no credits', () => {
    const cgpi = calculateCGPI([
      { sgpi: 8, totalCredits: 20 },
      { sgpi: 0, totalCredits: 20 },
      { sgpi: -1, totalCredits: 20 },
      { sgpi: 9, totalCredits: 0 },
      { sgpi: 9, totalCredits: 20 },
    ]);

    expect(cgpi).toBe(8.5);
  });

  it('returns 0 when nothing counts', () => {
    expect(calculateCGPI([])).toBe(0);
    expect(calculateCGPI([{ sgpi: 0, totalCredits: 20 }])).toBe(0);
  });
});

describe('cgpiToPercentage', () => {
  it('uses 7.1×CGPI+12 below 7 and 7.4×CGPI+12 at 7 or above, rounded up', () => {
    expect(cgpiToPercentage(6)).toBe(55);
    expect(cgpiToPercentage(6.5)).toBe(59);
    expect(cgpiToPercentage(6.99)).toBe(62);
    expect(cgpiToPercentage(7)).toBe(64);
    expect(cgpiToPercentage(7.5)).toBe(68);
    expect(cgpiToPercentage(8)).toBe(72);
    expect(cgpiToPercentage(8.5)).toBe(75);
    expect(cgpiToPercentage(9)).toBe(79);
    expect(cgpiToPercentage(10)).toBe(86);
  });

  it('returns 0 for a non-positive CGPI', () => {
    expect(cgpiToPercentage(0)).toBe(0);
    expect(cgpiToPercentage(-1)).toBe(0);
  });
});

describe('calculateMinEndSem', () => {
  const theory = (overrides) => ({
    name: 'Maths',
    label: 'Maths — Theory',
    rowType: 'theory',
    credits: 4,
    lockedMarks: 16,
    remainingMax: 80,
    totalMax: 100,
    ...overrides,
  });

  it('starts at the lowest passing grade and upgrades until the target SGPI is met', () => {
    const result = calculateMinEndSem(8, [theory()]);

    expect(result.feasible).toBe(true);
    expect(result.achievedSGPI).toBe(8);
    expect(result.results).toEqual([
      expect.objectContaining({
        name: 'Maths',
        targetGrade: 'A',
        targetGP: 8,
        minRemaining: 54,
        critical: false,
        remainingMax: 80,
        credits: 4,
      }),
    ]);
  });

  it('asks for an O when the target is a perfect 10', () => {
    const result = calculateMinEndSem(10, [theory({ lockedMarks: 16 })]);

    expect(result.feasible).toBe(true);
    expect(result.achievedSGPI).toBe(10);
    expect(result.results[0]).toMatchObject({
      targetGrade: 'O',
      minRemaining: 64,
      critical: false,
    });
  });

  it('reports an impossible target after every subject is already at O', () => {
    const result = calculateMinEndSem(10.01, [theory({ lockedMarks: 0 })]);

    expect(result.feasible).toBe(false);
    expect(result.achievedSGPI).toBe(10);
    expect(result.results[0]).toMatchObject({
      targetGrade: 'O',
      minRemaining: 80,
      critical: false,
    });
  });

  it('keeps the minimum pass when internals already satisfy the target', () => {
    const result = calculateMinEndSem(4, [
      theory({ name: 'A', credits: 2, lockedMarks: 20 }),
      theory({ name: 'B', credits: 2, lockedMarks: 20 }),
    ]);

    expect(result.feasible).toBe(true);
    expect(result.achievedSGPI).toBe(4);
    expect(result.results.map((row) => row.targetGrade)).toEqual(['P', 'P']);
    expect(result.results.map((row) => row.minRemaining)).toEqual([20, 20]);
  });

  it('upgrades the higher-credit subject first', () => {
    const result = calculateMinEndSem(6, [
      theory({ name: 'Short', label: 'Short', credits: 1, lockedMarks: 0 }),
      theory({ name: 'Long', label: 'Long', credits: 4, lockedMarks: 0 }),
    ]);

    expect(result.feasible).toBe(true);
    expect(result.achievedSGPI).toBe(6.4);
    expect(result.results.map((row) => [row.name, row.targetGrade, row.minRemaining])).toEqual([
      ['Short', 'P', 40],
      ['Long', 'B+', 60],
    ]);
  });

  it('breaks credit ties by original subject order', () => {
    const result = calculateMinEndSem(4.1, [
      theory({ name: 'First', credits: 2, lockedMarks: 20 }),
      theory({ name: 'Second', credits: 2, lockedMarks: 20 }),
    ]);

    expect(result.results.map((row) => [row.name, row.targetGrade])).toEqual([
      ['First', 'C'],
      ['Second', 'P'],
    ]);
    expect(result.achievedSGPI).toBe(4.5);
    expect(result.feasible).toBe(true);
  });

  it('flags a critical warning when the required marks exceed the remaining maximum', () => {
    const result = calculateMinEndSem(8, [
      theory({
        credits: 3,
        lockedMarks: 10,
        remainingMax: 30,
        totalMax: 100,
      }),
    ]);

    expect(result.feasible).toBe(true);
    expect(result.achievedSGPI).toBe(8);
    expect(result.results[0]).toMatchObject({
      targetGrade: 'A',
      targetGP: 8,
      minRemaining: 60,
      critical: true,
      remainingMax: 30,
    });
  });

  it('uses the lab total and oral maximum when predicting a practical', () => {
    const result = calculateMinEndSem(8, [
      {
        name: 'Project',
        label: 'Project',
        rowType: 'lab',
        credits: 4,
        lockedMarks: 40,
        remainingMax: 50,
        totalMax: 100,
      },
    ]);

    expect(result.feasible).toBe(true);
    expect(result.results[0]).toMatchObject({
      rowType: 'lab',
      targetGrade: 'A',
      minRemaining: 30,
      critical: false,
    });
  });

  it('marks a project oral as critical when an O cannot fit in the remaining marks', () => {
    const result = calculateMinEndSem(10, [
      {
        name: 'Project Phase II',
        label: 'Project Phase II',
        rowType: 'lab',
        credits: 6,
        lockedMarks: 10,
        remainingMax: 50,
        totalMax: 100,
      },
    ]);

    expect(result.feasible).toBe(true);
    expect(result.achievedSGPI).toBe(10);
    expect(result.results[0]).toMatchObject({
      targetGrade: 'O',
      minRemaining: 70,
      critical: true,
    });
  });

  it('does not require extra marks once locked marks already clear a grade', () => {
    const result = calculateMinEndSem(10, [theory({ lockedMarks: 80 })]);

    expect(result.results[0]).toMatchObject({
      targetGrade: 'O',
      minRemaining: 0,
      critical: false,
    });
  });

  it('does not mutate the input rows', () => {
    const rows = [theory()];
    const snapshot = structuredClone(rows);

    calculateMinEndSem(9, rows);

    expect(rows).toEqual(snapshot);
  });

  it('returns an infeasible empty prediction when there are no subjects', () => {
    const result = calculateMinEndSem(8, []);

    expect(result.feasible).toBe(false);
    expect(result.results).toEqual([]);
    expect(result.achievedSGPI).toBeNaN();
  });
});
