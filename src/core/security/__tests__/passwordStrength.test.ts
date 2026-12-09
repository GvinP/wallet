import { estimatePasswordStrength } from '../passwordStrength';

describe('estimatePasswordStrength', () => {
  it.each([
    ['short', 0, false],
    ['aaaaaaaaaaaaaaaa', 1, false],
    ['password1234', 1, false],
    ['1234567890', 1, false],
    ['horsesmoon', 2, true],
    ['bluehorsemoon', 3, true],
    ['Blue-Horse-Moon', 4, true],
    ['correct horse battery staple', 4, true],
    ['T7#kq!Vz2@pL9m', 4, true],
  ])('%s → score %i', (password, score, acceptable) => {
    const result = estimatePasswordStrength(password);
    expect(result.score).toBe(score);
    expect(result.acceptable).toBe(acceptable);
  });
});
