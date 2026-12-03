/**
 * Komponen FormField dan helper pemetaan error validasi per kolom (HTTP 422 backend).
 */

export function getFieldError(errors, fieldName) {
  if (!errors || !fieldName) return '';
  const value = errors[fieldName];
  if (Array.isArray(value)) return value[0] || '';
  return typeof value === 'string' ? value : '';
}

export function inputClassName(hasError, extra = '') {
  const base =
    'block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 transition focus:outline-none focus:ring-2';
  const state = hasError
    ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
    : 'border-slate-300 focus:border-emerald-600 focus:ring-emerald-600/20';
  return `${base} ${state} ${extra}`.trim();
}

export function FormField({
  label,
  htmlFor,
  required = false,
  error,
  hint,
  children,
  className = '',
}) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-rose-600">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1 text-xs text-rose-600" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  );
}

export function TextInput({ id, name, error, className = '', ...props }) {
  return (
    <input
      id={id || name}
      name={name}
      aria-invalid={Boolean(error)}
      className={inputClassName(Boolean(error), className)}
      {...props}
    />
  );
}

export function SelectInput({ id, name, error, className = '', children, ...props }) {
  return (
    <select
      id={id || name}
      name={name}
      aria-invalid={Boolean(error)}
      className={inputClassName(Boolean(error), className)}
      {...props}
    >
      {children}
    </select>
  );
}

export function TextareaInput({ id, name, error, className = '', ...props }) {
  return (
    <textarea
      id={id || name}
      name={name}
      aria-invalid={Boolean(error)}
      className={inputClassName(Boolean(error), className)}
      {...props}
    />
  );
}
