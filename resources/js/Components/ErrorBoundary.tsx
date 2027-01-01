import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 bg-rose-50 text-rose-950 border border-rose-200 rounded-3xl m-6 text-right" dir="rtl">
          <h2 className="text-xl font-bold mb-4 text-rose-700">حدث خطأ غير متوقع أثناء تشغيل الصفحة:</h2>
          <p className="text-sm text-rose-600 mb-4">يرجى تصوير هذه الشاشة ومشاركتها مع المطورين لحل المشكلة.</p>
          <pre className="bg-white p-4 rounded-xl border border-rose-200 text-xs font-mono overflow-auto text-left whitespace-pre-wrap" dir="ltr">
            {this.state.error?.stack || this.state.error?.message || String(this.state.error)}
          </pre>
          <button 
            onClick={() => window.location.reload()} 
            className="mt-6 bg-rose-600 hover:bg-rose-700 text-white px-6 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm"
          >
            إعادة تحميل الصفحة
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
