// ============================================================
// barcode-scanner.js — مسح الباركود/QR عبر الكاميرا
// يعتمد html5-qrcode (يُحمّل عبر <script> CDN في صفحة الدخول):
// <script src="https://unpkg.com/html5-qrcode"></script>
// ============================================================

let scanner = null;

/**
 * يبدأ المسح داخل عنصر بمعرّف معيّن ويستدعي onScan عند القراءة.
 * @param {string} elementId معرّف الحاوية
 * @param {(text:string)=>void} onScan
 */
export async function startScanner(elementId, onScan) {
  if (!window.Html5Qrcode) {
    throw new Error('لم يتم تحميل مكتبة html5-qrcode. أضف وسم <script> في صفحة الدخول.');
  }
  stopScanner();
  scanner = new window.Html5Qrcode(elementId);
  const config = { fps: 10, qrbox: { width: 240, height: 240 } };
  await scanner.start(
    { facingMode: 'environment' },
    config,
    (decodedText) => { onScan(decodedText); },
    () => {} // تجاهل أخطاء الإطار الواحد
  );
}

export function stopScanner() {
  if (scanner) {
    scanner.stop().then(() => scanner.clear()).catch(() => {});
    scanner = null;
  }
}
