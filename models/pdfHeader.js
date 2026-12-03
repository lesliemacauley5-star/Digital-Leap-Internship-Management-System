// Shared PDFKit institutional header and footer for all LEAP PDFs.
// Places both undistorted logos (University left, LEAP right) on every document.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const UNI_LOGO = path.join(ROOT, 'assets', 'logo.png');
const LEAP_LOGO = path.join(ROOT, 'assets', 'leap-logo-clean.png');

function drawPdfHeader(doc, { documentTitle, subtitle = '' }) {
  const left = doc.page.margins.left;
  const right = doc.page.width - doc.page.margins.right;
  const width = right - left;
  const top = 36;

  // University logo (top-left, aspect ratio preserved)
  if (fs.existsSync(UNI_LOGO)) {
    doc.image(UNI_LOGO, left, top, { fit: [155, 72] });
  }
  // LEAP logo (top-right, aspect ratio preserved)
  if (fs.existsSync(LEAP_LOGO)) {
    doc.image(LEAP_LOGO, right - 110, top + 6, { fit: [110, 56], align: 'right' });
  }

  // Institutional title block
  doc.fillColor('#0B0B0C')
    .font('Helvetica-Bold').fontSize(11)
    .text('LIMKOKWING UNIVERSITY OF CREATIVE TECHNOLOGY — SIERRA LEONE', left + 162, top + 4, { width: width - 278, align: 'center' });
  doc.font('Helvetica').fontSize(8.5).fillColor('#575752')
    .text('Digital LEAP Internship Management System (Digital-Leap-Internship-Management-System)', left + 162, top + 24, { width: width - 278, align: 'center' });
  doc.font('Helvetica-Bold').fontSize(13).fillColor('#0B0B0C')
    .text(documentTitle, left + 162, top + 42, { width: width - 278, align: 'center' });

  if (subtitle) {
    doc.font('Helvetica').fontSize(8.5).fillColor('#575752')
      .text(subtitle, left + 162, top + 60, { width: width - 278, align: 'center' });
  }

  // Horizontal editorial rule
  const ruleY = top + 82;
  doc.strokeColor('#0B0B0C').lineWidth(1.5).moveTo(left, ruleY).lineTo(right, ruleY).stroke();
  doc.strokeColor('#E10600').lineWidth(1).moveTo(left, ruleY + 3).lineTo(left + 72, ruleY + 3).stroke();

  doc.y = ruleY + 14;
  doc.fillColor('#0B0B0C');
}

function drawPdfFooter(doc) {
  const left = doc.page.margins.left;
  const right = doc.page.width - doc.page.margins.right;
  const y = doc.page.height - 38;
  doc.save();
  doc.strokeColor('#E4E2DC').lineWidth(0.75).moveTo(left, y - 6).lineTo(right, y - 6).stroke();
  doc.font('Helvetica').fontSize(7.5).fillColor('#575752')
    .text('Digital LEAP Internship Management System · Limkokwing University, Sierra Leone', left, y, { width: (right - left) / 2, align: 'left' });
  doc.text('Designed by BSEM 2102-Group B Semester 5', left + (right - left) / 2, y, { width: (right - left) / 2, align: 'right' });
  doc.restore();
}

module.exports = { drawPdfHeader, drawPdfFooter };
