async function api(url, options = {}) {
  const res = await fetch(url, { credentials: "include", ...options });
  return await res.json();
}

async function adminLogin(username, password) {
  return await api("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });
}

async function adminLogout() {
  return await api("/api/admin/logout", { method: "POST" });
}

async function adminGetStats() {
  return await api("/api/admin/stats");
}

async function adminGetModels() {
  return await api("/api/admin/models");
}

async function adminGetModel(id) {
  return await api(`/api/admin/models/${id}`);
}

async function adminCreateModel(model_name, default_warranty_days) {
  return await api("/api/admin/models", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model_name, default_warranty_days })
  });
}

async function adminUpdateModel(id, model_name, default_warranty_days) {
  return await api(`/api/admin/models/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model_name, default_warranty_days })
  });
}

async function adminGetCustomers(q) {
  const qs = q ? `?q=${encodeURIComponent(q)}` : "";
  return await api(`/api/admin/customers${qs}`);
}

async function adminGetCustomer(id) {
  return await api(`/api/admin/customers/${id}`);
}

async function adminCreateCustomer(customer_code, customer_name, contact_person, phone, email, address, note) {
  return await api("/api/admin/customers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customer_code, customer_name, contact_person, phone, email, address, note })
  });
}

async function adminUpdateCustomer(id, customer_code, customer_name, contact_person, phone, email, address, note) {
  return await api(`/api/admin/customers/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customer_code, customer_name, contact_person, phone, email, address, note })
  });
}

async function adminGetSerials(q) {
  const qs = q ? `?q=${encodeURIComponent(q)}` : "";
  return await api(`/api/admin/serials${qs}`);
}

async function adminGetSerial(id) {
  return await api(`/api/admin/serials/${id}`);
}

async function adminCreateSerial(model_id, customer_id, serial_number, sku_bambu, sku_3d, sold_at, warranty_days_override, note) {
  return await api("/api/admin/serials", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model_id, customer_id, serial_number, sku_bambu, sku_3d, sold_at, warranty_days_override, note })
  });
}

async function adminUpdateSerial(id, payload) {
  return await api(`/api/admin/serials/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

async function adminImportExcel(file) {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch("/api/admin/import", {
    method: "POST",
    body: fd,
    credentials: "include"
  });
  return await res.json();
}
