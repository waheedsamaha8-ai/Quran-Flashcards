import React, { useState } from 'react';
import { Smartphone, Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  // Already running as an installed standalone mobile/desktop app
  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      setIsInstalling(true);
      try {
        await install();
      } finally {
        setIsInstalling(false);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <div
        className="p-3 rounded-xl border flex items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--app-modal-surface)',
          borderColor: 'var(--app-modal-border)',
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="./pwa-192x192.png"
            alt="أيقونة التطبيق"
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-xl shadow-md border shrink-0 object-cover"
            style={{ borderColor: 'var(--app-fab-border)' }}
          />
          <div className="min-w-0">
            <div className="text-xs font-bold truncate" style={{ color: 'var(--app-modal-text)' }}>
              تثبيت التطبيق على الجوال
            </div>
            <div className="text-[11px] leading-snug" style={{ color: 'var(--app-modal-muted)' }}>
              أضف «رفيق التحفيظ» إلى الشاشة الرئيسية بأيقونته المميزة
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={isInstalling}
          onClick={handleInstallClick}
          className="px-3 py-2 rounded-lg text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{
            backgroundColor: 'var(--app-button)',
            color: 'var(--app-button-text)',
          }}
        >
          {isInstallable ? <Download size={13} /> : <Smartphone size={13} />}
          <span>{isInstalling ? 'جارٍ التثبيت...' : 'تثبيت'}</span>
        </button>
      </div>

      {/* Guided Install Modal (iOS Safari / Manual Browser Menu) */}
      {showGuide && (
        <div
          onClick={() => setShowGuide(false)}
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border p-5 shadow-2xl space-y-4"
            style={{
              backgroundColor: 'var(--app-modal)',
              borderColor: 'var(--app-modal-border)',
              color: 'var(--app-modal-text)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <img
                  src="./pwa-192x192.png"
                  alt="أيقونة التطبيق"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-xl border shadow-sm object-cover"
                  style={{ borderColor: 'var(--app-fab-border)' }}
                />
                <h4 className="font-amiri text-lg font-bold">
                  {isIOS ? 'تثبيت على آيفون وآيباد' : 'تثبيت على الشاشة الرئيسية'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/10 cursor-pointer"
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs leading-relaxed" style={{ color: 'var(--app-modal-text)' }}>
                <li className="flex items-start gap-2">
                  <Share size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--app-accent-strong)' }} />
                  <span>
                    ١. اضغط على زر <strong>المشاركة (Share)</strong> في شريط متصفح Safari بالأسفل.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <PlusSquare size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--app-accent-strong)' }} />
                  <span>
                    ٢. مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong> ثم اضغط <strong>إضافة</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs leading-relaxed" style={{ color: 'var(--app-modal-text)' }}>
                <li>١. افتح قائمة المتصفح (النقاط الثلاث أعلى المتصفح).</li>
                <li>
                  ٢. اختر <strong>تثبيت التطبيق (Install App)</strong> أو{' '}
                  <strong>إضافة إلى الشاشة الرئيسية</strong>.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--app-button)',
                color: 'var(--app-button-text)',
              }}
            >
              حسناً
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default PWAInstallButton;
