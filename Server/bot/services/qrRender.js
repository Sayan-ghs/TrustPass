import QRCode from 'qrcode';

export async function renderPassQrPng({ passId, shortCode, merkleRoot }) {
  const payload = JSON.stringify({
    passId: String(passId),
    shortCode: String(shortCode),
    root: String(merkleRoot).slice(0, 16)
  });

  return QRCode.toBuffer(payload, {
    type: 'png',
    width: 512,
    margin: 2,
    color: {
      dark: '#0B0B0C',
      light: '#FFFFFF'
    }
  });
}
