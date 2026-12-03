// Magic-byte file signature verification so uploads are validated by actual
// binary headers rather than trusting client-supplied MIME types or extensions.
const fs = require('fs');

function readHead(filePath, length = 12) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(length);
    const bytesRead = fs.readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
}

function isValidImageFile(filePath, ext) {
  const head = readHead(filePath, 12);
  if (head.length < 4) return false;
  if (ext === '.jpg' || ext === '.jpeg') {
    return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  }
  if (ext === '.png') {
    return head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  }
  if (ext === '.webp') {
    return head.length >= 12 && head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WEBP';
  }
  return false;
}

function isValidReportFile(filePath, ext) {
  const head = readHead(filePath, 8);
  if (head.length < 4) return false;
  if (ext === '.pdf') {
    return head.toString('ascii', 0, 5) === '%PDF-';
  }
  if (ext === '.docx') {
    // DOCX is a ZIP container starting with PK\x03\x04 (or empty archive PK\x05\x06)
    return head[0] === 0x50 && head[1] === 0x4b && (head[2] === 0x03 || head[2] === 0x05);
  }
  return false;
}

module.exports = { isValidImageFile, isValidReportFile };
