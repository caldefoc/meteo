
import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  error: Error | null;
}

class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Meteo crashed:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-6 p-8 text-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50">
          <div className="p-8 bg-red-50 dark:bg-red-900/20 rounded-[2.5rem] text-red-600 dark:text-red-400">
            <AlertCircle size={64} />
          </div>
          <h1 className="text-2xl font-black">Something went wrong</h1>
          <p className="text-slate-500 dark:text-slate-400 max-w-md font-medium leading-relaxed">
            The app hit an unexpected error. Reloading usually fixes it; your settings are kept.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="flex items-center gap-2 px-8 py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 active:scale-95 transition-all shadow-xl"
          >
            <RefreshCw size={20} />
            Reload
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
