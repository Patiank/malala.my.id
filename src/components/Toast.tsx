import React from 'react';
import { Check } from 'lucide-react';
import { ToastNotice } from '../types';

interface ToastProps {
  toasts: ToastNotice[];
  onDismiss: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  return (
    <div 
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="fixed top-6 right-6 z-50 flex flex-col space-y-2 pointer-events-none max-w-sm"
    >
      <div className="contents">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
        ))}
      </div>
    </div>
  );
};

const ToastItem: React.FC<{ toast: ToastNotice; onDismiss: (id: string) => void }> = ({ toast, onDismiss }) => {
  React.useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, 4000);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  return (
    <div
      className="bg-black/95 text-white px-4 py-3 rounded-lg shadow-2xl flex items-center justify-between gap-3 pointer-events-auto border border-gray-800 backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-200"
    >
      <div className="flex items-center space-x-3 min-w-0">
        <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0">
          <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
        </div>
        <p className="font-jakarta font-medium text-xs tracking-wide text-gray-100 break-words">
          {toast.message}
        </p>
      </div>
      <button
        onClick={() => onDismiss(toast.id)}
        className="text-gray-400 hover:text-white p-1 rounded transition-colors shrink-0 cursor-pointer"
        aria-label="Tutup notifikasi"
      >
        <span className="text-xs">&times;</span>
      </button>
    </div>
  );
};
