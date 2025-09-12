// Example implementation for ProjectDetail component
// This shows how to replace popup editing with navigation

import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Project, Invoice, Estimate, ChangeOrder } from '../types';
import { projectsAPI, invoicesAPI, estimatesAPI, changeOrdersAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

const ProjectDetail: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  
  const [project, setProject] = useState<Project | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [estimates, setEstimates] = useState<Estimate[]>([]);
  const [changeOrders, setChangeOrders] = useState<ChangeOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  const loadProjectData = useCallback(async () => {
    if (!projectId) return;
    
    try {
      setLoading(true);
      const [projectData, invoicesData, estimatesData, changeOrdersData] = await Promise.all([
        projectsAPI.getProject(parseInt(projectId)),
        invoicesAPI.getInvoicesByProject(parseInt(projectId)),
        estimatesAPI.getEstimatesByProject(parseInt(projectId)),
        changeOrdersAPI.getChangeOrdersByProject(parseInt(projectId))
      ]);
      
      setProject(projectData);
      setInvoices(invoicesData.invoices || []);
      setEstimates(estimatesData.estimates || []);
      setChangeOrders(changeOrdersData.changeOrders || []);
    } catch (error) {
      console.error('Failed to load project data:', error);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadProjectData();
  }, [loadProjectData]);

  // Navigation handlers - replace popup handlers with these
  const handleEditInvoice = (invoiceId: number) => {
    navigate(`/invoices/${invoiceId}/edit`, {
      state: { fromProject: parseInt(projectId!) }
    });
  };

  const handleEditEstimate = (estimateId: number) => {
    navigate(`/estimates/${estimateId}/edit`, {
      state: { fromProject: parseInt(projectId!) }
    });
  };

  const handleEditChangeOrder = (changeOrderId: number) => {
    navigate(`/change-orders/${changeOrderId}/edit`, {
      state: { fromProject: parseInt(projectId!) }
    });
  };

  const handleCreateInvoice = () => {
    navigate('/invoices/new', {
      state: { 
        fromProject: parseInt(projectId!),
        projectId: parseInt(projectId!),
        customerId: project?.customer_id 
      }
    });
  };

  const handleCreateEstimate = () => {
    navigate('/estimates/new', {
      state: { 
        fromProject: parseInt(projectId!),
        projectId: parseInt(projectId!),
        customerId: project?.customer_id 
      }
    });
  };

  const handleCreateChangeOrder = () => {
    navigate('/change-orders/new', {
      state: { 
        fromProject: parseInt(projectId!),
        projectId: parseInt(projectId!),
        customerId: project?.customer_id 
      }
    });
  };

  const toggleDropdown = (id: string, event: React.MouseEvent) => {
    event.stopPropagation();
    setOpenDropdownId(openDropdownId === id ? null : id);
  };

  const renderInvoicesSection = () => (
    <div className="bg-white dark:bg-gray-800 shadow rounded-lg transition-colors">
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">
            Invoices ({invoices.length})
          </h3>
          <button
            onClick={handleCreateInvoice}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
          >
            Create Invoice
          </button>
        </div>
      </div>
      
      <div className="divide-y divide-gray-200 dark:divide-gray-700">
        {invoices.map((invoice) => (
          <div key={invoice.id} className="px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="flex items-center space-x-3">
                  <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                    Invoice #{invoice.id}
                  </h4>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    invoice.status === 'paid' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300' :
                    invoice.status === 'pending' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300' :
                    'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
                  }`}>
                    {invoice.status}
                  </span>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  ${invoice.total_amount.toLocaleString()} • Created {new Date(invoice.created_at).toLocaleDateString()}
                </p>
              </div>
              
              <div className="relative dropdown-container">
                <button
                  onClick={(e) => toggleDropdown(`invoice-${invoice.id}`, e)}
                  className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
                >
                  <svg className="w-5 h-5 text-gray-500 dark:text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                  </svg>
                </button>
                
                {openDropdownId === `invoice-${invoice.id}` && (
                  <div className="absolute right-0 mt-2 w-48 rounded-md shadow-lg bg-white dark:bg-gray-700 ring-1 ring-black ring-opacity-5 z-10">
                    <div className="py-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditInvoice(invoice.id);
                          setOpenDropdownId(null);
                        }}
                        className="flex items-center w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-600"
                      >
                        <svg className="w-4 h-4 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        Edit Invoice
                      </button>
                      <Link
                        to={`/invoices/${invoice.id}`}
                        onClick={() => setOpenDropdownId(null)}
                        className="flex items-center w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-600"
                      >
                        <svg className="w-4 h-4 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                        View Details
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        
        {invoices.length === 0 && (
          <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
            No invoices created yet.
          </div>
        )}
      </div>
    </div>
  );

  const renderEstimatesSection = () => (
    <div className="bg-white dark:bg-gray-800 shadow rounded-lg transition-colors">
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">
            Estimates ({estimates.length})
          </h3>
          <button
            onClick={handleCreateEstimate}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
          >
            Create Estimate
          </button>
        </div>
      </div>
      
      <div className="divide-y divide-gray-200 dark:divide-gray-700">
        {estimates.map((estimate) => (
          <div key={estimate.id} className="px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="flex items-center space-x-3">
                  <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                    Estimate #{estimate.id}
                  </h4>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    estimate.status === 'approved' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300' :
                    estimate.status === 'pending' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300' :
                    'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300'
                  }`}>
                    {estimate.status}
                  </span>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  ${estimate.total_amount.toLocaleString()} • Created {new Date(estimate.created_at).toLocaleDateString()}
                </p>
              </div>
              
              <div className="relative dropdown-container">
                <button
                  onClick={(e) => toggleDropdown(`estimate-${estimate.id}`, e)}
                  className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
                >
                  <svg className="w-5 h-5 text-gray-500 dark:text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                  </svg>
                </button>
                
                {openDropdownId === `estimate-${estimate.id}` && (
                  <div className="absolute right-0 mt-2 w-48 rounded-md shadow-lg bg-white dark:bg-gray-700 ring-1 ring-black ring-opacity-5 z-10">
                    <div className="py-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditEstimate(estimate.id);
                          setOpenDropdownId(null);
                        }}
                        className="flex items-center w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-600"
                      >
                        <svg className="w-4 h-4 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        Edit Estimate
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        
        {estimates.length === 0 && (
          <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
            No estimates created yet.
          </div>
        )}
      </div>
    </div>
  );

  const renderChangeOrdersSection = () => (
    <div className="bg-white dark:bg-gray-800 shadow rounded-lg transition-colors">
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">
            Change Orders ({changeOrders.length})
          </h3>
          <button
            onClick={handleCreateChangeOrder}
            className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
          >
            Create Change Order
          </button>
        </div>
      </div>
      
      <div className="divide-y divide-gray-200 dark:divide-gray-700">
        {changeOrders.map((changeOrder) => (
          <div key={changeOrder.id} className="px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="flex items-center space-x-3">
                  <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                    {changeOrder.title}
                  </h4>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    changeOrder.status === 'approved' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300' :
                    changeOrder.status === 'pending' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300' :
                    'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300'
                  }`}>
                    {changeOrder.status}
                  </span>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  ${changeOrder.total_amount.toLocaleString()} • Created {new Date(changeOrder.created_at).toLocaleDateString()}
                </p>
              </div>
              
              <div className="relative dropdown-container">
                <button
                  onClick={(e) => toggleDropdown(`changeorder-${changeOrder.id}`, e)}
                  className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
                >
                  <svg className="w-5 h-5 text-gray-500 dark:text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                  </svg>
                </button>
                
                {openDropdownId === `changeorder-${changeOrder.id}` && (
                  <div className="absolute right-0 mt-2 w-48 rounded-md shadow-lg bg-white dark:bg-gray-700 ring-1 ring-black ring-opacity-5 z-10">
                    <div className="py-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditChangeOrder(changeOrder.id);
                          setOpenDropdownId(null);
                        }}
                        className="flex items-center w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-600"
                      >
                        <svg className="w-4 h-4 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        Edit Change Order
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        
        {changeOrders.length === 0 && (
          <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
            No change orders created yet.
          </div>
        )}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading project...</p>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Project Not Found</h2>
          <Link to="/projects" className="text-blue-600 hover:underline">
            Back to Projects
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      {/* Navigation */}
      <nav className="bg-white dark:bg-gray-800 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <Link to="/projects" className="text-blue-600 hover:text-blue-800 mr-4">
                ← Back to Projects
              </Link>
              <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
                {project.name}
              </h1>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        {/* Project Overview */}
        <div className="mb-6 bg-white dark:bg-gray-800 shadow rounded-lg p-6">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            {project.name}
          </h2>
          {project.description && (
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {project.description}
            </p>
          )}
          {/* Add more project details as needed */}
        </div>

        {/* Financial Documents Sections */}
        <div className="space-y-6">
          {renderInvoicesSection()}
          {renderEstimatesSection()}
          {renderChangeOrdersSection()}
        </div>
      </div>
    </div>
  );
};

export default ProjectDetail;