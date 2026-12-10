import { forwardRef, useId } from 'react';

const Input = forwardRef(function Input(
  { label, error, hint, className = '', id, rightSlot, leftIcon: LeftIcon, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id || autoId;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-gray-700">
          {label}
        </label>
      )}
      <div className="relative">
        {LeftIcon && <LeftIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />}
        <input
          ref={ref}
          id={inputId}
          className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none transition placeholder:text-gray-400
            focus:ring-4 ${LeftIcon ? 'pl-9' : ''} ${rightSlot ? 'pr-11' : ''}
            ${error ? 'border-red-400 focus:ring-red-100' : 'border-gray-300 focus:border-brand focus:ring-brand/10'}`}
          aria-invalid={!!error}
          aria-describedby={error || hint ? `${inputId}-msg` : undefined}
          {...props}
        />
        {rightSlot && <div className="absolute inset-y-0 right-0 flex items-center pr-2">{rightSlot}</div>}
      </div>
      {error ? (
        <p id={`${inputId}-msg`} className="mt-1.5 text-xs text-red-600">{error}</p>
      ) : (
        hint && <p id={`${inputId}-msg`} className="mt-1.5 text-xs text-gray-500">{hint}</p>
      )}
    </div>
  );
});

export default Input;
