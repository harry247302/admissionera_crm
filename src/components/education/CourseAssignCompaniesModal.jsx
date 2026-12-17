import { useEffect, useState } from 'react';
import { Search, Building2, Loader2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../common/Modal';
import { universityCompanyService, courseCompanyService } from '../../services/educationService';

const errMsg = (err, fallback) => err?.response?.data?.message || err?.message || fallback;

export default function CourseAssignCompaniesModal({ open, course, onClose, onAssigned }) {
  const courseId = course?.uuid || course?.id;

  const [companies, setCompanies] = useState([]);
  const [assigned, setAssigned] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  const loadAssigned = () =>
    courseCompanyService.getByCourse(courseId).then(setAssigned);

  /* Load all companies + the ones already on this course when the modal opens */
  useEffect(() => {
    if (!open || !courseId) return;
    setSelectedIds([]);
    setSearch('');
    setLoading(true);
    // Load independently so the company list still shows if the assigned-companies call fails
    Promise.allSettled([
      universityCompanyService.getCompanies(),
      courseCompanyService.getByCourse(courseId),
    ]).then(([all, current]) => {
      if (all.status === 'fulfilled') setCompanies(all.value);
      else toast.error(errMsg(all.reason, 'Failed to load companies'));

      if (current.status === 'fulfilled') setAssigned(current.value);
      else {
        setAssigned([]);
        toast.error(errMsg(current.reason, 'Failed to load companies assigned to this course'));
      }
    }).finally(() => setLoading(false));
  }, [open, courseId]);

  const assignedIds = new Set(assigned.map((c) => c.uuid));

  // Only companies not yet assigned can be selected
  const available = companies.filter((c) => !assignedIds.has(c.uuid || c.id));

  const filtered = available.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (c.company_name || c.name || '').toLowerCase().includes(q) ||
      (c.company_code || c.code || '').toLowerCase().includes(q)
    );
  });

  const toggleCompany = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));
  };

  const allFilteredIds = filtered.map((c) => c.uuid || c.id);
  const allFilteredSelected =
    allFilteredIds.length > 0 && allFilteredIds.every((id) => selectedIds.includes(id));

  const toggleAll = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !allFilteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => [...new Set([...prev, ...allFilteredIds])]);
    }
  };

  const handleAssign = async () => {
    if (selectedIds.length === 0) {
      toast.error('Please select at least one company');
      return;
    }
    setSaving(true);
    try {
      const res = await courseCompanyService.assignToCourse({
        course_id: courseId,
        company_ids: selectedIds,
      });
      const count = res?.total_assigned ?? selectedIds.length;
      toast.success(`${count} ${count === 1 ? 'company' : 'companies'} assigned successfully`);
      onAssigned?.();
      onClose?.();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to assign companies'));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (companyId) => {
    setRemovingId(companyId);
    try {
      await courseCompanyService.removeFromCourse({ course_id: courseId, company_id: companyId });
      await loadAssigned();
      toast.success('Company removed from course');
      onAssigned?.();
    } catch (err) {
      toast.error(errMsg(err, 'Failed to remove company'));
    } finally {
      setRemovingId(null);
    }
  };

  const busy = saving || !!removingId;

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose?.()}
      title={`Assign Companies — ${course?.name || ''}`}
      size="lg"
    >
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading companies…
        </div>
      ) : (
        <div className="space-y-4">
          {/* Already assigned */}
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              Assigned ({assigned.length})
            </p>
            {assigned.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-3 py-3 text-sm text-slate-400">
                No companies assigned to this course yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {assigned.map((c) => (
                  <span
                    key={c.uuid}
                    className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 py-1 pl-3 pr-1.5 text-xs font-medium text-brand-700"
                  >
                    {c.company_name}
                    <button
                      type="button"
                      onClick={() => handleRemove(c.uuid)}
                      disabled={busy}
                      className="rounded-full p-0.5 hover:bg-brand-100 disabled:opacity-50"
                      title="Remove from course"
                    >
                      {removingId === c.uuid ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <X className="h-3 w-3" />
                      )}
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Search + select-all row */}
          <div className="flex items-center gap-3 border-t border-slate-100 pt-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="input pl-9"
                placeholder="Search companies to add…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {filtered.length > 0 && (
              <button
                type="button"
                onClick={toggleAll}
                className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                {allFilteredSelected ? 'Deselect all' : 'Select all'}
              </button>
            )}
          </div>

          {selectedIds.length > 0 && (
            <div className="flex items-center justify-between rounded-lg bg-brand-50 px-3 py-2 text-sm">
              <span className="font-medium text-brand-700">
                {selectedIds.length} {selectedIds.length === 1 ? 'company' : 'companies'} selected
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-xs text-brand-500 underline hover:text-brand-700"
              >
                Clear
              </button>
            </div>
          )}

          {/* Available companies */}
          <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200">
            {filtered.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                {search
                  ? 'No companies match your search.'
                  : available.length === 0 && companies.length > 0
                    ? 'All companies are already assigned to this course.'
                    : 'No companies found.'}
              </div>
            ) : (
              filtered.map((c) => {
                const id = c.uuid || c.id;
                const name = c.company_name || c.name || '—';
                const code = c.company_code || c.code || '';
                const website = (c.website || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
                const isSelected = selectedIds.includes(id);

                return (
                  <label
                    key={id}
                    className={`flex w-full cursor-pointer items-center gap-3 border-b border-slate-100 px-4 py-3 transition last:border-0 hover:bg-brand-50 ${
                      isSelected ? 'bg-brand-50' : ''
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleCompany(id)}
                      className="h-4 w-4 rounded border-slate-300 text-brand-600 accent-brand-600"
                    />
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg ${
                        isSelected ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {c.logo ? (
                        <img
                          src={c.logo}
                          alt=""
                          className="h-full w-full bg-white object-contain p-0.5"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                      ) : (
                        <Building2 className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-medium ${isSelected ? 'text-brand-800' : 'text-slate-900'}`}>
                        {name}
                      </p>
                      {(code || website) && (
                        <p className="truncate text-xs text-slate-400">{code || website}</p>
                      )}
                    </div>
                  </label>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button type="button" className="btn-secondary" onClick={() => onClose?.()} disabled={busy}>
              Close
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={handleAssign}
              disabled={busy || selectedIds.length === 0}
            >
              {saving ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Assigning…
                </span>
              ) : (
                `Assign ${selectedIds.length > 0 ? `(${selectedIds.length})` : ''}`
              )}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
