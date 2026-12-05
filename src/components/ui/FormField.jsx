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
    'block w-full rounded-xl border bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1C2622] placeholder:text-[#52615B]/55 transition-[border-color,box-shadow,background-color] duration-200 focus:bg-white focus:outline-none focus:ring-2';
  const state = hasError
    ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-500/20'
    : 'border-[#C4A46A]/45 focus:border-[#1B5140] focus:ring-[#1B5140]/18';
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
        <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-[#1C2622]">
          {label}
          {required && <span className="ml-0.5 text-rose-700">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1 text-xs font-medium text-rose-700" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-[#52615B]">{hint}</p>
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
