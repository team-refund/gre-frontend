export default function CaseRunErrorNotice({ children }) {
  return (
    <div role="alert" className="mx-auto flex max-w-lg flex-col items-center gap-2 rounded-lg
      border border-red-200 bg-red-50 px-4 py-4 text-center text-sm leading-6 text-red-800">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0"
        fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"
        strokeLinejoin="round">
        <path d="m10.3 4.8-7.2 12.5A1.8 1.8 0 0 0 4.7 20h14.6a1.8 1.8 0 0 0 1.6-2.7L13.7 4.8a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9v4m0 3h.01" />
      </svg>
      <p className="wrap-anywhere font-semibold">{children}</p>
    </div>
  );
}
