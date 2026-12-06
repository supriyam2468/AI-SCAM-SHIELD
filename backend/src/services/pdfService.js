import PDFDocument from 'pdfkit';

export function streamScanPdfReport(res, scanRecord) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="AI-Scam-Shield-Report-${scanRecord.scanId}.pdf"`);
  doc.pipe(res);

  // Header Banner
  doc.rect(0, 0, doc.page.width, 90).fill('#172554');
  doc.fillColor('#FFFFFF').fontSize(20).text('AI SCAM SHIELD', 50, 25);
  doc.fontSize(10).fillColor('#CBD5E1').text('Detect. Explain. Prevent. Protect.  |  Digital Fraud Evidence & Risk Report', 50, 52);

  doc.moveDown(3);
  doc.fillColor('#172554').fontSize(14).text(`Scan Report ID: ${scanRecord.scanId}`, 50, 110);
  doc.fillColor('#475569').fontSize(10).text(`Generated: ${new Date().toLocaleString()}   |   Input Format: ${String(scanRecord.inputType).toUpperCase()}`, 50, 130);

  // Risk Box
  const riskColor = scanRecord.riskLevel === 'High Risk' ? '#DC2626' : scanRecord.riskLevel === 'Suspicious' ? '#D97706' : '#16A34A';
  doc.roundedRect(50, 155, 495, 58, 6).fillAndStroke('#F8EFE6', riskColor);
  doc.fillColor(riskColor).fontSize(15).text(`Risk Assessment: ${scanRecord.riskLevel} (Score: ${scanRecord.riskScore}/100)`, 65, 168);
  doc.fillColor('#172554').fontSize(11).text(`Category: ${scanRecord.scamCategory}   |   ${scanRecord.confidenceLabel}`, 65, 190);

  let y = 232;
  doc.fillColor('#172554').fontSize(12).text('Analyzed Content (Privacy-Protected)', 50, y);
  y += 18;
  doc.fillColor('#334155').fontSize(10).text(scanRecord.redactedContent || 'N/A', 50, y, { width: 495 });
  y = doc.y + 16;

  doc.fillColor('#172554').fontSize(12).text('Explainable AI Findings', 50, y);
  y += 18;
  doc.fillColor('#334155').fontSize(10).text(scanRecord.explanation?.en || '', 50, y, { width: 495 });
  y = doc.y + 16;

  if (scanRecord.indicators?.length) {
    doc.fillColor('#172554').fontSize(12).text('Detected Technical & Behavioral Indicators', 50, y);
    y += 18;
    for (const ind of scanRecord.indicators.slice(0, 8)) {
      doc.fillColor('#1E293B').fontSize(10).text(`• [${String(ind.severity).toUpperCase()}] ${ind.label}: ${ind.detail}`, 55, y, { width: 490 });
      y = doc.y + 6;
    }
    y += 10;
  }

  if (scanRecord.manipulationTactics?.length) {
    doc.fillColor('#172554').fontSize(12).text('Psychological Manipulation Signals', 50, y);
    y += 18;
    for (const tac of scanRecord.manipulationTactics) {
      doc.fillColor('#334155').fontSize(10).text(`• ${tac.tactic} (Intensity ${tac.score}/100): ${tac.evidence.join(', ')}`, 55, y, { width: 490 });
      y = doc.y + 6;
    }
    y += 10;
  }

  if (scanRecord.recommendedActions?.length) {
    doc.fillColor('#172554').fontSize(12).text('Recommended Safety Actions', 50, y);
    y += 18;
    for (const act of scanRecord.recommendedActions) {
      doc.fillColor('#0F172A').fontSize(10).text(`✓ ${act}`, 55, y, { width: 490 });
      y = doc.y + 6;
    }
  }

  doc.moveDown(2);
  doc.fillColor('#64748B').fontSize(9).text(
    'Note: For financial cybercrime in India, call National Helpline 1930 or report at https://cybercrime.gov.in. AI Scam Shield provides evidence-based decision support and does not automatically file complaints.',
    50,
    doc.page.height - 65,
    { width: 495 }
  );

  doc.end();
}
