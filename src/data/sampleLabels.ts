export interface SampleLabel { id: string; title: string; courier: string; lines: string[] }
export const sampleLabels: SampleLabel[] = [
  { id: 'ups', title: 'UPS • clean', courier: 'UPS', lines: ['UPS STANDARD', 'SHIP FROM', 'NORTH DEPOT', '45 DEPOT ROAD, OTTAWA ON', 'SHIP TO', 'MAYA CHEN', 'UNIT 1001', '99 BELLEVUE AVENUE', 'TORONTO ON M5T 2N8', 'TRACKING 1Z999AA10123456784'] },
  { id: 'fedex', title: 'FedEx • clean', courier: 'FedEx', lines: ['FEDEX GROUND', 'DELIVER TO: AMIRA PATEL', 'APT 1002', '99 BELLEVUE AVENUE', 'TORONTO ON M5T 2N8', 'TRACKING 781234567890'] },
  { id: 'canada', title: 'Canada Post • clean', courier: 'Canada Post', lines: ['CANADA POST / POSTES CANADA', 'DESTINATAIRE', 'OLIVIA MARTIN', '1003-99 BELLEVUE AVENUE', 'TORONTO ON M5T 2N8', 'TRACKING CX123456789CA'] },
  { id: 'amazon', title: 'Amazon • three-line address', courier: 'Amazon Logistics', lines: ['AMAZON LOGISTICS', 'SHIP TO', 'SOFIA REYES', 'UNIT 1004, 99 BELLEVUE AVENUE', 'M5T 2N8 TORONTO ON', 'TBA123456789012'] },
  { id: 'purolator', title: 'Purolator • clean', courier: 'Purolator', lines: ['PUROLATOR EXPRESS', 'RECIPIENT: AVA THOMPSON', 'SUITE 1005', '99 BELLEVUE AVENUE', 'TORONTO ON M5T 2N8', 'PIN 123456789012'] },
  { id: 'unknown', title: 'Unknown courier', courier: 'Unknown courier', lines: ['PARCEL SERVICE', 'DELIVER TO: LEILA HADDAD', '#1006', '99 BELLEVUE AVENUE', 'TORONTO ON M5T 2N8', 'REF XQ-998821'] },
  { id: 'missing-unit', title: 'Missing unit', courier: 'UPS', lines: ['UPS', 'SHIP TO: EMMA WILSON', '99 BELLEVUE AVENUE', 'TORONTO ON M5T 2N8', 'TRACKING 1Z999AA10123456785'] },
  { id: 'misspelled', title: 'Misspelled name', courier: 'FedEx', lines: ['FEDEX', 'SHIP TO: NINA PRK', 'UNIT 1009', '99 BELLEVUE AVENUE', 'TORONTO ON M5T 2N8', 'TRACKING 781234567891'] },
  { id: 'wrong-address', title: 'Incorrect building', courier: 'Canada Post', lines: ['CANADA POST', 'SHIP TO: ISABELLA ROSSI', 'UNIT 1010', '200 QUEEN STREET WEST', 'TORONTO ON M5V 2A1', 'TRACKING CX123456788CA'] },
  { id: 'sender-recipient', title: 'Sender and recipient', courier: 'DHL', lines: ['DHL EXPRESS', 'SHIP FROM', 'SAMPLE SUPPLIES', '11 WAREHOUSE ROAD, HAMILTON ON', 'SHIP TO', 'GRACE KIM', 'UNIT 1011', '99 BELLEVUE AVENUE', 'TORONTO ON M5T 2N8', 'TRACKING 1234567890'] }
];
export async function renderSample(sample: SampleLabel): Promise<Blob> {
  const canvas = document.createElement('canvas'); canvas.width = 1000; canvas.height = 700;
  const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1000, 700);
  ctx.strokeStyle = '#1c2329'; ctx.lineWidth = 3; ctx.strokeRect(25, 25, 950, 650);
  ctx.fillStyle = '#171d22'; ctx.font = 'bold 36px Arial'; ctx.fillText(sample.lines[0], 55, 95);
  ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(55, 118); ctx.lineTo(945, 118); ctx.stroke();
  ctx.font = 'bold 25px Arial'; sample.lines.slice(1).forEach((line, i) => ctx.fillText(line, 60, 165 + i * 44));
  ctx.fillStyle = '#58636c'; ctx.font = '16px Arial'; ctx.fillText('SYNTHETIC TEST LABEL — NOT AN OFFICIAL COURIER LABEL', 55, 650);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Sample rendering failed.')), 'image/png'));
  canvas.width = 0; canvas.height = 0; return blob;
}
