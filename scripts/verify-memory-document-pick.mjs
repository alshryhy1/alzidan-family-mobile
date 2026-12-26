/**
 * يتأكد أن وثيقة بلا امتداد تُعرف من البايتات، وأن الأنواع الشائعة للشهادات مقبولة.
 */
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

register('./ts-esm-hook.mjs', import.meta.url);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const {
  detectDocxFromArchiveBytes,
  detectMemoryDocumentFromHeader,
  detectMemoryDocumentFromMeta,
  fileNameWithDetectedExt,
  isZipHeader,
} = await import(pathToFileURL(join(root, 'src/utils/memoryDocumentPick.ts')).href);

const failures = [];

function check(name, actual, expected) {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) failures.push(`${name}\n  got ${left}\n  want ${right}`);
}

check(
  'pdf meta',
  detectMemoryDocumentFromMeta('شهادة.pdf', 'application/pdf'),
  { ext: 'pdf', mimeType: 'application/pdf' },
);
check(
  'image meta',
  detectMemoryDocumentFromMeta('شهادتي.JPG', 'image/jpeg'),
  { ext: 'jpg', mimeType: 'image/jpeg' },
);
check(
  'docx meta',
  detectMemoryDocumentFromMeta(
    'file.docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ),
  {
    ext: 'docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
);
check('extensionless name needs header', detectMemoryDocumentFromMeta('شهادتي', ''), null);
check(
  'pdf header',
  detectMemoryDocumentFromHeader(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d])),
  { ext: 'pdf', mimeType: 'application/pdf' },
);
check(
  'jpeg header',
  detectMemoryDocumentFromHeader(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])),
  { ext: 'jpg', mimeType: 'image/jpeg' },
);
check('unknown header', detectMemoryDocumentFromHeader(Uint8Array.from([0x00, 0x01, 0x02])), null);
check('zip header', isZipHeader(Uint8Array.from([0x50, 0x4b, 0x03, 0x04])), true);
check(
  'docx archive',
  detectDocxFromArchiveBytes(Uint8Array.from(Buffer.from('PK\u0003\u0004word/document.xml'))),
  {
    ext: 'docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
);
check('plain zip is not docx', detectDocxFromArchiveBytes(Uint8Array.from(Buffer.from('PK\u0003\u0004readme.txt'))), null);
check('append ext', fileNameWithDetectedExt('شهادتي', 'pdf'), 'شهادتي.pdf');

const panel = readFileSync(join(root, 'src/components/MemorySubmitPanel.tsx'), 'utf8');
if (panel.includes('com.adobe.pdf')) {
  failures.push('document picker still passes the UTI com.adobe.pdf as a MIME type');
}
if (!panel.includes("type: memoryType === 'audio' ? ['audio/*', 'audio/mpeg', 'audio/mp4'] : '*/*'")) {
  failures.push('document picker should open all files, then validate after pick');
}

if (failures.length) {
  console.error(failures.join('\n\n'));
  process.exit(1);
}

console.log('memory document pick checks passed');
