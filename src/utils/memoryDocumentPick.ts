/** أنواع الوثائق المقبولة في رفع الذكريات، بما فيها الشهادات بلا امتداد. */

export const MEMORY_DOCUMENT_MAX_BYTES = 50 * 1024 * 1024;

export type DetectedMemoryDocument = {
  ext: string;
  mimeType: string;
};

const EXT_TO_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
  heif: 'image/heif',
  webp: 'image/webp',
  gif: 'image/gif',
};

const MIME_TO_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export function memoryDocumentRejectMessage() {
  return 'هذا الملف غير مدعوم. اختر شهادة بصيغة PDF أو صورة أو Word.';
}

export function memoryDocumentTooLargeMessage() {
  return 'حجم الملف أكبر من ٥٠ ميغابايت.';
}

export function extensionFromFileName(name: string) {
  const base = String(name || '').trim();
  const idx = base.lastIndexOf('.');
  if (idx < 0 || idx === base.length - 1) return '';
  return base.slice(idx + 1).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function detectedFromExt(ext: string): DetectedMemoryDocument | null {
  const mimeType = EXT_TO_MIME[ext];
  if (!mimeType) return null;
  return { ext: ext === 'jpeg' ? 'jpg' : ext, mimeType };
}

export function detectMemoryDocumentFromMeta(
  fileName?: string | null,
  mimeType?: string | null,
): DetectedMemoryDocument | null {
  const fromName = detectedFromExt(extensionFromFileName(fileName || ''));
  if (fromName) return fromName;

  const mime = String(mimeType || '')
    .trim()
    .toLowerCase();
  const ext = MIME_TO_EXT[mime];
  if (!ext) return null;
  return { ext, mimeType: EXT_TO_MIME[ext] };
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0) {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((value, index) => bytes[offset + index] === value);
}

function asciiAt(bytes: Uint8Array, offset: number, length: number) {
  if (bytes.length < offset + length) return '';
  let text = '';
  for (let i = 0; i < length; i += 1) {
    text += String.fromCharCode(bytes[offset + i] || 0);
  }
  return text;
}

export function detectMemoryDocumentFromHeader(bytes: Uint8Array): DetectedMemoryDocument | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) {
    return { ext: 'pdf', mimeType: 'application/pdf' };
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return { ext: 'jpg', mimeType: 'image/jpeg' };
  }
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) {
    return { ext: 'png', mimeType: 'image/png' };
  }
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) {
    return { ext: 'gif', mimeType: 'image/gif' };
  }
  if (asciiAt(bytes, 0, 4) === 'RIFF' && asciiAt(bytes, 8, 4) === 'WEBP') {
    return { ext: 'webp', mimeType: 'image/webp' };
  }
  if (asciiAt(bytes, 4, 4) === 'ftyp') {
    const brand = asciiAt(bytes, 8, 4).toLowerCase();
    if (brand === 'heic' || brand === 'heix' || brand === 'hevc' || brand === 'hevx') {
      return { ext: 'heic', mimeType: 'image/heic' };
    }
    if (brand === 'mif1' || brand === 'msf1' || brand === 'heif') {
      return { ext: 'heif', mimeType: 'image/heif' };
    }
  }
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0])) {
    return { ext: 'doc', mimeType: 'application/msword' };
  }
  return null;
}

export function isZipHeader(bytes: Uint8Array) {
  return startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) || startsWith(bytes, [0x50, 0x4b, 0x05, 0x06]);
}

export function detectDocxFromArchiveBytes(bytes: Uint8Array): DetectedMemoryDocument | null {
  let text = '';
  const limit = Math.min(bytes.length, 8192);
  for (let i = 0; i < limit; i += 1) text += String.fromCharCode(bytes[i] || 0);
  if (text.includes('word/') || text.includes('wordprocessingml')) {
    return {
      ext: 'docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
  }
  return null;
}

export function fileNameWithDetectedExt(fileName: string | null | undefined, ext: string) {
  const base = String(fileName || '').trim() || 'وثيقة';
  if (extensionFromFileName(base)) return base;
  return `${base}.${ext}`;
}
