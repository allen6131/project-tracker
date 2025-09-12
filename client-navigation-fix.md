# Fix: Replace Popup Editing with Navigation to Dedicated Edit Screens

## Problem
Currently, when editing invoices, estimates, and change orders from within project pages, the system opens popups. This should instead navigate to the same dedicated edit screens used in the main invoice/estimate/change order management UI.

## Solution Overview
Replace popup edit modals with navigation to dedicated edit screens using React Router's `useNavigate()` hook, following the same pattern established in the Customers component.

## Implementation

### 1. Project Detail Component Updates

For any project detail component that currently shows edit popups, replace the popup handlers with navigation:

```tsx
import { useNavigate } from 'react-router-dom';

const ProjectDetail: React.FC = () => {
  const navigate = useNavigate();
  
  // Replace popup edit handlers with navigation
  const handleEditInvoice = (invoiceId: number) => {
    navigate(`/invoices/${invoiceId}/edit`);
  };
  
  const handleEditEstimate = (estimateId: number) => {
    navigate(`/estimates/${estimateId}/edit`);
  };
  
  const handleEditChangeOrder = (changeOrderId: number) => {
    navigate(`/change-orders/${changeOrderId}/edit`);
  };
  
  // In the JSX, replace modal triggers with navigation calls
  return (
    <div>
      {/* Invoice actions */}
      <button onClick={() => handleEditInvoice(invoice.id)}>
        Edit Invoice
      </button>
      
      {/* Estimate actions */}
      <button onClick={() => handleEditEstimate(estimate.id)}>
        Edit Estimate
      </button>
      
      {/* Change Order actions */}
      <button onClick={() => handleEditChangeOrder(changeOrder.id)}>
        Edit Change Order
      </button>
    </div>
  );
};
```

### 2. Remove Modal Components

Remove or comment out any modal/popup components that were used for inline editing:

```tsx
// Remove these modal states and components
// const [showInvoiceEditModal, setShowInvoiceEditModal] = useState(false);
// const [showEstimateEditModal, setShowEstimateEditModal] = useState(false);
// const [showChangeOrderEditModal, setShowChangeOrderEditModal] = useState(false);

// Remove modal JSX components
// {showInvoiceEditModal && <InvoiceEditModal ... />}
// {showEstimateEditModal && <EstimateEditModal ... />}
// {showChangeOrderEditModal && <ChangeOrderEditModal ... />}
```

### 3. Update Action Dropdown/Menu Items

If using dropdown menus (similar to the Customers component), update the dropdown items:

```tsx
const renderActionDropdown = (item: Invoice | Estimate | ChangeOrder, type: string) => (
  <div className="absolute right-0 mt-2 w-48 rounded-md shadow-lg bg-white dark:bg-gray-700 ring-1 ring-black ring-opacity-5 z-10">
    <div className="py-1">
      <button
        onClick={(e) => {
          e.stopPropagation();
          if (type === 'invoice') navigate(`/invoices/${item.id}/edit`);
          if (type === 'estimate') navigate(`/estimates/${item.id}/edit`);
          if (type === 'changeOrder') navigate(`/change-orders/${item.id}/edit`);
          setOpenDropdownId(null);
        }}
        className="flex items-center w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-600"
      >
        <svg className="w-4 h-4 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
        Edit
      </button>
      {/* Other dropdown items... */}
    </div>
  </div>
);
```

### 4. Ensure Proper Return Navigation

In the dedicated edit screens, ensure there's a way to return to the project context:

```tsx
// In invoice/estimate/change-order edit components
const InvoiceEdit: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  
  // Check if we came from a project page
  const returnToProject = () => {
    const state = location.state as { fromProject?: number };
    if (state?.fromProject) {
      navigate(`/projects/${state.fromProject}`);
    } else {
      navigate('/invoices');
    }
  };
  
  return (
    <div>
      {/* Add a back button or breadcrumb */}
      <button onClick={returnToProject}>
        ← Back to {location.state?.fromProject ? 'Project' : 'Invoices'}
      </button>
      {/* Rest of edit form... */}
    </div>
  );
};
```

### 5. Pass Context When Navigating

When navigating from project pages, pass context about where the user came from:

```tsx
const handleEditInvoice = (invoiceId: number, projectId?: number) => {
  navigate(`/invoices/${invoiceId}/edit`, {
    state: { fromProject: projectId }
  });
};
```

## Benefits

1. **Consistency**: All editing now uses the same dedicated screens
2. **Better UX**: Users get full-screen editing capabilities
3. **Maintainability**: Single source of truth for edit functionality
4. **Navigation**: Proper browser history and back button support
5. **Mobile-friendly**: Better responsive design on smaller screens

## Files to Update

Based on typical React project structure, look for these files:
- `client/src/pages/ProjectDetail.tsx` or similar
- `client/src/components/ProjectInvoices.tsx`
- `client/src/components/ProjectEstimates.tsx`
- `client/src/components/ProjectChangeOrders.tsx`
- Any modal components for inline editing

## Testing Checklist

- [ ] Edit buttons from project pages navigate to correct edit screens
- [ ] Back navigation works properly
- [ ] All modal/popup edit functionality is removed
- [ ] Edit screens maintain their existing functionality
- [ ] Mobile responsiveness is maintained
- [ ] User can return to project context after editing