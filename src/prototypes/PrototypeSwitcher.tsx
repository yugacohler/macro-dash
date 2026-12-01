import { PROTOTYPES, type PrototypeId } from "./selectPrototype";

export function PrototypeSwitcher({ current }: { current: PrototypeId }) {
  return (
    <nav
      aria-label="Prototypes"
      className="flex shrink-0 border border-white/15 font-mono text-[10px] tracking-[0.14em]"
    >
      {PROTOTYPES.map((option) => {
        const active = option.id === current;
        return (
          <a
            key={option.id}
            href={option.href}
            aria-label={option.label}
            aria-current={active ? "page" : undefined}
            onClick={(event) => {
              if (active) event.preventDefault();
            }}
            className={`whitespace-nowrap px-2 py-1 uppercase sm:px-2.5 ${
              active ? "bg-[#f4f0e6] text-[#090B10]" : "text-[#a39e93] hover:text-[#f4f0e6]"
            }`}
          >
            <span className="sm:hidden">{option.id === "landscape" ? "Landscape" : "Current"}</span>
            <span className="hidden sm:inline">{option.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
