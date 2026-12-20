import { Eye, Pencil, Trash2, BookOpen } from 'lucide-react';
import ActionMenu from './ActionMenu';
import StatusBadge from './StatusBadge';
import { formatDate } from '../../utils/crmConstants';
import { formatLabel } from '../../utils/educationConstants';

const ASSET_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '');

function resolveLogoUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path) || path.startsWith('blob:')) return path;
  return `${ASSET_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

function UniversityAvatar({ name, logo }) {
  const src = resolveLogoUrl(logo);
  const initials = (name || '?').slice(0, 2).toUpperCase();
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className="h-9 w-9 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-0.5"
        onError={(e) => { e.currentTarget.style.display = 'none'; }}
      />
    );
  }
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-brand-50 text-[11px] font-bold text-brand-700">
      {initials}
    </div>
  );
}

export default function UniversityTable({
  universities = [],
  onView,
  onEdit,
  onDelete,
  onAssignSpecializations,
  onAddApprovals,
  onAddFaqs,
  onAddCompanies,
}) {
  return (
    <>
      {/* ── Desktop table ── */}
      <div className="card hidden overflow-hidden p-0 lg:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3">University</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3 text-center">Courses</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Manage</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {universities.map((u) => (
              <tr key={u.uuid || u.id} className="border-b border-slate-100 hover:bg-slate-50">

                {/* University name + logo + code */}
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <UniversityAvatar name={u.name} logo={u.logo} />
                    <div className="min-w-0">
                      <button
                        type="button"
                        className="block truncate max-w-[220px] text-left font-semibold text-slate-900 hover:text-brand-600"
                        onClick={() => onView?.(u)}
                      >
                        {u.name || '—'}
                      </button>
                      <p className="text-xs text-slate-400">
                        {u.code ? <span className="font-mono">{u.code}</span> : null}
                        {u.code && u.grade ? ' · ' : ''}
                        {u.grade ? `Grade ${u.grade}` : ''}
                        {(u.code || u.grade) && u.world_rank ? ' · ' : ''}
                        {u.world_rank ? `Rank #${u.world_rank}` : ''}
                      </p>
                    </div>
                  </div>
                </td>

                {/* Type */}
                <td className="px-4 py-3">
                  <StatusBadge status={u.type} />
                </td>

                {/* Location */}
                <td className="px-4 py-3 text-slate-600 max-w-[160px] truncate">
                  {u.location || '—'}
                </td>

                {/* Course fees count */}
                <td className="px-4 py-3 text-center">
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    <BookOpen className="h-3 w-3" />
                    {u.total ?? 0}
                  </span>
                </td>

                {/* Status */}
                <td className="px-4 py-3">
                  <StatusBadge status={u.status} />
                </td>

                {/* Manage buttons */}
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      className="rounded border border-brand-200 bg-brand-50 px-2 py-1 text-[11px] font-medium text-brand-700 hover:bg-brand-100"
                      onClick={() => onAddApprovals?.(u)}
                    >
                      Approvals
                    </button>
                    <button
                      type="button"
                      className="rounded border border-brand-200 bg-brand-50 px-2 py-1 text-[11px] font-medium text-brand-700 hover:bg-brand-100"
                      onClick={() => onAddFaqs?.(u)}
                    >
                      FAQs
                    </button>
                    <button
                      type="button"
                      className="rounded border border-brand-200 bg-brand-50 px-2 py-1 text-[11px] font-medium text-brand-700 hover:bg-brand-100"
                      onClick={() => onAddCompanies?.(u)}
                    >
                      Companies
                    </button>
                    {onAssignSpecializations && (
                      <button
                        type="button"
                        className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                        onClick={() => onAssignSpecializations?.(u)}
                      >
                        Specs
                      </button>
                    )}
                  </div>
                </td>

                {/* Created */}
                <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                  {formatDate(u.createdAt)}
                </td>

                {/* Actions */}
                <td className="px-4 py-3">
                  <div className="flex justify-end">
                    <ActionMenu
                      items={[
                        { label: 'View details', icon: <Eye className="h-4 w-4" />, onClick: () => onView?.(u) },
                        { label: 'Edit', icon: <Pencil className="h-4 w-4" />, onClick: () => onEdit?.(u) },
                        { label: 'Delete', icon: <Trash2 className="h-4 w-4" />, danger: true, onClick: () => onDelete?.(u) },
                      ]}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Mobile cards ── */}
      <div className="space-y-3 lg:hidden">
        {universities.map((u) => (
          <div key={u.uuid || u.id} className="card space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <UniversityAvatar name={u.name} logo={u.logo} />
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{u.name || '—'}</p>
                  <p className="text-xs text-slate-500">
                    {u.code ? <span className="font-mono">{u.code}</span> : null}
                    {u.code && u.type ? ' · ' : ''}
                    {formatLabel(u.type)}
                  </p>
                </div>
              </div>
              <StatusBadge status={u.status} />
            </div>

            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>{u.location || 'No location'}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                <BookOpen className="h-3 w-3" />
                {u.total ?? 0} courses
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                className="rounded-lg border border-brand-200 bg-brand-50 py-2 text-xs font-medium text-brand-700 hover:bg-brand-100"
                onClick={() => onAddApprovals?.(u)}
              >
                Approvals
              </button>
              <button
                type="button"
                className="rounded-lg border border-brand-200 bg-brand-50 py-2 text-xs font-medium text-brand-700 hover:bg-brand-100"
                onClick={() => onAddFaqs?.(u)}
              >
                FAQs
              </button>
              <button
                type="button"
                className="rounded-lg border border-brand-200 bg-brand-50 py-2 text-xs font-medium text-brand-700 hover:bg-brand-100"
                onClick={() => onAddCompanies?.(u)}
              >
                Companies
              </button>
            </div>

            {onAssignSpecializations && (
              <button
                type="button"
                className="btn-secondary w-full text-sm"
                onClick={() => onAssignSpecializations?.(u)}
              >
                Assign Specializations
              </button>
            )}

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Created {formatDate(u.createdAt)}</span>
              <ActionMenu
                items={[
                  { label: 'View details', icon: <Eye className="h-4 w-4" />, onClick: () => onView?.(u) },
                  { label: 'Edit', icon: <Pencil className="h-4 w-4" />, onClick: () => onEdit?.(u) },
                  { label: 'Delete', danger: true, icon: <Trash2 className="h-4 w-4" />, onClick: () => onDelete?.(u) },
                ]}
              />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
