interface WarrantyData {
  serial_number: string;
  model_name: string;
  warranty_days: number;
  sold_at: string | null;
  warranty_end: string | null;
  days_left: number | null;
  status: 'NOT_STARTED' | 'ACTIVE' | 'NEAR_EXPIRY' | 'EXPIRED';
  near_expiry_days: number;
}

interface WarrantyResponse {
  ok: boolean;
  found?: boolean;
  data?: WarrantyData;
  error?: string;
}

async function fetchWarranty(sn: string): Promise<WarrantyResponse> {
  const res = await fetch(`/api/warranty?sn=${encodeURIComponent(sn)}`);
  return await res.json() as WarrantyResponse;
}

function render(payload: WarrantyResponse): void {
  const el = document.getElementById('result')!;
  el.className = 'result-box fade-in';

  if (!payload.ok) {
    el.classList.add('error');
    el.innerHTML = `<b>❌ ผิดพลาด</b><div class="mt-1">${payload.error || 'unknown'}</div>`;
    return;
  }
  if (!payload.found) {
    el.classList.add('warning');
    el.innerHTML = `
      <b>⚠️ ไม่พบข้อมูล</b>
      <div class="text-muted mt-1">ตรวจสอบ Serial อีกครั้ง (อักขระที่คล้ายกัน: O/0, I/1) หรือพิมพ์จากฉลากใต้บาร์โค้ด</div>
    `;
    return;
  }

  const d = payload.data!;
  if (d.status === 'NOT_STARTED') {
    el.innerHTML = `
      <div style="font-size: 1.25rem; font-weight: 600; margin-bottom: 12px;">✅ พบข้อมูลเครื่อง</div>
      <div style="background: white; padding: 16px; border-radius: 8px; border: 1px solid var(--gray-200);">
        <div style="margin-bottom: 8px;"><strong>Serial:</strong> ${d.serial_number}</div>
        <div style="margin-bottom: 8px;"><strong>Model:</strong> ${d.model_name}</div>
        <div style="margin-bottom: 8px;"><strong>ระยะเวลาประกัน:</strong> ${d.warranty_days} วัน</div>
        <div style="margin-top: 16px; padding: 12px; background: #fffbeb; border-radius: 8px; border-left: 4px solid var(--warning);">
          <strong>📋 สถานะประกัน:</strong> ยังไม่เริ่มประกัน
        </div>
      </div>
    `;
    return;
  }

  const statusConfig: Record<string, { label: string; class: string; emoji: string }> = {
    ACTIVE: {
      label: '✅ ยังมีประกัน',
      class: 'success',
      emoji: '🎉'
    },
    NEAR_EXPIRY: {
      label: `⚠️ ใกล้หมดประกัน (≤ ${d.near_expiry_days} วัน)`,
      class: 'warning',
      emoji: '⏰'
    },
    EXPIRED: {
      label: '❌ หมดประกันแล้ว',
      class: 'error',
      emoji: '⛔'
    }
  };

  const config = statusConfig[d.status] || { label: d.status, class: '', emoji: '📋' };
  el.classList.add(config.class);

  el.innerHTML = `
    <div style="font-size: 1.25rem; font-weight: 600; margin-bottom: 12px;">${config.emoji} พบข้อมูลเครื่อง</div>
    <div style="background: white; padding: 16px; border-radius: 8px; border: 1px solid var(--gray-200);">
      <div style="margin-bottom: 8px;"><strong>Serial:</strong> ${d.serial_number}</div>
      <div style="margin-bottom: 8px;"><strong>Model:</strong> ${d.model_name}</div>
      <div style="margin-bottom: 8px;"><strong>ระยะเวลาประกัน:</strong> ${d.warranty_days} วัน</div>
      <div style="margin-bottom: 8px;"><strong>เริ่มประกัน:</strong> ${d.sold_at}</div>
      <div style="margin-bottom: 16px;"><strong>หมดประกัน:</strong> <span style="font-size: 1.1rem; color: var(--primary);">${d.warranty_end}</span></div>
      <div style="padding: 12px; background: ${config.class === 'success' ? '#ecfdf5' : config.class === 'warning' ? '#fffbeb' : '#fef2f2'}; border-radius: 8px; border-left: 4px solid ${config.class === 'success' ? 'var(--success)' : config.class === 'warning' ? 'var(--warning)' : 'var(--danger)'};">
        <strong>สถานะ:</strong> ${config.label}<br>
        <strong>เหลือเวลา:</strong> ${d.days_left} วัน
      </div>
    </div>
  `;
}

async function runCheck(sn: string): Promise<void> {
  const payload = await fetchWarranty(sn);
  render(payload);
}

document.getElementById('btnCheck')!.addEventListener('click', () => {
  const sn = (document.getElementById('sn') as HTMLInputElement).value.trim();
  if (sn) runCheck(sn);
});

document.getElementById('sn')!.addEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    document.getElementById('btnCheck')!.click();
  }
});

window.__CHECK = (sn: string) => {
  (document.getElementById('sn') as HTMLInputElement).value = sn;
  runCheck(sn);
};
