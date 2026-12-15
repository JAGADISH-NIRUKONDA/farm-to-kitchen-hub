function escapePdfText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function buildInvoicePdf(order, items) {
  const invoiceNo = `INV-${order.order_code}`;
  const invoiceDate = new Date().toISOString().split('T')[0];

  const lines = [
    'RYTHUKITCHEN - DIGITAL TAX INVOICE',
    `Invoice No: ${invoiceNo}   |   Date: ${invoiceDate}`,
    `Order Ref: ${order.order_code}   |   Status: ${order.status}`,
    '----------------------------------------------------------------',
    `Buyer: ${order.business_name || order.full_name}`,
    `Owner: ${order.full_name}   |   Phone: ${order.phone || 'N/A'}`,
    `Address: ${[order.address, order.city, order.district, order.state].filter(Boolean).join(', ')}`,
    order.gstin ? `Buyer GSTIN: ${order.gstin}` : 'Buyer GSTIN: Not Provided',
    '----------------------------------------------------------------',
    'ITEMS:',
    ...items.map(
      (item, idx) =>
        `${idx + 1}. ${item.crop_name_en} (${item.farmer_name}) - ${item.quantity_kg} kg x INR ${Number(item.unit_price_inr).toFixed(2)} = INR ${Number(item.line_total_inr).toFixed(2)}`
    ),
    '----------------------------------------------------------------',
    `Subtotal: INR ${Number(order.subtotal_inr).toFixed(2)}`,
    `GST: INR ${Number(order.gst_inr || 0).toFixed(2)}`,
    `Delivery Fee: INR ${Number(order.delivery_fee_inr || 0).toFixed(2)}`,
    `TOTAL: INR ${Number(order.total_inr).toFixed(2)}`,
    '----------------------------------------------------------------',
    'Thank you for sourcing directly from farmers with RythuKitchen!',
  ];

  const streamOps = ['BT', '/F1 10 Tf', '50 760 Td', '14 TL'];
  for (const line of lines) {
    streamOps.push(`(${escapePdfText(line)}) Tj T*`);
  }
  streamOps.push('ET');
  const streamContent = streamOps.join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

module.exports = { buildInvoicePdf };
