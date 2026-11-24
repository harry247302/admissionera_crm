import StatusBadge from './StatusBadge';
import { formatLabel, formatMoney } from '../../utils/educationConstants';

export default function FeeBreakdown({ structure, compact = false }) {
  if (!structure) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500">
        No fee structure has been configured for this course yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">{structure.courseName} · {structure.universityName}</p>
            <div className="mt-1 flex items-center gap-2">
              <StatusBadge status={structure.feeType} />
              <StatusBadge status={structure.status} />
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wide text-slate-500">Amount</p>
            <p className="text-2xl font-bold text-slate-900">{formatMoney(structure.amount ?? structure.totalFee, structure.currency)}</p>
          </div>
        </div>
      )}

      <dl className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 px-4 py-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Specialization</dt>
          <dd className="font-medium text-slate-800">{structure.specializationName || '—'}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Session</dt>
          <dd className="font-medium text-slate-800">{structure.sessionName || '—'}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Fee type</dt>
          <dd className="font-medium text-slate-800">{formatLabel(structure.feeType)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Amount</dt>
          <dd className="font-medium text-slate-800">{formatMoney(structure.amount ?? structure.totalFee, structure.currency)}</dd>
        </div>
      </dl>

      {compact && (
        <p className="text-right text-sm text-slate-500">
          {formatLabel(structure.feeType)} · {structure.currency || 'INR'}
        </p>
      )}
    </div>
  );
}
