export function PageHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <header className="flex items-end justify-between gap-3 pb-3 pt-2 sm:pt-4">
      <div className="min-w-0">
        <h1 className="font-display text-[2rem] font-semibold leading-none tracking-tight text-ink sm:text-[2.4rem]">
          {title}
        </h1>
        {subtitle && <p className="mt-1.5 truncate text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}
