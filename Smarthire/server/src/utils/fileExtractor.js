const fs   = require('fs');
const path = require('path');

async function extractText(filePath, mimetype, originalName) {
  const ext = path.extname(originalName || filePath).toLowerCase();

  // Plain text
  if (ext === '.txt') {
    return fs.readFileSync(filePath, 'utf-8');
  }

  // PDF
  if (ext === '.pdf' || mimetype === 'application/pdf') {
    try {
      const pdfParse = require('pdf-parse');
      const buffer   = fs.readFileSync(filePath);
      const data     = await pdfParse(buffer);
      return data.text;
    } catch (e) {
      console.error('PDF parse error:', e.message);
      return '';
    }
  }

  // DOCX
  if (ext === '.docx' || mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    try {
      const mammoth = require('mammoth');
      const result  = await mammoth.extractRawText({ path: filePath });
      return result.value;
    } catch (e) {
      console.error('DOCX parse error:', e.message);
      return '';
    }
  }

  // DOC (older format) — try mammoth anyway
  if (ext === '.doc') {
    try {
      const mammoth = require('mammoth');
      const result  = await mammoth.extractRawText({ path: filePath });
      return result.value;
    } catch (e) {
      return '';
    }
  }

  return '';
}

module.exports = { extractText };
