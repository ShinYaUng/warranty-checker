// @ts-ignore - ZXing library doesn't have TypeScript types
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/library';

let codeReader: any = null;
let scanControls: any = null;

async function startScan(): Promise<void> {
  const videoEl = document.getElementById('video') as HTMLVideoElement;
  const btnScan = document.getElementById('btnScan')!;
  const btnStop = document.getElementById('btnStop')!;

  btnScan.style.display = 'none';
  btnStop.style.display = 'inline-block';
  videoEl.style.display = 'block';

  if (!codeReader) {
    codeReader = new BrowserMultiFormatReader();
  }

  try {
    scanControls = await codeReader.decodeFromVideoDevice(
      undefined,
      videoEl,
      (result: any, error: any) => {
        if (result) {
          const sn = result.getText().trim();
          if (sn && window.__CHECK) {
            window.__CHECK(sn);
            stopScan();
          }
        }
        if (error && !(error.name === 'NotFoundException')) {
          console.warn('Scan error:', error);
        }
      }
    );
  } catch (err) {
    console.error('Failed to start scan:', err);
    alert('ไม่สามารถเปิดกล้องได้ กรุณาตรวจสอบการอนุญาตการใช้กล้อง');
    stopScan();
  }
}

function stopScan(): void {
  const videoEl = document.getElementById('video') as HTMLVideoElement;
  const btnScan = document.getElementById('btnScan')!;
  const btnStop = document.getElementById('btnStop')!;

  if (scanControls) {
    scanControls.stop();
    scanControls = null;
  }

  videoEl.style.display = 'none';
  btnScan.style.display = 'inline-block';
  btnStop.style.display = 'none';
}

document.getElementById('btnScan')!.addEventListener('click', startScan);
document.getElementById('btnStop')!.addEventListener('click', stopScan);

