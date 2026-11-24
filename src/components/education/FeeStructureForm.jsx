import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import FormField from './FormField';
import UniversitySelect from './UniversitySelect';
import CourseSelect from './CourseSelect';
import CourseContentTablesEditor, {
  emptyContentTables,
  mapApiTablesToEditor,
} from './courseWizard/CourseContentTablesEditor';
import { CURRENCIES, FEE_TYPES, formatMoney } from '../../utils/educationConstants';
import {
  academicCourseFeeService,
  courseContentTableService,
  sessionService,
  specializationService,
} from '../../services/educationService';

export default function FeeStructureForm({
  defaultValues,
  universities = [],
  courses = [],
  onUniversityChange,
  onSubmit,
  loading,
  onCancel,
}) {
  const existingUuid = defaultValues?.uuid || defaultValues?.items?.[0]?.uuid || '';
  const [universityId, setUniversityId] = useState(
    defaultValues?.universityUuid || defaultValues?.universityId || ''
  );
  const [courseId, setCourseId] = useState(defaultValues?.courseId || '');
  const [specializationId, setSpecializationId] = useState(defaultValues?.specializationId || '');
  const [sessionId, setSessionId] = useState(defaultValues?.sessionId || '');
  const [currency, setCurrency] = useState(defaultValues?.currency || 'INR');
  const [feeType, setFeeType] = useState(defaultValues?.feeType || 'SEMESTER');
  const [amount, setAmount] = useState(
    defaultValues?.amount
    ?? defaultValues?.totalFee
    ?? defaultValues?.items?.[0]?.amount
    ?? ''
  );
  const [catalogSpecializations, setCatalogSpecializations] = useState([]);
  const [contentTables, setContentTables] = useState(emptyContentTables);
  const [sessions, setSessions] = useState([]);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const selectedUniversity = useMemo(
    () => universities.find((u) => String(u.id) === String(universityId) || String(u.uuid) === String(universityId)),
    [universities, universityId]
  );

  const selectedCourse = useMemo(
    () => courses.find((c) => String(c.id) === String(courseId) || String(c.uuid) === String(courseId)),
    [courses, courseId]
  );

  const courseSpecializations = selectedCourse?.specializations || [];
  const specializations = useMemo(() => {
    if (courseSpecializations.length) return courseSpecializations;
    return catalogSpecializations;
  }, [courseSpecializations, catalogSpecializations]);

  const isEditing = Boolean(existingUuid);

  useEffect(() => {
    onUniversityChange?.(universityId);
  }, [universityId, onUniversityChange]);

  useEffect(() => {
    const courseRef = selectedCourse?.uuid || selectedCourse?.id || courseId;
    if (!courseRef) {
      setContentTables(emptyContentTables());
      return undefined;
    }

    let active = true;
    courseContentTableService.getByCourse(courseRef)
      .then((res) => {
        if (!active) return;
        const rows = res.data || [];
        setContentTables(rows.length ? mapApiTablesToEditor(rows) : emptyContentTables());
      })
      .catch(() => {
        if (active) setContentTables(emptyContentTables());
      });

    return () => { active = false; };
  }, [courseId, selectedCourse]);

  useEffect(() => {
    let active = true;
    specializationService.getAll({ limit: 500 })
      .then((res) => {
        if (!active) return;
        setCatalogSpecializations(res.data?.specializations || []);
      })
      .catch(() => {
        if (active) setCatalogSpecializations([]);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    sessionService.getAll()
      .then((res) => {
        if (!active) return;
        setSessions(res.data?.sessions || []);
      })
      .catch(() => {
        if (active) setSessions([]);
      });
    return () => { active = false; };
  }, []);

  const handleUniversityChange = (val) => {
    setUniversityId(val);
    setCourseId('');
    setSpecializationId('');
  };

  const handleCourseChange = (val) => {
    setCourseId(val);
    setSpecializationId('');
  };

  const validate = () => {
    const next = {};
    if (!universityId) next.universityId = 'Select a university';
    if (!courseId) next.courseId = 'Select a course';
    if (!specializationId) next.specializationId = 'Select a specialization';
    if (!sessionId) next.sessionId = 'Select a session';
    if (!feeType) next.feeType = 'Select a fee type';
    if (!(Number(amount) > 0)) next.amount = 'Amount is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const universityRef = selectedUniversity?.uuid || selectedUniversity?.id || universityId;
    const courseRef = selectedCourse?.uuid || selectedCourse?.id || courseId;

    const payload = {
      universityId: universityRef,
      courseId: courseRef,
      specializationId,
      sessionId,
      feeType,
      currency,
      amount: Number(amount),
    };

    setSaving(true);
    try {
      const saved = isEditing
        ? await academicCourseFeeService.update(existingUuid, payload)
        : await academicCourseFeeService.create(payload);

      const tablesToSave = contentTables.filter((table) => {
        const hasCells = table.rows?.some((row) =>
          Object.values(row.cells || {}).some((cell) => String(cell || '').trim())
        );
        return hasCells || String(table.title || '').trim();
      });
      if (tablesToSave.length) {
        await courseContentTableService.saveMany(courseRef, contentTables);
      }

      toast.success(isEditing ? 'Course fee updated' : 'Course fee saved');
      onSubmit?.({
        ...payload,
        uuid: saved?.uuid || existingUuid,
        id: saved?.uuid || existingUuid,
      });
    } catch (err) {
      const message = err?.response?.data?.message || err?.message || 'Failed to save course fee';
      toast.error(message);
      setErrors((prev) => ({ ...prev, form: message }));
    } finally {
      setSaving(false);
    }
  };

  const busy = loading || saving;
  const currencySymbol = formatMoney(0, currency).replace(/[\d.,]/g, '');

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="University *" error={errors.universityId}>
          <UniversitySelect
            universities={universities}
            value={universityId}
            onChange={handleUniversityChange}
            error={Boolean(errors.universityId)}
            disabled={isEditing}
          />
        </FormField>
        <FormField label="Course *" error={errors.courseId}>
          <CourseSelect
            courses={courses}
            universityId={universityId}
            value={courseId}
            onChange={handleCourseChange}
            error={Boolean(errors.courseId)}
            disabled={isEditing}
            includeUnlinked
          />
        </FormField>
        <FormField
          label="Specialization *"
          error={errors.specializationId}
          hint={
            courseId && !specializations.length
              ? 'No specializations available yet — create one first'
              : (!courseSpecializations.length && catalogSpecializations.length
                ? 'Showing catalog specializations (none linked to this course yet)'
                : undefined)
          }
        >
          <select
            className="input"
            value={specializationId}
            onChange={(e) => setSpecializationId(e.target.value)}
            disabled={isEditing || !specializations.length}
          >
            <option value="">
              {specializations.length ? 'Select specialization' : 'No specializations available'}
            </option>
            {specializations.map((s) => (
              <option key={s.uuid || s.id} value={s.uuid || s.id}>
                {s.name}{s.code ? ` (${s.code})` : ''}
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          label="Session *"
          error={errors.sessionId}
          hint={!sessions.length ? 'No sessions yet — create one under Education → Sessions' : undefined}
        >
          <select
            className="input"
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value)}
            disabled={!sessions.length}
          >
            <option value="">
              {sessions.length ? 'Select session' : 'No sessions available'}
            </option>
            {sessions.map((session) => (
              <option key={session.id} value={session.id}>
                {session.name}
                {session.start_date || session.expiry_date
                  ? ` (${[
                      session.start_date ? new Date(session.start_date).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : null,
                      session.expiry_date ? new Date(session.expiry_date).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : null,
                    ].filter(Boolean).join(' – ')})`
                  : ''}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Currency">
          <select className="input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </FormField>
        <FormField label="Amount *" error={errors.amount}>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{currencySymbol}</span>
            <input
              type="number"
              min="1"
              step="1"
              className="input pl-7"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        </FormField>
        {/* <FormField label="Fee Type *" error={errors.feeType}>
          <div className="grid grid-cols-3 gap-2">
            {FEE_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                onClick={() => setFeeType(type.value)}
                className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                  feeType === type.value
                    ? 'border-brand-600 bg-brand-50 text-brand-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </FormField> */}
      </div>

      <CourseContentTablesEditor
        mode="tables"
        value={contentTables}
        onChange={setContentTables}
      />

      {errors.form && <p className="text-xs text-red-600">{errors.form}</p>}

      <div className="flex justify-end gap-3">
        {onCancel && (
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {busy ? 'Saving...' : isEditing ? 'Update fee' : 'Save fee'}
        </button>
      </div>
    </form>
  );
}
