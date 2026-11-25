import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import CourseContentTablesEditor, { mapApiTablesToEditor } from './courseWizard/CourseContentTablesEditor';
import { courseFeeContentTableService, specializationService } from '../../services/educationService';

const periodTable = (title, sortOrder, columnName, labels) => {
  const columns = [columnName, 'Amount'];
  return {
    clientId: crypto.randomUUID(),
    persisted: false,
    title,
    sortOrder,
    columns,
    rows: labels.map((label, index) => ({
      clientId: crypto.randomUUID(),
      persisted: false,
      sortOrder: index,
      cells: { [columnName]: label, Amount: '' },
    })),
  };
};

/** Duration is stored in years: 2 years → 4 semester rows and 2 year rows. */
export const buildDurationFeeTables = (duration) => {
  const years = Math.max(0, Math.round(Number(duration) || 0));
  if (!years) return [];

  return [
    periodTable(
      'Semester Fees',
      0,
      'Semester',
      Array.from({ length: years * 2 }, (_, index) => `sem ${index + 1}`),
    ),
    periodTable(
      'Yearly Fees',
      1,
      'Year',
      Array.from({ length: years }, (_, index) => `year ${index + 1}`),
    ),
  ];
};

export default function CourseFeesTablesEditor({ fee, onSaved, onCancel }) {
  const courseFeesUuid = fee?.uuid || fee?.id || '';
  const [tables, setTables] = useState([]);
  const [removedTableIds, setRemovedTableIds] = useState([]);
  const [removedRowIdsByTable, setRemovedRowIdsByTable] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [durationYears, setDurationYears] = useState(null);

  useEffect(() => {
    if (!courseFeesUuid) {
      setLoading(false);
      setLoadError('This fee has no id yet. Save the fee structure first.');
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError('');
    setRemovedTableIds([]);
    setRemovedRowIdsByTable({});

    Promise.all([
      courseFeeContentTableService.getByCourseFee(courseFeesUuid),
      fee?.specializationId
        ? specializationService.getById(fee.specializationId).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([rows, specializationRes]) => {
        if (cancelled) return;
        const duration = Number(specializationRes?.data?.specialization?.duration) || 0;
        setDurationYears(duration || null);
        const saved = mapApiTablesToEditor(rows);
        setTables(saved.length ? saved : buildDurationFeeTables(duration));
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err?.response?.data?.message || err?.message || 'Failed to load fee tables');
        setTables([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [courseFeesUuid, fee?.specializationId]);

  const handleTablesChange = (next) => {
    const nextIds = new Set(next.map((table) => table.clientId));
    const nextRemovedTables = [];
    const nextRemovedRows = {};

    tables.forEach((table) => {
      if (!table.persisted) return;
      const updated = next.find((item) => item.clientId === table.clientId);
      if (!updated) {
        if (!nextIds.has(table.clientId)) nextRemovedTables.push(table.clientId);
        return;
      }
      const keptRowIds = new Set((updated.rows || []).map((row) => row.clientId));
      const gone = (table.rows || [])
        .filter((row) => row.persisted && !keptRowIds.has(row.clientId))
        .map((row) => row.clientId);
      if (gone.length) nextRemovedRows[table.clientId] = gone;
    });

    if (nextRemovedTables.length) {
      setRemovedTableIds((prev) => [...new Set([...prev, ...nextRemovedTables])]);
    }
    if (Object.keys(nextRemovedRows).length) {
      setRemovedRowIdsByTable((prev) => {
        const merged = { ...prev };
        Object.entries(nextRemovedRows).forEach(([tableId, rowIds]) => {
          merged[tableId] = [...new Set([...(merged[tableId] || []), ...rowIds])];
        });
        return merged;
      });
    }
    setTables(next);
  };

  const handleSave = async () => {
    if (!courseFeesUuid) return;
    setSaving(true);
    try {
      await courseFeeContentTableService.sync(courseFeesUuid, tables, {
        removedTableIds,
        removedRowIdsByTable,
      });
      const rows = await courseFeeContentTableService.getByCourseFee(courseFeesUuid);
      setTables(mapApiTablesToEditor(rows));
      setRemovedTableIds([]);
      setRemovedRowIdsByTable({});
      toast.success('Course fee tables saved');
      onSaved?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to save fee tables');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">
        {fee?.courseName || 'Course'}
        {fee?.specializationName ? ` · ${fee.specializationName}` : ''}
        {fee?.sessionName ? ` · ${fee.sessionName}` : ''}
        {durationYears ? ` · ${durationYears} year${durationYears === 1 ? '' : 's'}` : ''}
      </p>

      {loading ? (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading fee tables…
        </p>
      ) : (
        <CourseContentTablesEditor
          mode="tables"
          value={tables}
          onChange={handleTablesChange}
        />
      )}

      {loadError ? <p className="text-xs text-red-600">{loadError}</p> : null}

      <div className="flex justify-end gap-3">
        {onCancel && (
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
        <button
          type="button"
          className="btn-primary"
          onClick={handleSave}
          disabled={saving || loading || !courseFeesUuid}
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {saving ? 'Saving...' : 'Update fee tables'}
        </button>
      </div>
    </div>
  );
}
