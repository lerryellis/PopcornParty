export default function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 font-display uppercase tracking-[0.14em] text-xl leading-none">
      <svg width="20" height="24" viewBox="0 0 20 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
        <path d="M2.5 9.5 5 22.5h10l2.5-13z M7.6 9.5l.9 13 M12.4 9.5l-.9 13" />
        <path d="M2.5 9.5a3 3 0 0 1 1.6-5 3.4 3.4 0 0 1 6-1.6 3.3 3.3 0 0 1 5.6 1.9 2.9 2.9 0 0 1 1.8 4.7" stroke="var(--red)" />
      </svg>
      <span className="pt-1">Popcorn<span className="opacity-60">Party</span></span>
    </span>
  );
}
