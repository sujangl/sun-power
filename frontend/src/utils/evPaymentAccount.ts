import type { EVCharger } from '../types/ev';

export interface HostPaymentAccount {
  accountHolder: string;
  upiId: string;
  settlementAccountNo: string;
  ifscCode: string;
  bankName: string;
  buildUpiUri: (amountInr: number, note?: string) => string;
}

export function buildHostPaymentAccount(charger: Pick<
  EVCharger,
  'host_id' | 'host_name' | 'qr_token' | 'locality' | 'city'
>): HostPaymentAccount {
  const cleanName = charger.host_name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '') || 'host';
  const tokenSuffix = charger.qr_token.replace(/^SC-EV-/i, '').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || '001';
  const hostSuffix = charger.host_id.replace(/[^A-Za-z0-9]/g, '').slice(-4).toUpperCase().padStart(4, '0');

  const upiId = `${cleanName}.${tokenSuffix.toLowerCase()}@solarconnect.upi`;
  const settlementAccountNo = `SC-${tokenSuffix}-${hostSuffix}`;
  const ifscCode = 'SOLR0005601';
  const bankName = 'SolarConnect Escrow Merchant Account';

  return {
    accountHolder: charger.host_name,
    upiId,
    settlementAccountNo,
    ifscCode,
    bankName,
    buildUpiUri: (amountInr: number, note?: string) => {
      const params = new URLSearchParams({
        pa: upiId,
        pn: charger.host_name,
        am: Math.max(1, amountInr).toFixed(2),
        cu: 'INR',
        tn: note || `EV Charge ${charger.qr_token}`,
      });
      return `upi://pay?${params.toString()}`;
    },
  };
}

export function extractQrTokenFromScan(rawValue: string): string {
  const trimmed = rawValue.trim();
  const explicitMatch = trimmed.match(/SC-EV-[A-Z0-9]+/i);
  if (explicitMatch) {
    return explicitMatch[0].toUpperCase();
  }
  if (trimmed.startsWith('upi://') || trimmed.includes('tn=')) {
    try {
      const qs = trimmed.includes('?') ? trimmed.split('?')[1] : trimmed;
      const params = new URLSearchParams(qs);
      const tn = params.get('tn');
      if (tn) {
        const inner = tn.match(/SC-EV-[A-Z0-9]+/i);
        return (inner ? inner[0] : tn).trim();
      }
    } catch {
      // Fall back to trimmed value
    }
  }
  return trimmed;
}
