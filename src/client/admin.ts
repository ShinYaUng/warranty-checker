interface ApiResponse<T = any> {
  ok: boolean;
  error?: string;
  data?: T;
}

async function api<T = any>(url: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const res = await fetch(url, { credentials: 'include', ...options });
  return await res.json() as ApiResponse<T>;
}

async function adminLogin(username: string, password: string): Promise<ApiResponse> {
  return await api('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
}

async function adminLogout(): Promise<ApiResponse> {
  return await api('/api/admin/logout', { method: 'POST' });
}

async function adminGetStats(): Promise<ApiResponse> {
  return await api('/api/admin/stats');
}

async function adminGetModels(): Promise<ApiResponse> {
  return await api('/api/admin/models');
}

async function adminGetModel(id: number): Promise<ApiResponse> {
  return await api(`/api/admin/models/${id}`);
}

async function adminCreateModel(model_name: string, default_warranty_days: number): Promise<ApiResponse> {
  return await api('/api/admin/models', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model_name, default_warranty_days })
  });
}

async function adminUpdateModel(id: number, model_name: string, default_warranty_days: number): Promise<ApiResponse> {
  return await api(`/api/admin/models/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model_name, default_warranty_days })
  });
}

async function adminGetCustomers(q?: string): Promise<ApiResponse> {
  const qs = q ? `?q=${encodeURIComponent(q)}` : '';
  return await api(`/api/admin/customers${qs}`);
}

async function adminGetCustomer(id: number): Promise<ApiResponse> {
  return await api(`/api/admin/customers/${id}`);
}

async function adminCreateCustomer(
  customer_code: string,
  customer_name: string,
  contact_person: string,
  phone: string,
  email: string,
  address: string,
  note: string
): Promise<ApiResponse> {
  return await api('/api/admin/customers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customer_code, customer_name, contact_person, phone, email, address, note })
  });
}

async function adminUpdateCustomer(
  id: number,
  customer_code: string,
  customer_name: string,
  contact_person: string,
  phone: string,
  email: string,
  address: string,
  note: string
): Promise<ApiResponse> {
  return await api(`/api/admin/customers/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customer_code, customer_name, contact_person, phone, email, address, note })
  });
}

async function adminGetSerials(q?: string): Promise<ApiResponse> {
  const qs = q ? `?q=${encodeURIComponent(q)}` : '';
  return await api(`/api/admin/serials${qs}`);
}

async function adminGetSerial(id: number): Promise<ApiResponse> {
  return await api(`/api/admin/serials/${id}`);
}

async function adminCreateSerial(
  model_id: number,
  customer_id: number | null,
  serial_number: string,
  sku_bambu: string,
  sku_3d: string,
  sold_at: string,
  warranty_days_override: number | null,
  note: string
): Promise<ApiResponse> {
  return await api('/api/admin/serials', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model_id, customer_id, serial_number, sku_bambu, sku_3d, sold_at, warranty_days_override, note })
  });
}

async function adminUpdateSerial(id: number, payload: any): Promise<ApiResponse> {
  return await api(`/api/admin/serials/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

async function adminImportExcel(file: File, updateMode: string = 'confirm'): Promise<ApiResponse> {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('updateMode', updateMode);
  const res = await fetch('/api/admin/import', {
    method: 'POST',
    body: fd,
    credentials: 'include'
  });
  return await res.json() as ApiResponse;
}

// Expose functions to global scope for HTML scripts
window.adminLogin = adminLogin;
window.adminLogout = adminLogout;
window.adminGetStats = adminGetStats;
window.adminGetModels = adminGetModels;
window.adminGetModel = adminGetModel;
window.adminCreateModel = adminCreateModel;
window.adminUpdateModel = adminUpdateModel;
window.adminGetCustomers = adminGetCustomers;
window.adminGetCustomer = adminGetCustomer;
window.adminCreateCustomer = adminCreateCustomer;
window.adminUpdateCustomer = adminUpdateCustomer;
window.adminGetSerials = adminGetSerials;
window.adminGetSerial = adminGetSerial;
window.adminCreateSerial = adminCreateSerial;
window.adminUpdateSerial = adminUpdateSerial;
window.adminImportExcel = adminImportExcel;
