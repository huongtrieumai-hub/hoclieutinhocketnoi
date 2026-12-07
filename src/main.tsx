import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('[AppErrorBoundary] Caught rendering error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md w-full bg-white rounded-3xl border-2 border-sky-200 shadow-xl p-8 text-center space-y-4">
            <div className="text-5xl">🤖</div>
            <h1 className="text-xl font-black text-slate-800">
              Hệ thống đang làm mới dữ liệu học liệu
            </h1>
            <p className="text-sm text-slate-600 font-semibold leading-relaxed">
              Đã xảy ra một lỗi nhỏ khi hiển thị giao diện. Em hãy bấm nút bên dưới để tải lại trang và tiếp tục học nhé!
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-500 text-white rounded-2xl font-black text-sm shadow-md hover:brightness-110 transition cursor-pointer"
            >
              Tải Lại Trang Học Liệu
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
