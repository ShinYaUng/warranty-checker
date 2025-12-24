let codeReader = null;
let running = false;

async function startScan() {
  document.getElementById("scanner").style.display = "block";
  const video = document.getElementById("video");

  const { BrowserMultiFormatReader, NotFoundException } = await import(
    "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/+esm"
  );

  codeReader = new BrowserMultiFormatReader();
  running = true;

  try {
    await codeReader.decodeFromVideoDevice(null, video, (result, err) => {
      if (result) {
        const text = String(result.getText() || "").trim();
        if (text) {
          stopScan();
          window.__CHECK(text);
        }
      } else if (err && !(err instanceof NotFoundException)) {
        // ignore
      }
    });
  } catch {
    stopScan();
    alert("เปิดกล้อง/สแกนไม่สำเร็จ ให้ใช้การกรอก Serial แทน");
  }
}

function stopScan() {
  document.getElementById("scanner").style.display = "none";
  if (codeReader && running) {
    try { codeReader.reset(); } catch {}
  }
  codeReader = null;
  running = false;
}

document.getElementById("btnScan").addEventListener("click", startScan);
document.getElementById("btnStop").addEventListener("click", stopScan);
