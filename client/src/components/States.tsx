import type { ReactNode } from 'react';

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 p-10 text-slate-600">
      <span
        aria-hidden="true"
        className="size-5 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent"
      />
      {label}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
      <p className="font-semibold text-red-800">Something went wrong</p>
      <p className="mt-1 text-red-700">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn btn-primary mt-4">
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  page = false,
}: {
  title: string;
  children?: ReactNode;
  /** True when this is the whole page (e.g. 404), so the title is the page's h1. */
  page?: boolean;
}) {
  return (
    <div className="rounded-3xl bg-white p-8 text-center shadow-sm sm:p-12">
      <p aria-hidden="true" className="mb-3 text-5xl">
        🌙
      </p>
      {page ? (
        <h1 className="text-3xl">{title}</h1>
      ) : (
        <p className="font-display text-xl font-semibold">{title}</p>
      )}
      {children && <div className="mt-2 text-slate-600">{children}</div>}
    </div>
  );
}
