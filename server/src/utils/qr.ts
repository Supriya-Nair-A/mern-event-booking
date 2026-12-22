import crypto from 'crypto';
import QRCode from 'qrcode';

export function generateTicketCode(): string {
  const rand = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `EP-${rand.slice(0, 4)}-${rand.slice(4, 8)}-${rand.slice(8, 12)}`;
}

export async function generateQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 280,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}
