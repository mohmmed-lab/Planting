// ============================================================
// excel.js — استيراد/تصدير Excel عبر SheetJS
// يُحمّل عبر <script> CDN: https://cdn.sheetjs.com/xlsx-latest/package/dist/xlsx.full.min.js
// ============================================================

// قراءة ملف xlsx/xls وإرجاع صفوف ككائنات
export function importExcel(file) {
  return new Promise((resolve, reject) => {
    if (!window.XLSX) return reject(new Error('لم يتم تحميل مكتبة SheetJS (XLSX).'));
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = window.XLSX.read(e.target.result, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = window.XLSX.utils.sheet_to_json(sheet, { defval: '' });
        resolve(rows);
      } catch (err) { reject(err); }
    };
    reader.onerror = () => reject(new Error('تعذّر قراءة الملف.'));
    reader.readAsArrayBuffer(file);
  });
}

// تصدير مصفوفة كائنات إلى ملف xlsx
export function exportExcel(rows, filename = 'report.xlsx', sheetName = 'تقرير') {
  if (!window.XLSX) { alert('لم يتم تحميل مكتبة SheetJS.'); return; }
  const ws = window.XLSX.utils.json_to_sheet(rows);
  const wb = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(wb, ws, sheetName);
  window.XLSX.writeFile(wb, filename);
}
