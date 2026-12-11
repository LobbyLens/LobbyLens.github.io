import type { CourierConfig } from '../../types';
export const amazonRecipientLayout = { nameLine: 1, unitAddressLine: 2, postalCityLine: 3, headerKeywords: ['AMAZON LOGISTICS', 'AMZL'] };
const item = (id: string, displayName: string, keywords: [string, number][], trackingPatterns: string[], recipientAnchors = ['SHIP TO', 'DELIVER TO', 'RECIPIENT', 'CONSIGNEE', 'DESTINATAIRE']): CourierConfig => ({
  id, displayName, recipientAnchors, trackingPatterns, templates: [],
  rules: [...keywords.map(([value, weight]) => ({ type: 'keyword' as const, value, weight, enabled: true })), ...trackingPatterns.map(value => ({ type: 'regex' as const, value, weight: 45, enabled: true }))]
});
export const defaultCouriers: CourierConfig[] = [
  { ...item('amazon', 'Amazon Logistics', [['AMAZON LOGISTICS', 60], ['AMZL', 55], ['AMAZON', 20]], ['\\bTB[AC][0-9]{12,15}\\b']), recipientLayout: amazonRecipientLayout },
  item('ups', 'UPS', [['UPS', 35], ['UPS STANDARD', 30], ['UNITED PARCEL SERVICE', 60]], ['\\b1Z[A-Z0-9]{16}\\b']),
  item('fedex', 'FedEx', [['FEDEX', 65], ['FEDERAL EXPRESS', 60], ['FEDEX GROUND', 20]], []),
  item('canada-post', 'Canada Post', [['CANADA POST', 65], ['POSTES CANADA', 65], ['EXPEDITED PARCEL', 25]], ['\\b[A-Z]{2}[0-9]{9}CA\\b']),
  item('purolator', 'Purolator', [['PUROLATOR', 70], ['PUROPOST', 55]], []),
  item('dhl', 'DHL', [['DHL', 65], ['DHL EXPRESS', 25]], []),
  item('dragonfly', 'Intelcom / Dragonfly', [['INTELCOM', 70], ['DRAGONFLY', 65]], [])
];
