export function DatasetStatus({ message, className }: { message: string; className?: string }) {
  return (
    <div className="grid h-full place-items-center px-6 text-center" data-testid="dataset-status">
      <p
        className={`max-w-sm font-mono text-[11px] tracking-[0.14em] ${className ?? "text-[#a39e93]"}`}
      >
        {message}
      </p>
    </div>
  );
}
