import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ChrystMaze] Uncaught render error:', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="flex h-[100dvh] w-full flex-col items-center justify-center bg-[#080c17] px-6 text-center text-slate-100">
        <div className="w-full max-w-sm space-y-5 rounded-2xl bg-slate-900/95 p-7 ring-1 ring-amber-500/40 shadow-2xl">
          <img
            src="/assets/chrystmaze_icon.jpg?v=2"
            alt="ChrystMaze"
            className="mx-auto h-16 w-16 rounded-2xl object-cover ring-2 ring-amber-400/70"
          />
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-amber-300">
              Une erreur est survenue
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              CHRYSTMAZE a rencontré un problème inattendu. Ta progression sauvegardée est conservée.
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleReload}
            className="w-full rounded-xl bg-amber-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
          >
            Relancer CHRYSTMAZE
          </button>
        </div>
      </main>
    );
  }
}
