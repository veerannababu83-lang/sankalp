import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected error occurred.' };
  }

  override componentDidCatch(error: Error) {
    console.error('Application error boundary caught:', error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F8F9] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E1E6EB] rounded-xl p-8">
            <h1 className="font-display text-2xl font-semibold text-[#16202A]">
              Something interrupted Sankalpa
            </h1>
            <p className="mt-3 text-sm text-[#4B5B6B] leading-relaxed">
              Your saved cloud records are safe. Reload the page to restore your workspace.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F5E56] hover:bg-[#0A4640] rounded-lg transition-colors"
            >
              Reload workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
