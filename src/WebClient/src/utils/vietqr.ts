export const VIETQR_BANK = {
  code: 'TPB',
  bankName: 'TPBank (Tiên Phong)',
  accountNo: '0865274818',
  accountName: 'LUONG QUANG DUNG',
  accountDisplayName: 'Lương Quang Dũng',
} as const;

export const buildVietQrUrl = (amount: number, memo: string): string =>
  `https://img.vietqr.io/image/${VIETQR_BANK.code}-${VIETQR_BANK.accountNo}-compact2.png?amount=${Math.max(
    0,
    Math.round(amount)
  )}&addInfo=${encodeURIComponent(memo)}&accountName=${encodeURIComponent(
    VIETQR_BANK.accountName
  )}`;
