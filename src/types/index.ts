export type BBox = { x0: number; y0: number; x1: number; y1: number };
export interface OCRTextRegion { text: string; confidence: number; bbox: BBox; level: 'block' | 'line' | 'word' }
export interface OCRResult { text: string; confidence: number; regions: OCRTextRegion[]; initializationMs: number; processingMs: number }
export interface CourierRule { type: 'keyword' | 'regex'; value: string; weight: number; enabled: boolean }
export interface CourierTemplate { id: string; region: { x: number; y: number; width: number; height: number }; recipientAnchors?: string[] }
export interface CourierRecipientLayout { nameLine: number; unitAddressLine: number; postalCityLine: number; headerKeywords: string[] }
export interface CourierConfig { id: string; displayName: string; rules: CourierRule[]; recipientAnchors: string[]; senderAnchors?: string[]; trackingPatterns: string[]; templates: CourierTemplate[]; recipientLayout?: CourierRecipientLayout }
export interface CourierClassificationResult { courier: string; score: number; alternatives: { courier: string; score: number }[]; matchedRules: { courier: string; rule: CourierRule }[]; explanation: string }
export interface ExtractedLabelFields { recipientName: string; unit: string; street: string; city: string; province: string; postalCode: string; courier: string; trackingNumber: string; warnings: string[] }
export interface Resident { id: string; firstName: string; lastName: string; fullName: string; unit: string; aliases: string[]; email: string; active: boolean }
export interface MatchCandidate { resident: Resident; score: number; evidence: string[]; conflicts: string[] }
export interface ResidentMatchResult { status: 'verified' | 'possible' | 'unresolved'; suggested?: Resident; candidates: MatchCandidate[]; evidence: string[]; conflicts: string[]; explanation: string }
export type ParcelStatus = 'Awaiting collection' | 'Collected' | 'Returned';
export interface Parcel { id: string; trackingNumber: string; courier: string; residentId: string; recipientName: string; unit: string; receivedAt: string; status: ParcelStatus; collectedAt?: string; storageLocation: string; notes: string; ocrProcessingMs: number; ocrSource?: 'browser-tesseract' | 'apple-shortcuts' | 'manual'; original: ExtractedLabelFields; corrected: ExtractedLabelFields; manualCorrection: boolean; image?: Blob }
export interface OCRTestResult { id: string; timestamp: string; width: number; height: number; preprocessing: ImageOptions; initializationMs: number; processingMs: number; confidence: number; courier: string; fields: ExtractedLabelFields; matchStatus: ResidentMatchResult['status']; error?: string }
export interface ImageOptions { maxDimension: number; grayscale: boolean; contrast: boolean; threshold: boolean }
export interface ApplicationSettings { buildingName: string; street: string; city: string; province: string; postalCode: string; validUnits: string[]; storageLocations?: string[]; ocrLanguage: string; image: ImageOptions; courierThreshold: number; courierMargin: number; fuzzyThreshold: number; retainImages: boolean }
