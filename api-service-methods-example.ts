// Example API service methods for project-based financial document management
// Add these methods to your existing API service files

// In invoicesAPI service
export const invoicesAPI = {
  // Existing methods...
  
  // Get invoices for a specific project
  getInvoicesByProject: (projectId: number): Promise<{ invoices: Invoice[] }> =>
    api.get(`/api/invoices/project/${projectId}`).then(res => res.data),
  
  // Get single invoice
  getInvoice: (invoiceId: number): Promise<Invoice> =>
    api.get(`/api/invoices/${invoiceId}`).then(res => res.data),
  
  // Create new invoice
  createInvoice: (invoiceData: InvoiceFormData): Promise<Invoice> =>
    api.post('/api/invoices', invoiceData).then(res => res.data),
  
  // Update existing invoice
  updateInvoice: (invoiceId: number, invoiceData: InvoiceFormData): Promise<Invoice> =>
    api.put(`/api/invoices/${invoiceId}`, invoiceData).then(res => res.data),
  
  // Delete invoice
  deleteInvoice: (invoiceId: number): Promise<void> =>
    api.delete(`/api/invoices/${invoiceId}`).then(res => res.data),
};

// In estimatesAPI service
export const estimatesAPI = {
  // Existing methods...
  
  // Get estimates for a specific project
  getEstimatesByProject: (projectId: number): Promise<{ estimates: Estimate[] }> =>
    api.get(`/api/estimates/project/${projectId}`).then(res => res.data),
  
  // Get single estimate
  getEstimate: (estimateId: number): Promise<Estimate> =>
    api.get(`/api/estimates/${estimateId}`).then(res => res.data),
  
  // Create new estimate
  createEstimate: (estimateData: EstimateFormData): Promise<Estimate> =>
    api.post('/api/estimates', estimateData).then(res => res.data),
  
  // Update existing estimate
  updateEstimate: (estimateId: number, estimateData: EstimateFormData): Promise<Estimate> =>
    api.put(`/api/estimates/${estimateId}`, estimateData).then(res => res.data),
  
  // Delete estimate
  deleteEstimate: (estimateId: number): Promise<void> =>
    api.delete(`/api/estimates/${estimateId}`).then(res => res.data),
};

// In changeOrdersAPI service
export const changeOrdersAPI = {
  // Existing methods...
  
  // Get change orders for a specific project
  getChangeOrdersByProject: (projectId: number): Promise<{ changeOrders: ChangeOrder[] }> =>
    api.get(`/api/change-orders/project/${projectId}`).then(res => res.data),
  
  // Get single change order
  getChangeOrder: (changeOrderId: number): Promise<ChangeOrder> =>
    api.get(`/api/change-orders/${changeOrderId}`).then(res => res.data),
  
  // Create new change order
  createChangeOrder: (changeOrderData: ChangeOrderFormData): Promise<ChangeOrder> =>
    api.post('/api/change-orders', changeOrderData).then(res => res.data),
  
  // Update existing change order
  updateChangeOrder: (changeOrderId: number, changeOrderData: ChangeOrderFormData): Promise<ChangeOrder> =>
    api.put(`/api/change-orders/${changeOrderId}`, changeOrderData).then(res => res.data),
  
  // Delete change order
  deleteChangeOrder: (changeOrderId: number): Promise<void> =>
    api.delete(`/api/change-orders/${changeOrderId}`).then(res => res.data),
};

// Type definitions for form data
export interface InvoiceFormData {
  project_id?: number;
  customer_id?: number;
  invoice_number?: string;
  issue_date: string;
  due_date: string;
  description?: string;
  items: InvoiceItem[];
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
  notes?: string;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
}

export interface EstimateFormData {
  project_id?: number;
  customer_id?: number;
  estimate_number?: string;
  issue_date: string;
  valid_until?: string;
  description?: string;
  items: EstimateItem[];
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
  notes?: string;
  status: 'draft' | 'sent' | 'approved' | 'rejected' | 'expired';
}

export interface ChangeOrderFormData {
  project_id: number;
  customer_id?: number;
  title: string;
  description?: string;
  reason?: string;
  justification?: string;
  items: ChangeOrderItem[];
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
  status: 'draft' | 'pending' | 'approved' | 'rejected';
}

export interface InvoiceItem {
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface EstimateItem {
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface ChangeOrderItem {
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

// Main types for the documents
export interface Invoice {
  id: number;
  project_id?: number;
  customer_id?: number;
  customer_name?: string;
  project_name?: string;
  invoice_number: string;
  issue_date: string;
  due_date: string;
  description?: string;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
  notes?: string;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  created_at: string;
  updated_at: string;
  items: InvoiceItem[];
}

export interface Estimate {
  id: number;
  project_id?: number;
  customer_id?: number;
  customer_name?: string;
  project_name?: string;
  estimate_number: string;
  issue_date: string;
  valid_until?: string;
  description?: string;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
  notes?: string;
  status: 'draft' | 'sent' | 'approved' | 'rejected' | 'expired';
  created_at: string;
  updated_at: string;
  items: EstimateItem[];
}

export interface ChangeOrder {
  id: number;
  project_id: number;
  customer_id?: number;
  customer_name?: string;
  project_name?: string;
  title: string;
  description?: string;
  reason?: string;
  justification?: string;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
  status: 'draft' | 'pending' | 'approved' | 'rejected';
  created_at: string;
  updated_at: string;
  items: ChangeOrderItem[];
}

export interface Project {
  id: number;
  name: string;
  description?: string;
  customer_id?: number;
  customer_name?: string;
  status: string;
  created_at: string;
  updated_at: string;
  // Add other project fields as needed
}