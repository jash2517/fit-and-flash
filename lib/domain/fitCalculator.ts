import { FitDimensions, FitCalculationResult, ModelType } from '@/types';

interface ApparelSpec {
  chest: number;
  waist: number;
  height: number;
  ease: number; // allowed positive ease before feeling loose
}

interface FootwearSpec {
  footLength: number;
  footWidth: number;
  archHeight: number;
}

const APPAREL_SIZE_CHART: Record<string, ApparelSpec> = {
  S: { chest: 92, waist: 74, height: 168, ease: 6 },
  M: { chest: 98, waist: 80, height: 174, ease: 6 },
  L: { chest: 105, waist: 87, height: 180, ease: 7 },
  XL: { chest: 112, waist: 94, height: 185, ease: 7 },
  XXL: { chest: 120, waist: 102, height: 190, ease: 8 },
};

const FOOTWEAR_SIZE_CHART: Record<string, FootwearSpec> = {
  'UK 7': { footLength: 25.4, footWidth: 9.4, archHeight: 3.0 },
  'UK 8': { footLength: 26.3, footWidth: 9.8, archHeight: 3.2 },
  'UK 9': { footLength: 27.1, footWidth: 10.1, archHeight: 3.3 },
  'UK 10': { footLength: 28.0, footWidth: 10.5, archHeight: 3.5 },
  'UK 11': { footLength: 28.9, footWidth: 10.9, archHeight: 3.7 },
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Computes a deterministic heuristic fit estimate (0-100) from explicit garment/footwear
 * size charts. Sensitive to all supplied body dimensions without artificial floor clamping.
 */
export function calculateFitEstimate(
  modelType: ModelType,
  size: string,
  dimensions: FitDimensions
): FitCalculationResult {
  if (modelType === 'sneaker') {
    const spec = FOOTWEAR_SIZE_CHART[size] ?? FOOTWEAR_SIZE_CHART['UK 9'];
    const length = clamp(dimensions.footLength ?? 27.0, 20, 34);
    const width = clamp(dimensions.footWidth ?? 10.0, 7, 14);
    const arch = clamp(dimensions.archHeight ?? 3.2, 1.5, 5.5);

    const lengthDiff = length - spec.footLength; // >0 means foot longer than shoe (tight)
    const widthDiff = width - spec.footWidth;
    const archDiff = Math.abs(arch - spec.archHeight);

    const penalty =
      Math.abs(lengthDiff) * 26 +
      Math.abs(widthDiff) * 18 +
      archDiff * 10;

    const score = Math.round(clamp(100 - penalty, 0, 100));

    const chestTension = clamp((lengthDiff + 1.5) / 3, 0, 1);
    const waistTension = clamp((widthDiff + 1.0) / 2, 0, 1);
    const shouldersTension = clamp(archDiff / 2, 0, 1);

    const tight = lengthDiff > 0.6 || widthDiff > 0.5;
    const loose = !tight && (lengthDiff < -0.7 || widthDiff < -0.6);

    const verdict: FitCalculationResult['verdict'] = tight
      ? 'tight'
      : loose
      ? 'relaxed'
      : 'ideal';

    const tensionColor: FitCalculationResult['tensionColor'] =
      verdict === 'tight' ? 'red' : verdict === 'relaxed' ? 'blue' : 'green';

    const verdictText =
      verdict === 'tight'
        ? `Snug Toebox / Width — Size Up Recommended (Heuristic)`
        : verdict === 'relaxed'
        ? `Roomy Fit — Consider Sizing Down (Heuristic)`
        : `Balanced Footwear Fit — True to Size (Heuristic)`;

    return {
      score,
      verdict,
      verdictText,
      tensionColor,
      tensionZones: { chestTension, waistTension, shouldersTension },
    };
  }

  // Apparel: t-shirts, hoodies, shirts, denim
  const spec = APPAREL_SIZE_CHART[size] ?? APPAREL_SIZE_CHART['L'];
  const chest = clamp(dimensions.chest, 70, 145);
  const waist = clamp(dimensions.waist, 55, 130);
  const height = clamp(dimensions.height, 140, 215);

  const chestDiff = chest - spec.chest; // >0 tighter
  const waistDiff = waist - spec.waist;
  const heightDiff = height - spec.height;

  const isDenim = modelType === 'denim';
  const chestWeight = isDenim ? 0.5 : 2.1;
  const waistWeight = isDenim ? 2.6 : 1.5;
  const heightWeight = 0.75;

  const penalty =
    Math.abs(chestDiff) * chestWeight +
    Math.abs(waistDiff) * waistWeight +
    Math.abs(heightDiff) * heightWeight;

  const score = Math.round(clamp(100 - penalty, 0, 100));

  const primaryDiff = isDenim ? waistDiff : chestDiff * 0.65 + waistDiff * 0.35;
  const tight = primaryDiff > 4 || (isDenim ? waistDiff > 4 : chestDiff > 5);
  const loose = !tight && primaryDiff < -spec.ease;

  const verdict: FitCalculationResult['verdict'] = tight
    ? 'tight'
    : loose
    ? 'relaxed'
    : 'ideal';

  const tensionColor: FitCalculationResult['tensionColor'] =
    verdict === 'tight' ? 'red' : verdict === 'relaxed' ? 'blue' : 'green';

  const verdictText =
    verdict === 'tight'
      ? `High Fabric Tension — Size Up Recommended (Heuristic)`
      : verdict === 'relaxed'
      ? `Boxy / Relaxed Drape — Lots of Room (Heuristic)`
      : `Ideal Streetwear Fit — True to Size (Heuristic)`;

  return {
    score,
    verdict,
    verdictText,
    tensionColor,
    tensionZones: {
      chestTension: clamp((chestDiff + 8) / 16, 0, 1),
      waistTension: clamp((waistDiff + 8) / 16, 0, 1),
      shouldersTension: clamp((Math.abs(heightDiff) + (chestDiff > 0 ? chestDiff : 0)) / 18, 0, 1),
    },
  };
}
