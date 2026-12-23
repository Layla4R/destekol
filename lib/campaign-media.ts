export const impactBucket = 'destekol-impact';
export const validId = (id: string) => /^[\w-]{1,128}$/.test(id);
export function validateImpactFile(type: string, b: Buffer) {
  const prefix = (hex: string) => b.subarray(0, hex.length / 2).equals(Buffer.from(hex, 'hex'));
  const at = (pos: number, str: string) => b.toString('ascii', pos, pos + str.length) === str;
  if (!b.length || b.length > (type.startsWith('video/') ? 50 : type === 'application/pdf' ? 10 : 5) * 1024 * 1024)
    throw Error('Check file size (5 MB photos, 10 MB PDF, 50 MB video).');
  if (b.includes('Exif') || b.includes('EXIF') || b.includes('GPSLatitude') || b.includes('location.ISO6709'))
    throw Error('Remove metadata and location tags before uploading.');
  if (type === 'image/jpeg' && prefix('ffd8ff') && b.subarray(-2).toString('hex') === 'ffd9') return 'jpg';
  if (type === 'image/png' && prefix('89504e470d0a1a0a') && at(12, 'IHDR') && at(b.length - 8, 'IEND'))
    return 'png';
  if (type === 'image/webp' && at(0, 'RIFF') && at(8, 'WEBP') && at(12, 'VP8')) return 'webp';
  if (type === 'video/mp4' && at(4, 'ftyp') && b.includes('mdat')) return 'mp4';
  if (type === 'video/webm' && prefix('1a45dfa3') && b.subarray(0, 256).includes('webm')) return 'webm';
  if (
    type === 'application/pdf' &&
    at(0, '%PDF-') &&
    b.subarray(-1024).includes('%%EOF') &&
    !/\/(JavaScript|JS|OpenAction|Launch|EmbeddedFile)\b/.test(b.toString('latin1'))
  )
    return 'pdf';
  throw Error('Unsupported or invalid file.');
}
