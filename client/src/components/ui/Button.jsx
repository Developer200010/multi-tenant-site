import Loader from './Loader';

const variants = {
  primary: 'bg-brand text-white hover:bg-brand-dark shadow-sm',
  accent: 'bg-brand-accent text-white hover:brightness-95 shadow-sm',
  secondary: 'bg-white text-ink border border-gray-300 hover:border-gray-400 hover:bg-gray-50',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  ghost: 'text-gray-700 hover:bg-gray-100',
  light: 'bg-white text-brand hover:bg-brand-light',
};

const sizes = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-6 py-3.5 text-base',
};

export default function Button({
  as: Component = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  ...props
}) {
  const isButton = Component === 'button';
  return (
    <Component
      {...(isButton && { disabled: disabled || loading })}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition
        active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && <Loader size="sm" />}
      {children}
    </Component>
  );
}
