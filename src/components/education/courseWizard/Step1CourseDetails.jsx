import FormField from '../FormField';
import {
  ATTENDANCE_MODES,
  COURSE_DEPARTMENTS,
  COURSE_LEVELS,
  CURRENCIES,
  ENTITY_STATUSES,
  STUDY_MODES,
  formatLabel,
} from '../../../utils/educationConstants';

export default function Step1CourseDetails({
  register,
  errors,
}) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-semibold text-slate-900">Course Details</h3>
        <p className="mt-1 text-sm text-slate-500">Basic information for this course.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Course Name *" error={errors.name?.message}>
          <input
            className="input"
            placeholder="e.g. Master of Business Administration"
            {...register('name', { required: 'Course name is required' })}
          />
        </FormField>

        <FormField label="Duration *" error={errors.duration?.message}>
          <input
            className="input"
            placeholder="e.g. 2 years"
            {...register('duration', { required: 'Duration is required' })}
          />
        </FormField>
        <FormField label="Short Name *" error={errors.code?.message}>
          <input
            className="input uppercase"
            placeholder="e.g. MBA"
            {...register('code', { required: 'Course code is required' })}
          />
        </FormField>
        <FormField label="Degree">
          <input className="input" placeholder="e.g. MBA" {...register('degree')} />
        </FormField>
        <FormField label="Course Level *" error={errors.level?.message}>
          <select className="input" {...register('level', { required: 'Course level is required' })}>
            <option value="">Select level</option>
            {COURSE_LEVELS.map((level) => (
              <option key={level} value={level}>{formatLabel(level)}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Department">
          <select className="input" {...register('department')}>
            <option value="">All Course Categories</option>
            {COURSE_DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Study Mode">
          <select className="input" {...register('studyMode')}>
            <option value="">Select study mode</option>
            {STUDY_MODES.map((mode) => (
              <option key={mode} value={mode}>{formatLabel(mode)}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Attendance Mode">
          <select className="input" {...register('attendanceMode')}>
            <option value="">Select attendance</option>
            {ATTENDANCE_MODES.map((mode) => (
              <option key={mode} value={mode}>{formatLabel(mode)}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Language">
          <input className="input" placeholder="e.g. English" {...register('language')} />
        </FormField>
        <FormField label="Currency">
          <select className="input" {...register('currency')}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Status">
          <select className="input" {...register('status')}>
            {ENTITY_STATUSES.map((s) => (
              <option key={s} value={s}>{formatLabel(s)}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Rating (out of 10)" error={errors.rating?.message}>
          <input
            className="input"
            type="number"
            step="0.1"
            min="0"
            max="10"
            placeholder="e.g. 8.5"
            {...register('rating', {
              min: { value: 0, message: 'Rating cannot be negative' },
              max: { value: 10, message: 'Rating cannot exceed 10' },
              validate: (v) => v === '' || v == null || (!isNaN(Number(v))) || 'Rating must be a number',
            })}
          />
        </FormField>
      </div>
    </div>
  );
}
