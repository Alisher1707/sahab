import { cn } from '@/utils/cn';

/** Label + maydon + xato matni. Label prod'dagi `sh-flabel` uslubida. */
export function FormField({ label, htmlFor, error, className, children }) {
  return (
    <div className={cn('flex w-full flex-col', className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="mb-1 block text-[12.5px] leading-4 font-[550] text-primary"
        >
          {label}
        </label>
      )}
      {children}
      {error && (
        <span role="alert" className="mt-1 text-[13px] leading-[18px] text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
