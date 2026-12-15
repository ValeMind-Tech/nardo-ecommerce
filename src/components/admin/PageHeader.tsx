export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-[25px] font-bold leading-tight tracking-tight text-mk-ink sm:text-[30px]">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-[14px] leading-5 text-mk-soft">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
