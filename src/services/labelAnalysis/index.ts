import type { ApplicationSettings, CourierConfig, OCRTextRegion, Resident } from '../../types';
import { classifyCourier } from '../courierClassification';
import { extractFields } from '../fieldExtraction';
import { matchResident } from '../residentMatching';

export function analyzeLabelText(text: string, settings: ApplicationSettings, couriers: CourierConfig[], residents: Resident[], regions: OCRTextRegion[] = []) {
  const startedAt = performance.now();
  const classification = classifyCourier(text, couriers, settings.courierThreshold, settings.courierMargin);
  const classifiedAt = performance.now();
  const courier = couriers.find(c => c.displayName === classification.courier);
  const fields = extractFields(text, settings, courier, regions);
  const extractedAt = performance.now();
  const residentMatch = matchResident(fields, residents, settings);
  const matchedAt = performance.now();
  return { classification, fields, residentMatch, timings: {
    classificationMs: Math.round((classifiedAt - startedAt) * 10) / 10,
    fieldExtractionMs: Math.round((extractedAt - classifiedAt) * 10) / 10,
    residentMatchingMs: Math.round((matchedAt - extractedAt) * 10) / 10
  } };
}
