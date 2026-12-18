import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  Users,
  Search,
  Upload,
  Edit,
  Trash2,
  ToggleLeft,
  ToggleRight,
  UserPlus,
  Eye,
  Copy,
  Check,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { employeeApi, extractErrorMessage } from '../../api/api';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { EmptyState } from '../../components/common/EmptyState';
import { Skeleton } from '../../components/common/Skeleton';
import { useToast } from '../../context/ToastContext';

const PAGE_SIZE = 10;

export const AdminEmployees = () => {
  const toast = useToast();
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all, active, inactive
  const [deptFilter, setDeptFilter] = useState('all');
  const [sortField, setSortField] = useState('createdAt');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [viewEmployee, setViewEmployee] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'delete'|'toggle', emp }
  const [actionLoading, setActionLoading] = useState(false);

  const [formData, setFormData] = useState({
    empId: '',
    name: '',
    email: '',
    department: '',
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdEmployeeResult, setCreatedEmployeeResult] = useState(null);
  const [copiedPwd, setCopiedPwd] = useState(false);

  const [importFile, setImportFile] = useState(null);
  const [importProgress, setImportProgress] = useState(0);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const fileInputRef = useRef(null);

  const fetchEmployees = async (query = '') => {
    setLoading(true);
    try {
      const data = await employeeApi.getEmployees(query);
      setEmployees(data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to fetch employees.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const departments = useMemo(() => {
    const set = new Set();
    employees.forEach((e) => {
      if (e.department) set.add(e.department);
    });
    return Array.from(set).sort();
  }, [employees]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = employees.filter((emp) => {
      if (statusFilter === 'active' && !emp.isActive) return false;
      if (statusFilter === 'inactive' && emp.isActive) return false;
      if (deptFilter !== 'all' && (emp.department || '') !== deptFilter) return false;
      if (!q) return true;
      return (
        emp.name?.toLowerCase().includes(q) ||
        emp.email?.toLowerCase().includes(q) ||
        emp.empId?.toLowerCase().includes(q) ||
        emp.department?.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      const valA = String(a[sortField] || '').toLowerCase();
      const valB = String(b[sortField] || '').toLowerCase();
      if (valA < valB) return sortDir === 'asc' ? -1 : 1;
      if (valA > valB) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

    return list;
  }, [employees, search, statusFilter, deptFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const pagedEmployees = filteredAndSorted.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, deptFilter]);

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    setActionLoading(true);
    try {
      if (confirmAction.type === 'delete') {
        await employeeApi.deleteEmployee(confirmAction.emp._id);
        toast.success(`Deleted employee ${confirmAction.emp.name}.`);
      } else if (confirmAction.type === 'toggle') {
        await employeeApi.toggleStatus(confirmAction.emp._id);
        toast.success(
          `${confirmAction.emp.name} is now ${
            confirmAction.emp.isActive ? 'inactive' : 'active'
          }.`
        );
      }
      await fetchEmployees();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Operation failed.'));
    } finally {
      setActionLoading(false);
      setConfirmAction(null);
    }
  };

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const result = await employeeApi.createEmployee(formData);
      setCreatedEmployeeResult({
        empId: result.empId || formData.empId,
        name: result.name,
        email: result.email,
        temporaryPassword: result.temporaryPassword,
      });
      setShowAddModal(false);
      setFormData({ empId: '', name: '', email: '', department: '' });
      await fetchEmployees();
      toast.success('Employee account created.');
    } catch (err) {
      setFormError(extractErrorMessage(err, 'Failed to create employee.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateEmployee = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      await employeeApi.updateEmployee(selectedEmployee._id, {
        name: formData.name,
        email: formData.email,
        department: formData.department,
      });
      setShowEditModal(false);
      setSelectedEmployee(null);
      setFormData({ empId: '', name: '', email: '', department: '' });
      await fetchEmployees();
      toast.success('Employee details updated.');
    } catch (err) {
      setFormError(extractErrorMessage(err, 'Failed to update employee.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleImportEmployees = async (e) => {
    e.preventDefault();
    if (!importFile) return;
    setImporting(true);
    setImportProgress(0);
    setFormError('');
    setImportResult(null);

    try {
      const result = await employeeApi.importEmployees(importFile, (progressEvent) => {
        if (progressEvent.total) {
          setImportProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        }
      });
      setImportResult(result);
      setImportFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await fetchEmployees();
      toast.success('Excel import completed.');
    } catch (err) {
      setFormError(extractErrorMessage(err, 'Failed to import Excel file.'));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-app p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-ink">Employees</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Create, update, activate, or bulk-import employee accounts.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Button
              size="sm"
              onClick={() => {
                setFormData({ empId: '', name: '', email: '', department: '' });
                setFormError('');
                setShowAddModal(true);
              }}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Employee
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setFormError('');
                setImportResult(null);
                setImportFile(null);
                setShowImportModal(true);
              }}
            >
              <Upload className="h-3.5 w-3.5" />
              Import Excel
            </Button>
          </div>
        </div>

        {/* Filters Toolbar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by ID, name, email, or department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 bg-surface border border-line focus:border-brand text-xs text-ink placeholder:text-ink-muted rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-surface border border-line text-xs text-ink px-3 py-2 rounded-lg focus:outline-none focus:border-brand cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="bg-surface border border-line text-xs text-ink px-3 py-2 rounded-lg focus:outline-none focus:border-brand cursor-pointer"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {/* Table */}
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <Skeleton key={n} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : filteredAndSorted.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No employees found"
            description="Adjust your filters or add a new employee to get started."
          />
        ) : (
          <div className="rounded-xl border border-line bg-surface overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-subtle/70 text-ink-muted border-b border-line">
                  <tr>
                    <th className="px-4 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('empId')}
                        className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
                      >
                        Emp ID <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
                      >
                        Name <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 font-medium">Email</th>
                    <th className="px-4 py-3 font-medium">Department</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {pagedEmployees.map((emp) => (
                    <tr key={emp._id} className="hover:bg-subtle/40 transition-colors">
                      <td className="px-4 py-3 font-mono text-brand font-medium">
                        {emp.empId}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">{emp.name}</td>
                      <td className="px-4 py-3 text-ink-secondary">{emp.email}</td>
                      <td className="px-4 py-3 text-ink-secondary">
                        {emp.department || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={emp.isActive ? 'success' : 'danger'}>
                          {emp.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setViewEmployee(emp)}
                            className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer"
                            title="View details"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: 'toggle', emp })}
                            className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer"
                            title={emp.isActive ? 'Deactivate' : 'Activate'}
                          >
                            {emp.isActive ? (
                              <ToggleRight className="h-4 w-4 text-emerald-500" />
                            ) : (
                              <ToggleLeft className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedEmployee(emp);
                              setFormData({
                                empId: emp.empId || '',
                                name: emp.name || '',
                                email: emp.email || '',
                                department: emp.department || '',
                              });
                              setFormError('');
                              setShowEditModal(true);
                            }}
                            className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer"
                            title="Edit employee"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: 'delete', emp })}
                            className="p-1.5 rounded-md text-ink-muted hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                            title="Delete employee"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-line bg-subtle/40 text-xs text-ink-secondary">
              <span>
                Showing {(page - 1) * PAGE_SIZE + 1}–
                {Math.min(page * PAGE_SIZE, filteredAndSorted.length)} of{' '}
                {filteredAndSorted.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="p-1.5 rounded-md border border-line bg-surface hover:bg-subtle disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-2 font-medium text-ink">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 rounded-md border border-line bg-surface hover:bg-subtle disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Employee Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add Employee"
        description="A secure temporary password will be generated for first-time sign in."
      >
        {formError && (
          <div className="mb-4 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-500">
            {formError}
          </div>
        )}
        <form onSubmit={handleCreateEmployee} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">
              Employee ID
            </label>
            <input
              type="text"
              required
              value={formData.empId}
              onChange={(e) => setFormData({ ...formData, empId: e.target.value })}
              className="w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink focus:outline-none focus:border-brand"
              placeholder="EMP001"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink focus:outline-none focus:border-brand"
              placeholder="Jane Doe"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink focus:outline-none focus:border-brand"
              placeholder="jane@company.com"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">
              Department
            </label>
            <input
              type="text"
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
              className="w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink focus:outline-none focus:border-brand"
              placeholder="Engineering, HR, Finance..."
            />
          </div>
          <div className="pt-2 flex justify-end gap-2.5">
            <Button type="button" variant="secondary" size="sm" onClick={() => setShowAddModal(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={submitting}>
              Create Employee
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Employee Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setSelectedEmployee(null);
        }}
        title="Edit Employee"
      >
        {formError && (
          <div className="mb-4 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-500">
            {formError}
          </div>
        )}
        <form onSubmit={handleUpdateEmployee} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Full Name</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink focus:outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Email Address</label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink focus:outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Department</label>
            <input
              type="text"
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
              className="w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink focus:outline-none focus:border-brand"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setShowEditModal(false);
                setSelectedEmployee(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={submitting}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Employee Details Modal */}
      <Modal
        isOpen={Boolean(viewEmployee)}
        onClose={() => setViewEmployee(null)}
        title="Employee Details"
      >
        {viewEmployee && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 bg-app border border-line rounded-lg p-4">
              <div>
                <span className="text-ink-muted block">Employee ID</span>
                <span className="font-mono font-semibold text-ink">{viewEmployee.empId}</span>
              </div>
              <div>
                <span className="text-ink-muted block">Status</span>
                <Badge tone={viewEmployee.isActive ? 'success' : 'danger'} className="mt-1">
                  {viewEmployee.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <div>
                <span className="text-ink-muted block">Full Name</span>
                <span className="font-medium text-ink">{viewEmployee.name}</span>
              </div>
              <div>
                <span className="text-ink-muted block">Department</span>
                <span className="font-medium text-ink">{viewEmployee.department || '—'}</span>
              </div>
              <div className="col-span-2">
                <span className="text-ink-muted block">Email</span>
                <span className="font-medium text-ink">{viewEmployee.email}</span>
              </div>
              <div>
                <span className="text-ink-muted block">First Login Pending</span>
                <span className="font-medium text-ink">
                  {viewEmployee.isFirstLogin ? 'Yes' : 'Completed'}
                </span>
              </div>
              <div>
                <span className="text-ink-muted block">Created</span>
                <span className="font-medium text-ink">
                  {viewEmployee.createdAt
                    ? new Date(viewEmployee.createdAt).toLocaleDateString()
                    : '—'}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Excel Import Modal */}
      <Modal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        title="Import Employees via Excel"
        description="Upload an .xlsx or .xls file with columns: empId, department, name, email."
      >
        {formError && (
          <div className="mb-4 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-500">
            {formError}
          </div>
        )}

        {importResult && (
          <div className="mb-4 space-y-2 border border-line bg-app p-3.5 rounded-lg text-xs">
            <p className="font-semibold text-ink">
              Import Summary ({importResult.result?.total || 0} rows)
            </p>
            <p className="text-emerald-600 dark:text-emerald-400">
              Created: {importResult.result?.created || 0} employees
            </p>
            {importResult.result?.failedEmployees?.length > 0 && (
              <div className="text-red-500 space-y-1">
                <p className="font-medium">
                  Failed ({importResult.result.failedEmployees.length}):
                </p>
                <ul className="list-disc pl-4 max-h-32 overflow-y-auto space-y-0.5">
                  {importResult.result.failedEmployees.map((f, i) => (
                    <li key={i}>
                      Row {f.row} ({f.email || f.empId || f.name || 'Unknown'}): {f.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleImportEmployees} className="space-y-4">
          <div className="border-2 border-dashed border-line rounded-lg p-6 text-center bg-app">
            <Upload className="mx-auto h-7 w-7 text-ink-muted mb-2" />
            <p className="text-xs text-ink-secondary mb-3">
              Select Excel sheet (.xlsx, .xls, max 5MB)
            </p>
            <input
              type="file"
              ref={fileInputRef}
              accept=".xlsx,.xls"
              onChange={(e) => setImportFile(e.target.files?.[0] || null)}
              className="text-xs text-ink-secondary"
            />
          </div>

          {importing && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-ink-secondary">
                <span>Uploading and processing...</span>
                <span>{importProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-subtle rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand transition-all"
                  style={{ width: `${importProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5">
            <Button type="button" variant="secondary" size="sm" onClick={() => setShowImportModal(false)}>
              Close
            </Button>
            <Button type="submit" size="sm" disabled={!importFile} loading={importing}>
              Upload & Import
            </Button>
          </div>
        </form>
      </Modal>

      {/* Created Temporary Password Modal */}
      <Modal
        isOpen={Boolean(createdEmployeeResult)}
        onClose={() => setCreatedEmployeeResult(null)}
        title="Employee Account Created"
        description="Share this temporary password securely. It will not be displayed again."
        footer={
          <Button size="sm" onClick={() => setCreatedEmployeeResult(null)}>
            Done
          </Button>
        }
      >
        {createdEmployeeResult && (
          <div className="border border-line bg-app p-4 rounded-lg space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-ink-muted">Employee ID</span>
              <span className="font-mono font-medium text-ink">{createdEmployeeResult.empId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Name</span>
              <span className="font-medium text-ink">{createdEmployeeResult.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Email</span>
              <span className="font-medium text-ink">{createdEmployeeResult.email}</span>
            </div>
            <div className="flex justify-between items-center pt-2.5 border-t border-line">
              <span className="text-ink-secondary font-medium">Temporary Password</span>
              <div className="flex items-center gap-2">
                <code className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded border border-emerald-500/20">
                  {createdEmployeeResult.temporaryPassword}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(createdEmployeeResult.temporaryPassword);
                    setCopiedPwd(true);
                    setTimeout(() => setCopiedPwd(false), 1800);
                  }}
                  className="p-1.5 rounded hover:bg-subtle text-ink-muted hover:text-ink cursor-pointer"
                  title="Copy password"
                >
                  {copiedPwd ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
        loading={actionLoading}
        variant={confirmAction?.type === 'delete' ? 'danger' : 'warning'}
        title={
          confirmAction?.type === 'delete'
            ? 'Delete employee'
            : confirmAction?.emp?.isActive
            ? 'Deactivate employee'
            : 'Activate employee'
        }
        message={
          confirmAction?.type === 'delete'
            ? `Are you sure you want to permanently delete ${confirmAction?.emp?.name}?`
            : `Are you sure you want to ${
                confirmAction?.emp?.isActive ? 'deactivate' : 'activate'
              } ${confirmAction?.emp?.name}?`
        }
        confirmLabel={
          confirmAction?.type === 'delete'
            ? 'Delete'
            : confirmAction?.emp?.isActive
            ? 'Deactivate'
            : 'Activate'
        }
      />
    </div>
  );
};
