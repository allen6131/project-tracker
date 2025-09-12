// Example implementation for dedicated edit screens
// This shows how to handle return navigation from project context

import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { Invoice, InvoiceFormData } from '../types';
import { invoicesAPI } from '../services/api';

interface LocationState {
  fromProject?: number;
  projectId?: number;
  customerId?: number;
}

const InvoiceEdit: React.FC = () => {
  const { invoiceId } = useParams<{ invoiceId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState;
  
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [formData, setFormData] = useState<InvoiceFormData>({
    // Initialize form data
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isNewInvoice = invoiceId === 'new';
  const fromProject = state?.fromProject;

  useEffect(() => {
    const loadInvoice = async () => {
      if (isNewInvoice) {
        // Pre-populate form with project/customer data if available
        if (state?.projectId || state?.customerId) {
          setFormData(prev => ({
            ...prev,
            project_id: state.projectId,
            customer_id: state.customerId
          }));
        }
        setLoading(false);
        return;
      }

      try {
        const invoiceData = await invoicesAPI.getInvoice(parseInt(invoiceId!));
        setInvoice(invoiceData);
        setFormData({
          // Populate form with existing invoice data
          ...invoiceData
        });
      } catch (error) {
        console.error('Failed to load invoice:', error);
      } finally {
        setLoading(false);
      }
    };

    loadInvoice();
  }, [invoiceId, isNewInvoice, state]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      if (isNewInvoice) {
        const newInvoice = await invoicesAPI.createInvoice(formData);
        // After creating, navigate based on context
        if (fromProject) {
          navigate(`/projects/${fromProject}`, {
            state: { message: 'Invoice created successfully' }
          });
        } else {
          navigate('/invoices', {
            state: { message: 'Invoice created successfully' }
          });
        }
      } else {
        await invoicesAPI.updateInvoice(parseInt(invoiceId!), formData);
        // After updating, navigate based on context
        if (fromProject) {
          navigate(`/projects/${fromProject}`, {
            state: { message: 'Invoice updated successfully' }
          });
        } else {
          navigate('/invoices', {
            state: { message: 'Invoice updated successfully' }
          });
        }
      }
    } catch (error) {
      console.error('Failed to save invoice:', error);
      // Handle error
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (fromProject) {
      navigate(`/projects/${fromProject}`);
    } else {
      navigate('/invoices');
    }
  };

  const getBreadcrumbs = () => {
    const breadcrumbs = [];
    
    if (fromProject) {
      breadcrumbs.push(
        { label: 'Projects', href: '/projects' },
        { label: `Project #${fromProject}`, href: `/projects/${fromProject}` },
        { label: isNewInvoice ? 'New Invoice' : 'Edit Invoice', href: null }
      );
    } else {
      breadcrumbs.push(
        { label: 'Invoices', href: '/invoices' },
        { label: isNewInvoice ? 'New Invoice' : 'Edit Invoice', href: null }
      );
    }
    
    return breadcrumbs;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading invoice...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      {/* Navigation with breadcrumbs */}
      <nav className="bg-white dark:bg-gray-800 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              {/* Back button */}
              <button
                onClick={handleCancel}
                className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 mr-4 flex items-center"
              >
                <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back to {fromProject ? 'Project' : 'Invoices'}
              </button>
              
              {/* Breadcrumbs */}
              <nav className="flex" aria-label="Breadcrumb">
                <ol className="flex items-center space-x-2">
                  {getBreadcrumbs().map((crumb, index) => (
                    <li key={index} className="flex items-center">
                      {index > 0 && (
                        <svg className="flex-shrink-0 h-4 w-4 text-gray-400 mx-2" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                      {crumb.href ? (
                        <button
                          onClick={() => navigate(crumb.href!)}
                          className="text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
                        >
                          {crumb.label}
                        </button>
                      ) : (
                        <span className="text-sm font-medium text-gray-900 dark:text-white">
                          {crumb.label}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </nav>
            </div>
            
            <div className="flex items-center space-x-3">
              <button
                onClick={handleCancel}
                disabled={saving}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center"
              >
                {saving && (
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {saving ? 'Saving...' : (isNewInvoice ? 'Create Invoice' : 'Update Invoice')}
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        {/* Context indicator if coming from project */}
        {fromProject && (
          <div className="mb-6 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-blue-600 dark:text-blue-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-blue-800 dark:text-blue-200 text-sm">
                {isNewInvoice ? 'Creating' : 'Editing'} invoice for Project #{fromProject}
              </span>
            </div>
          </div>
        )}

        {/* Invoice Form */}
        <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              {isNewInvoice ? 'Create New Invoice' : `Edit Invoice #${invoice?.id}`}
            </h2>
          </div>
          
          <form onSubmit={handleSave} className="p-6">
            {/* Form fields go here */}
            <div className="space-y-6">
              {/* Add all your existing invoice form fields */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Invoice Details
                </label>
                {/* Form inputs... */}
              </div>
              
              {/* Add more form sections as needed */}
            </div>
            
            {/* Form actions are in the nav bar */}
          </form>
        </div>
      </div>
    </div>
  );
};

export default InvoiceEdit;

// Similar pattern for EstimateEdit and ChangeOrderEdit components
export const EstimateEdit: React.FC = () => {
  // Similar implementation with estimate-specific logic
  const { estimateId } = useParams<{ estimateId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState;
  
  // ... similar pattern as InvoiceEdit
  
  return (
    <div>
      {/* Similar structure with estimate-specific content */}
    </div>
  );
};

export const ChangeOrderEdit: React.FC = () => {
  // Similar implementation with change order-specific logic
  const { changeOrderId } = useParams<{ changeOrderId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState;
  
  // ... similar pattern as InvoiceEdit
  
  return (
    <div>
      {/* Similar structure with change order-specific content */}
    </div>
  );
};