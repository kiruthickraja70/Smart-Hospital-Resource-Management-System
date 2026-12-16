import jsPDF from 'jspdf';

const ensureSpace = (doc, y, needed = 15) => {
  if (y + needed > 265) {
    doc.addPage();
    return 20;
  }
  return y;
};

export const generatePrescriptionPDF = (prescription) => {
  const doc = new jsPDF();
  const { patient = {}, doctor = {}, diagnosis = '', medications = [], notes, followUpDate, createdAt } = prescription;

  doc.setFillColor(13, 110, 253);
  doc.rect(0, 0, 210, 35, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text('Smart Hospital', 105, 15, { align: 'center' });
  doc.setFontSize(11);
  doc.text('Medical Prescription', 105, 25, { align: 'center' });

  doc.setTextColor(0, 0, 0);
  doc.setFontSize(10);
  let y = 45;

  doc.setFont(undefined, 'bold');
  doc.text(`Date: ${createdAt ? new Date(createdAt).toLocaleDateString() : 'N/A'}`, 20, y);
  y += 10;

  doc.setFontSize(12);
  doc.text('Doctor Information', 20, y);
  y += 7;
  doc.setFont(undefined, 'normal');
  doc.setFontSize(10);
  doc.text(`Dr. ${doctor?.name || 'Unknown'}`, 20, y);
  y += 5;
  doc.text(`${doctor?.department || 'N/A'} | ${doctor?.specialization || 'N/A'}`, 20, y);
  if (doctor?.qualification) {
    y += 5;
    doc.text(doctor.qualification, 20, y);
  }
  y += 10;

  y = ensureSpace(doc, y, 25);
  doc.setFontSize(12);
  doc.setFont(undefined, 'bold');
  doc.text('Patient Information', 20, y);
  y += 7;
  doc.setFont(undefined, 'normal');
  doc.setFontSize(10);
  doc.text(`Name: ${patient?.name || 'Unknown'}`, 20, y);
  y += 5;
  if (patient?.bloodGroup) {
    doc.text(`Blood Group: ${patient.bloodGroup}`, 20, y);
    y += 5;
  }
  doc.text(`Phone: ${patient?.phone || 'N/A'}`, 20, y);
  y += 10;

  y = ensureSpace(doc, y, 20);
  doc.setFontSize(12);
  doc.setFont(undefined, 'bold');
  doc.text('Diagnosis', 20, y);
  y += 7;
  doc.setFont(undefined, 'normal');
  doc.setFontSize(10);
  const diagnosisLines = doc.splitTextToSize(diagnosis || 'N/A', 170);
  for (const line of diagnosisLines) {
    y = ensureSpace(doc, y, 6);
    doc.text(line, 20, y);
    y += 5;
  }
  y += 5;

  y = ensureSpace(doc, y, 20);
  doc.setFontSize(12);
  doc.setFont(undefined, 'bold');
  doc.text('Medications', 20, y);
  y += 7;
  doc.setFont(undefined, 'normal');
  doc.setFontSize(10);

  medications.forEach((med, i) => {
    const needed = med.instructions ? 20 : 15;
    y = ensureSpace(doc, y, needed);
    doc.setFont(undefined, 'bold');
    doc.text(`${i + 1}. ${med.name} - ${med.dosage}`, 25, y);
    y += 5;
    doc.setFont(undefined, 'normal');
    doc.text(`   Frequency: ${med.frequency} | Duration: ${med.duration}`, 25, y);
    y += 5;
    if (med.instructions) {
      const instrLines = doc.splitTextToSize(`   Instructions: ${med.instructions}`, 165);
      for (const line of instrLines) {
        y = ensureSpace(doc, y, 6);
        doc.text(line, 25, y);
        y += 5;
      }
    }
    y += 3;
  });

  if (notes) {
    y = ensureSpace(doc, y, 15);
    y += 3;
    doc.setFont(undefined, 'bold');
    doc.text('Notes:', 20, y);
    y += 5;
    doc.setFont(undefined, 'normal');
    const noteLines = doc.splitTextToSize(notes, 170);
    for (const line of noteLines) {
      y = ensureSpace(doc, y, 6);
      doc.text(line, 20, y);
      y += 5;
    }
  }

  if (followUpDate) {
    y = ensureSpace(doc, y, 12);
    y += 6;
    doc.setFont(undefined, 'bold');
    doc.text(`Follow-up Date: ${new Date(followUpDate).toLocaleDateString()}`, 20, y);
  }

  const pageCount = doc.internal.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(200);
    doc.line(20, 270, 190, 270);
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(`This is a computer-generated prescription. Smart Hospital Resource Management System. (Page ${p}/${pageCount})`, 105, 278, { align: 'center' });
  }

  const safeName = (patient?.name || 'patient').replace(/\s/g, '_');
  const dateTag = createdAt ? new Date(createdAt).toISOString().split('T')[0] : 'undated';
  doc.save(`prescription_${safeName}_${dateTag}.pdf`);
};
