import React, { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import { dismissToast, ToastItem, ToastVariant } from '../store/uiSlice';
import { AlertCircleIcon, CheckCircleIcon, CloseIcon, SparklesIcon } from './Icons';

const variantStyles: Record<
  ToastVariant,
  { container: string; icon: React.ReactNode; bar: string }
> = {
  success: {
    container: 'bg-white border-emerald-200/90 text-obsidian-900',
    icon: <CheckCircleIcon size={18} className="text-emerald-600 shrink-0 mt-0.5" />,
    bar: 'bg-emerald-500',
  },
  error: {
    container: 'bg-white border-rose-200/90 text-obsidian-900',
    icon: <AlertCircleIcon size={18} className="text-rose-600 shrink-0 mt-0.5" />,
    bar: 'bg-rose-500',
  },
  warning: {
    container: 'bg-white border-amber-200/90 text-obsidian-900',
    icon: <AlertCircleIcon size={18} className="text-amber-600 shrink-0 mt-0.5" />,
    bar: 'bg-amber-500',
  },
  info: {
    container: 'bg-obsidian-900 border-obsidian-800 text-white',
    icon: <SparklesIcon size={18} className="text-champagne-400 shrink-0 mt-0.5" />,
    bar: 'bg-champagne-500',
  },
};

const ToastCard: React.FC<{ toast: ToastItem }> = ({ toast }) => {
  const dispatch = useAppDispatch();
  const style = variantStyles[toast.variant];

  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(dismissToast(toast.id));
    }, 4500);
    return () => clearTimeout(timer);
  }, [toast.id, dispatch]);

  return (
    <div
      role="status"
      className={`relative overflow-hidden flex items-start gap-3 w-80 sm:w-96 rounded-xl border p-4 shadow-elevated animate-slide-in-right ${style.container}`}
    >
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${style.bar}`} />
      {style.icon}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold leading-snug">{toast.title}</p>
        {toast.description && (
          <p
            className={`text-xs mt-1 leading-relaxed ${
              toast.variant === 'info' ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            {toast.description}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => dispatch(dismissToast(toast.id))}
        aria-label="Đóng thông báo"
        className={`p-1 rounded-lg transition ${
          toast.variant === 'info'
            ? 'text-slate-400 hover:text-white hover:bg-white/10'
            : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
        }`}
      >
        <CloseIcon size={15} />
      </button>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const toasts = useAppSelector((state) => state.ui.toasts);
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 pointer-events-none">
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto">
          <ToastCard toast={toast} />
        </div>
      ))}
    </div>
  );
};
