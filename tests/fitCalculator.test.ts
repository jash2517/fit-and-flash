import { describe, it, expect } from 'vitest';
import { calculateFitEstimate } from '@/lib/domain/fitCalculator';

describe('calculateFitEstimate (FIT-01, FIT-02)', () => {
  it('scores ideal apparel measurements near 100 and returns ideal verdict', () => {
    const res = calculateFitEstimate('apparel', 'L', {
      chest: 105,
      waist: 87,
      height: 180,
    });
    expect(res.score).toBeGreaterThanOrEqual(95);
    expect(res.verdict).toBe('ideal');
    expect(res.tensionColor).toBe('green');
  });

  it('drops well below 68% for incompatible apparel dimensions (no artificial floor)', () => {
    const res = calculateFitEstimate('apparel', 'S', {
      chest: 126,
      waist: 108,
      height: 205,
    });
    expect(res.score).toBeLessThan(30);
    expect(res.verdict).toBe('tight');
    expect(res.tensionColor).toBe('red');
  });

  it('responds to height changes on apparel', () => {
    const idealH = calculateFitEstimate('hoodie', 'M', { chest: 98, waist: 80, height: 174 });
    const tallH = calculateFitEstimate('hoodie', 'M', { chest: 98, waist: 80, height: 204 });
    expect(tallH.score).toBeLessThan(idealH.score);
  });

  it('drops below 72% for incompatible sneaker dimensions and responds to footWidth', () => {
    const ideal = calculateFitEstimate('sneaker', 'UK 9', {
      chest: 100,
      waist: 82,
      height: 176,
      footLength: 27.1,
      footWidth: 10.1,
      archHeight: 3.3,
    });
    const wide = calculateFitEstimate('sneaker', 'UK 9', {
      chest: 100,
      waist: 82,
      height: 176,
      footLength: 31.0,
      footWidth: 12.0,
      archHeight: 5.0,
    });
    expect(ideal.score).toBeGreaterThanOrEqual(95);
    expect(wide.score).toBeLessThan(30);
    expect(wide.verdict).toBe('tight');
  });
});
