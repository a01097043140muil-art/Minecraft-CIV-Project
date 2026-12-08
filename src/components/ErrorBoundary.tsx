import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || '예기치 않은 오류가 발생했습니다.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; path?: string };
        if (parsed.error) {
          friendly = `데이터 처리 중 권한 또는 연결 오류가 발생했습니다 (${parsed.path ?? 'Firestore'}).`;
        }
      } catch {
        // Keep original message
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#070B12] px-6 text-slate-100">
          <div className="w-full max-w-md border border-slate-800 bg-[#0E1522] p-6">
            <h2 className="text-lg font-semibold text-white">화면을 표시할 수 없습니다</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center justify-center bg-sky-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-500"
            >
              페이지 새로고침
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
