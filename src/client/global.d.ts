// Global type declarations for client-side code
declare global {
  interface Window {
    __CHECK: (sn: string) => void;
    adminLogin: (username: string, password: string) => Promise<any>;
    adminLogout: () => Promise<any>;
    adminGetStats: () => Promise<any>;
    adminGetModels: () => Promise<any>;
    adminGetModel: (id: number) => Promise<any>;
    adminCreateModel: (model_name: string, default_warranty_days: number) => Promise<any>;
    adminUpdateModel: (id: number, model_name: string, default_warranty_days: number) => Promise<any>;
    adminGetCustomers: (q?: string) => Promise<any>;
    adminGetCustomer: (id: number) => Promise<any>;
    adminCreateCustomer: (customer_code: string, customer_name: string, contact_person: string, phone: string, email: string, address: string, note: string) => Promise<any>;
    adminUpdateCustomer: (id: number, customer_code: string, customer_name: string, contact_person: string, phone: string, email: string, address: string, note: string) => Promise<any>;
    adminGetSerials: (q?: string) => Promise<any>;
    adminGetSerial: (id: number) => Promise<any>;
    adminCreateSerial: (model_id: number, customer_id: number | null, serial_number: string, sku_bambu: string, sku_3d: string, sold_at: string, warranty_days_override: number | null, note: string) => Promise<any>;
    adminUpdateSerial: (id: number, payload: any) => Promise<any>;
    adminImportExcel: (file: File, updateMode?: string) => Promise<any>;
  }
}

export {};
