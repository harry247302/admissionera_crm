import { useEffect, useMemo, useState } from 'react';
import {
  Check, Loader2, Plus, Save, Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import FormField from './FormField';
import UniversitySelect from './UniversitySelect';
import CourseSelect from './CourseSelect';
import {
  CURRENCIES,
  ENTITY_STATUSES,
  FEE_TYPES,
  calcItemTotal,
  calcStructureTotal,
  emptyFeeItem,
  formatLabel,
  formatMoney,
} from '../../utils/educationConstants';
import {
  academicCourseFeeService,
  sessionService,
  specializationService,
} from '../../services/educationService';

const periodLabelFor = (type, number) => {
  if (type === 'YEAR') return `Year ${number}`;
  if (type === 'ONE_TIME') return 'One-time payment';
  return `Semester ${number}`;
};

const periodNounFor = (type) => {
  if (type === 'YEAR') return 'Year';
  if (type === 'ONE_TIME') return 'Payment';
  return 'Semester';
};

function resolvePeriodAmount(item, { feeType, oneTimeFee, perYearFee, perSemesterFee }) {
  const explicit = Number(item?.amount ?? item?.tuitionFee);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  const breakdown = calcItemTotal(item);
  if (breakdown > 0) return breakdown;
  if (feeType === 'ONE_TIME') return Number(oneTimeFee) || 0;
  if (feeType === 'YEAR') return Number(perYearFee) || 0;
  return Number(perSemesterFee) || 0;
}

function CurrencyInput({ value, onChange, placeholder = '0', symbol = '₹', disabled }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{symbol}</span>
      <input
        type="number"
        min="0"
        step="1"
        className="input pl-7 disabled:bg-slate-50 disabled:text-slate-500"
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export default function FeeStructureForm({
  defaultValues,
  universities = [],
  courses = [],
  onUniversityChange,
  onSubmit,
  loading,
  onCancel,
}) {
  const [universityId, setUniversityId] = useState(
    defaultValues?.universityUuid || defaultValues?.universityId || ''
  );
  const [courseId, setCourseId] = useState(defaultValues?.courseId || '');
  const [specializationId, setSpecializationId] = useState(defaultValues?.specializationId || '');
  const [sessionId, setSessionId] = useState(defaultValues?.sessionId || '');
  const [currency, setCurrency] = useState(defaultValues?.currency || 'INR');
  const [feeType, setFeeType] = useState(defaultValues?.feeType || 'SEMESTER');
  const [status, setStatus] = useState(defaultValues?.status || 'ACTIVE');
  const [totalPeriods, setTotalPeriods] = useState(defaultValues?.totalPeriods || 3);
  const [perSemesterFee, setPerSemesterFee] = useState(defaultValues?.perSemesterFee ?? '');
  const [perYearFee, setPerYearFee] = useState(defaultValues?.perYearFee ?? '');
  const [oneTimeFee, setOneTimeFee] = useState(
    defaultValues?.oneTimeFee
    ?? defaultValues?.items?.[0]?.amount
    ?? defaultValues?.items?.[0]?.tuitionFee
    ?? ''
  );
  const [totalSem, setTotalSem] = useState(defaultValues?.totalSem ?? '');
  const [totalYears, setTotalYears] = useState(defaultValues?.totalYears ?? '');
  const [savingIndex, setSavingIndex] = useState(null);
  const [catalogSpecializations, setCatalogSpecializations] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [items, setItems] = useState(() => {
    if (defaultValues?.items?.length) return defaultValues.items.map((item) => ({ ...item }));
    const type = defaultValues?.feeType || 'SEMESTER';
    const periodType = type === 'YEAR' ? 'year' : type === 'ONE_TIME' ? 'one_time' : 'semester';
    return [emptyFeeItem(1, periodType)];
  });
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

  const periodNoun = periodNounFor(feeType);
  const isOneTime = feeType === 'ONE_TIME';
  const isYearly = feeType === 'YEAR';
  const isEditing = Boolean(defaultValues?.id);
  const savedItems = items.filter((item) => item.savedUuid);
  const hasSaved = savedItems.length > 0;
  // Lock identity only after the first create-save. Edit mode keeps fee fields editable.
  const lockIdentity = !isEditing && hasSaved;

  const feeAmountOptions = { feeType, oneTimeFee, perYearFee, perSemesterFee };
  const defaultPeriodAmount = () => resolvePeriodAmount({}, feeAmountOptions);
  const periodAmount = (index) => resolvePeriodAmount(items[index], feeAmountOptions);

  useEffect(() => {
    onUniversityChange?.(universityId);
  }, [universityId, onUniversityChange]);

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

  const currencySymbol = useMemo(
    () => formatMoney(0, currency).replace(/[\d.,]/g, ''),
    [currency]
  );

  const totals = useMemo(() => ({
    grand: calcStructureTotal(items),
    saved: calcStructureTotal(savedItems),
    rows: items.map((item) => calcItemTotal(item)),
  }), [items, savedItems]);

  const updateItem = (index, patch) => {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const removePeriod = async (index) => {
    const item = items[index];
    if (item?.savedUuid && typeof item.savedUuid === 'string') {
      setSavingIndex(index);
      try {
        await academicCourseFeeService.remove(item.savedUuid);
        toast.success(`${periodLabelFor(feeType, item.periodNumber)} deleted`);
      } catch (err) {
        toast.error(err?.response?.data?.message || err?.message || 'Failed to delete period');
        setSavingIndex(null);
        return;
      } finally {
        setSavingIndex(null);
      }
    }

    setItems((prev) => prev
      .filter((_, i) => i !== index)
      .map((row, i) => (row.savedUuid ? row : { ...row, periodNumber: i + 1 })));
  };

  const handleFeeTypeChange = (nextType) => {
    if (nextType === feeType) return;
    setFeeType(nextType);
    const periodType = nextType === 'YEAR' ? 'year' : nextType === 'ONE_TIME' ? 'one_time' : 'semester';
    if (nextType === 'ONE_TIME') {
      setTotalPeriods(1);
      setItems((prev) => {
        const first = prev[0] || emptyFeeItem(1, periodType);
        const amount = first.amount || first.tuitionFee || oneTimeFee;
        return [{
          ...first,
          periodNumber: 1,
          periodType,
          amount,
          tuitionFee: amount,
        }];
      });
      return;
    }

    setItems((prev) => {
      if (prev.length) {
        return prev.map((row, i) => ({
          ...row,
          periodType,
          periodNumber: Number(row.periodNumber) || i + 1,
        }));
      }
      const seed = nextType === 'YEAR' ? perYearFee : perSemesterFee;
      return [{ ...emptyFeeItem(1, periodType), amount: seed, tuitionFee: seed }];
    });

    if (nextType === 'YEAR') {
      const years = Number(totalYears) > 0 ? Number(totalYears) : Math.max(items.length, 1);
      setTotalPeriods(years);
      setTotalYears(years);
    } else {
      const sems = Number(totalSem) > 0 ? Number(totalSem) : Math.max(items.length, 1);
      setTotalPeriods(sems);
      setTotalSem(sems);
    }
  };

  const handleUniversityChange = (val) => {
    setUniversityId(val);
    setCourseId('');
    setSpecializationId('');
  };

  const handleCourseChange = (val) => {
    setCourseId(val);
    setSpecializationId('');
  };

  /** The API persists a single period per request, so a row is validated and
   *  posted on its own rather than as part of a whole-structure submit. */
  const validatePeriod = (index) => {
    const next = {};
    if (!universityId) next.universityId = 'Select a university';
    if (!courseId) next.courseId = 'Select a course';
    if (!specializationId) next.specializationId = 'Select a specialization';
    if (!sessionId) next.sessionId = 'Select a session';
    if (!feeType) next.feeType = 'Select a fee type';
    if (!isOneTime && !(Number(totalPeriods) > 0)) {
      next.totalPeriods = `Enter how many ${periodNoun.toLowerCase()}s this course has`;
    }
    if (periodAmount(index) <= 0) {
      next.items = `${periodLabelFor(feeType, items[index].periodNumber)} amount must be greater than zero`;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const savePeriod = async (index) => {
    if (!validatePeriod(index)) return false;

    const universityRef = selectedUniversity?.uuid || selectedUniversity?.id || universityId;
    const courseRef = selectedCourse?.uuid || selectedCourse?.id || courseId;

    if (!universityRef || !courseRef || !specializationId || !sessionId) {
      const message = 'University, course, specialization, and session are required';
      toast.error(message);
      setErrors((prev) => ({ ...prev, items: message }));
      return false;
    }

    const item = items[index];
    const amount = periodAmount(index);
    const periodsCount = isOneTime ? 1 : Number(totalPeriods);
    const payload = {
      universityId: universityRef,
      courseId: courseRef,
      specializationId,
      sessionId,
      feeType,
      totalPeriods: periodsCount,
      periodNumber: isOneTime ? 1 : item.periodNumber,
      periodLabel: periodLabelFor(feeType, isOneTime ? 1 : item.periodNumber),
      amount,
      one_time_fee: isOneTime ? amount : undefined,
      currency,
      perSemesterFee: isYearly ? perSemesterFee : (isOneTime ? '' : perSemesterFee),
      perYearFee: isYearly ? perYearFee : (isOneTime ? '' : perYearFee),
      totalSem: isOneTime ? '' : (totalSem || (feeType === 'SEMESTER' ? periodsCount : '')),
      totalYears: isOneTime ? '' : (totalYears || (isYearly ? periodsCount : '')),
    };

    setSavingIndex(index);
    try {
      if (item.savedUuid && typeof item.savedUuid === 'string') {
        await academicCourseFeeService.update(item.savedUuid, payload);
        updateItem(index, { amount, tuitionFee: amount, totalFee: amount });
        toast.success(`${periodLabelFor(feeType, item.periodNumber)} updated`);
      } else {
        const created = await academicCourseFeeService.create(payload);
        updateItem(index, {
          savedUuid: created?.uuid || true,
          amount,
          tuitionFee: amount,
          totalFee: amount,
        });
        toast.success(`${periodLabelFor(feeType, item.periodNumber)} saved`);
      }
      return true;
    } catch (err) {
      const message = err?.response?.data?.message
        || err?.message
        || `Failed to save ${periodNoun.toLowerCase()}`;
      toast.error(message);
      setErrors((prev) => ({ ...prev, items: message }));
      return false;
    } finally {
      setSavingIndex(null);
    }
  };

  /** Saves the current period first, then opens a fresh row for the next one. */
  const handleAddPeriod = async () => {
    if (isOneTime) return;
    const maxPeriods = Number(totalPeriods) || 0;
    if (maxPeriods && items.length >= maxPeriods) {
      toast.error(`This ${isYearly ? 'yearly' : 'semester'} structure already has ${maxPeriods} ${periodNoun.toLowerCase()}s`);
      return;
    }

    const lastIndex = items.length - 1;
    const ok = await savePeriod(lastIndex);
    if (!ok) return;

    const periodType = isYearly ? 'year' : 'semester';
    const nextAmount = defaultPeriodAmount();
    setItems((prev) => [
      ...prev,
      { ...emptyFeeItem(prev.length + 1, periodType), amount: nextAmount, tuitionFee: nextAmount },
    ]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isEditing) {
      for (let index = 0; index < items.length; index += 1) {
        const ok = await savePeriod(index);
        if (!ok) return;
      }
      onSubmit?.({
        universityId: selectedUniversity?.uuid || selectedUniversity?.id || universityId,
        courseId: selectedCourse?.uuid || selectedCourse?.id || courseId,
        specializationId,
        sessionId,
        feeType,
        currency,
        status,
        totalPeriods: Number(totalPeriods),
        perSemesterFee,
        perYearFee,
        totalSem,
        totalYears,
        items,
        created: items.filter((item) => item.savedUuid),
      });
      return;
    }

    const lastIndex = items.length - 1;

    if (!items[lastIndex].savedUuid && periodAmount(lastIndex) > 0) {
      const ok = await savePeriod(lastIndex);
      if (!ok) return;
    }

    if (!items.some((item) => item.savedUuid)) {
      setErrors((prev) => ({ ...prev, items: `Save at least one ${periodNoun.toLowerCase()} first` }));
      return;
    }

    onSubmit?.({
      universityId: selectedUniversity?.uuid || selectedUniversity?.id || universityId,
      courseId: selectedCourse?.uuid || selectedCourse?.id || courseId,
      specializationId,
      sessionId,
      feeType,
      currency,
      status,
      totalPeriods: Number(totalPeriods),
      perSemesterFee,
      perYearFee,
      totalSem,
      totalYears,
      items,
      created: items.filter((item) => item.savedUuid),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="University *" error={errors.universityId}>
          <UniversitySelect
            universities={universities}
            value={universityId}
            onChange={handleUniversityChange}
            error={Boolean(errors.universityId)}
            disabled={lockIdentity || isEditing}
          />
        </FormField>
        <FormField label="Course *" error={errors.courseId}>
          <CourseSelect
            courses={courses}
            universityId={universityId}
            value={courseId}
            onChange={handleCourseChange}
            error={Boolean(errors.courseId)}
            disabled={lockIdentity || isEditing}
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
            disabled={lockIdentity || isEditing || !specializations.length}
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
          hint={
            !sessions.length
              ? 'No sessions yet — create one under Education → Sessions'
              : undefined
          }
        >
          <select
            className="input"
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value)}
            disabled={lockIdentity || !sessions.length}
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
          <select
            className="input"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            disabled={lockIdentity}
          >
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </FormField>
        <FormField label="Fee Type *" error={errors.feeType}>
          <div className="grid grid-cols-3 gap-2">
            {FEE_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                onClick={() => handleFeeTypeChange(type.value)}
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
        </FormField>
        {isOneTime ? (
          <FormField
            label="One-time fee *"
            hint="Saved as amount / one_time_fee on the course fee row"
          >
            <CurrencyInput
              symbol={currencySymbol}
              value={oneTimeFee}
              onChange={(val) => {
                setOneTimeFee(val);
                updateItem(0, { amount: val, tuitionFee: val });
              }}
              placeholder="0"
            />
          </FormField>
        ) : (
          <>
            <FormField
              label={`Total ${periodNoun}s *`}
              error={errors.totalPeriods}
              hint={`How many ${periodNoun.toLowerCase()}s this course is billed over`}
            >
              <input
                type="number"
                min="1"
                className="input disabled:bg-slate-50"
                value={totalPeriods}
                onChange={(e) => {
                  const value = e.target.value;
                  setTotalPeriods(value);
                  if (isYearly) setTotalYears(value);
                  else setTotalSem(value);
                }}
              />
            </FormField>
            {isYearly ? (
              <FormField label="Per Year Fee" hint="Default amount used for each year row">
                <CurrencyInput
                  symbol={currencySymbol}
                  value={perYearFee}
                  onChange={setPerYearFee}
                  placeholder="0"
                />
              </FormField>
            ) : (
              <FormField label="Per Semester Fee" hint="Default amount used for each semester row">
                <CurrencyInput
                  symbol={currencySymbol}
                  value={perSemesterFee}
                  onChange={setPerSemesterFee}
                  placeholder="0"
                />
              </FormField>
            )}
            <FormField label={isYearly ? 'Total Years' : 'Total Semesters'}>
              <input
                type="number"
                min="0"
                className="input"
                value={isYearly ? totalYears : totalSem}
                onChange={(e) => {
                  const value = e.target.value;
                  if (isYearly) {
                    setTotalYears(value);
                    setTotalPeriods(value || totalPeriods);
                  } else {
                    setTotalSem(value);
                    setTotalPeriods(value || totalPeriods);
                  }
                }}
                placeholder={isYearly ? 'e.g. 3' : 'e.g. 6'}
              />
            </FormField>
          </>
        )}
        <FormField label="Status">
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            {ENTITY_STATUSES.map((s) => <option key={s} value={s}>{formatLabel(s)}</option>)}
          </select>
        </FormField>
      </div>

      <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">
        {isOneTime
          ? <>One-time fees stay editable after save. Change the amount and click <strong>Save</strong> to update the same row.</>
          : isYearly
            ? <>Each year is posted as its own row. Fill the amount and click <strong>Save &amp; Add {periodNoun}</strong>.</>
            : <>Semester amounts stay editable after save. Change a row and click <strong>Save</strong> to update it, or <strong>Save &amp; Add Semester</strong> for the next one.</>}
      </p>

      {!isOneTime && (
        <h3 className="text-sm font-semibold text-slate-800">{periodNoun}-wise amounts</h3>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-3 py-3">{isOneTime ? 'Payment' : periodNoun}</th>
              <th className="px-3 py-3">Amount</th>
              <th className="px-3 py-3 w-28 text-right">Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => {
              const isSaved = Boolean(item.savedUuid);
              const isSaving = savingIndex === index;
              const amountValue = item.amount ?? item.tuitionFee ?? '';

              return (
                <tr key={item.savedUuid || `period-${index}`} className={`border-t border-slate-100 ${isSaved ? 'bg-emerald-50/40' : ''}`}>
                  <td className="px-3 py-2 font-medium text-slate-800">
                    {periodLabelFor(feeType, item.periodNumber || index + 1)}
                  </td>
                  <td className="px-3 py-2">
                    <CurrencyInput
                      symbol={currencySymbol}
                      value={amountValue}
                      onChange={(v) => {
                        updateItem(index, { amount: v, tuitionFee: v });
                        if (isOneTime) setOneTimeFee(v);
                      }}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center justify-end gap-1">
                      {isSaved ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-emerald-700">
                          <Check className="h-3 w-3" /> Saved
                        </span>
                      ) : null}
                      <button
                        type="button"
                        className="rounded p-1 text-brand-600 hover:bg-brand-50 disabled:opacity-40"
                        onClick={() => savePeriod(index)}
                        disabled={isSaving}
                        aria-label={isSaved ? `Update ${periodNoun.toLowerCase()}` : `Save ${periodNoun.toLowerCase()}`}
                        title={isSaved ? `Update this ${periodNoun.toLowerCase()}` : `Save this ${periodNoun.toLowerCase()}`}
                      >
                        {isSaving
                          ? <Loader2 className="h-4 w-4 animate-spin" />
                          : <Save className="h-4 w-4" />}
                      </button>
                      {!isOneTime && (
                        <button
                          type="button"
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                          disabled={items.length <= 1 || isSaving}
                          onClick={() => removePeriod(index)}
                          aria-label="Remove period"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {errors.items && <p className="text-xs text-red-600">{errors.items}</p>}

      {!isOneTime && (
        <button
          type="button"
          className="btn-secondary"
          onClick={handleAddPeriod}
          disabled={savingIndex !== null}
        >
          {savingIndex !== null
            ? <Loader2 className="h-4 w-4 animate-spin" />
            : <Plus className="h-4 w-4" />}
          Save &amp; Add {periodNoun}
        </button>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Saved so far</p>
          <p className="text-2xl font-bold text-slate-900">{formatMoney(totals.saved, currency)}</p>
          <p className="text-xs text-slate-500">
            {isOneTime
              ? (hasSaved ? 'One-time fee saved' : 'Not saved yet')
              : `${savedItems.length} of ${totalPeriods || '—'} ${periodNoun.toLowerCase()}s saved`}
          </p>
        </div>
        <p className="text-xs text-slate-500">
          {isOneTime
            ? 'Posted as fee_structure_type = one_time with amount / one_time_fee.'
            : `Each ${periodNoun.toLowerCase()} is posted as fee_structure_type = ${isYearly ? 'yearly' : 'semester'} with its amount.`}
        </p>
      </div>

      <div className="flex justify-end gap-3">
        {onCancel && <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="btn-primary" disabled={loading || savingIndex !== null}>
          {(loading || savingIndex !== null) ? 'Saving...' : 'Done'}
        </button>
      </div>
    </form>
  );
}
