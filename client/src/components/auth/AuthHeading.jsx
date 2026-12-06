/** Auth karta sarlavhasi: katta Manrope sarlavha + izoh. */
export function AuthHeading({ title, subtitle }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h1 className="m-0 font-display text-[28px] leading-[1.15] font-bold tracking-[-0.01em] text-primary sm:text-[32px]">
        {title}
      </h1>
      {subtitle && <span className="text-[15px] leading-5 text-secondary">{subtitle}</span>}
    </div>
  );
}
