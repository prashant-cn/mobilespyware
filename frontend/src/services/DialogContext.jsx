import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import {
  WarningCircle,
  Trash,
  CheckCircle,
  Info,
  X,
  ShieldWarning
} from '@phosphor-icons/react';

const DialogContext = createContext(null);

export const DialogProvider = ({ children }) => {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);
  const cancelBtnRef = useRef(null);
  const confirmBtnRef = useRef(null);

  const confirm = useCallback((options) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialog({
        type: 'confirm',
        title: options.title || 'Are you sure?',
        message: options.message || '',
        confirmText: options.confirmText || 'Confirm',
        cancelText: options.cancelText || 'Cancel',
        variant: options.variant || 'danger', // 'danger' | 'warning' | 'primary'
        icon: options.icon || null,
      });
    });
  }, []);

  const alert = useCallback((options) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      const config = typeof options === 'string' ? { message: options } : options;
      setDialog({
        type: 'alert',
        title: config.title || 'Notice',
        message: config.message || '',
        buttonText: config.buttonText || 'Got it',
        variant: config.variant || 'info', // 'error' | 'warning' | 'info' | 'success'
        icon: config.icon || null,
      });
    });
  }, []);

  const handleClose = useCallback((result) => {
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
    setDialog(null);
  }, []);

  // Keyboard navigation & accessibility focus management
  useEffect(() => {
    if (!dialog) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        handleClose(dialog.type === 'confirm' ? false : undefined);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);

    // Auto-focus the safest button (Cancel for danger actions, Confirm for notices/primary)
    const timer = setTimeout(() => {
      if (dialog.type === 'confirm' && dialog.variant === 'danger') {
        cancelBtnRef.current?.focus();
      } else {
        confirmBtnRef.current?.focus();
      }
    }, 40);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timer);
    };
  }, [dialog, handleClose]);

  const renderIcon = () => {
    if (!dialog) return null;
    if (dialog.icon) return dialog.icon;

    const size = 22;
    const weight = 'bold';

    switch (dialog.variant) {
      case 'danger':
        return <Trash size={size} weight={weight} />;
      case 'error':
        return <ShieldWarning size={size} weight={weight} />;
      case 'warning':
        return <WarningCircle size={size} weight={weight} />;
      case 'success':
        return <CheckCircle size={size} weight={weight} />;
      case 'primary':
      case 'info':
      default:
        return <Info size={size} weight={weight} />;
    }
  };

  return (
    <DialogContext.Provider value={{ confirm, alert }}>
      {children}
      {dialog && (
        <div
          className="modern-dialog-backdrop"
          onClick={() => handleClose(dialog.type === 'confirm' ? false : undefined)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modern-dialog-title"
        >
          <div
            className="modern-dialog-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modern-dialog-header">
              <div className={`modern-dialog-icon ${dialog.variant || 'info'}`}>
                {renderIcon()}
              </div>

              <div style={{ flex: 1, paddingRight: '12px' }}>
                <h3 id="modern-dialog-title" className="modern-dialog-title">
                  {dialog.title}
                </h3>
                <div className="modern-dialog-message">
                  {dialog.message}
                </div>
              </div>

              <button
                type="button"
                className="modern-dialog-close"
                onClick={() => handleClose(dialog.type === 'confirm' ? false : undefined)}
                aria-label="Close dialog"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            <div className="modern-dialog-footer">
              {dialog.type === 'confirm' ? (
                <>
                  <button
                    type="button"
                    ref={cancelBtnRef}
                    className="btn btn-secondary modern-dialog-cancel-btn"
                    onClick={() => handleClose(false)}
                  >
                    {dialog.cancelText}
                  </button>
                  <button
                    type="button"
                    ref={confirmBtnRef}
                    className={`btn modern-dialog-confirm-btn ${
                      dialog.variant === 'danger'
                        ? 'btn-danger'
                        : dialog.variant === 'warning'
                        ? 'btn-warning-solid'
                        : 'btn-primary'
                    }`}
                    onClick={() => handleClose(true)}
                  >
                    {dialog.confirmText}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  ref={confirmBtnRef}
                  className={`btn modern-dialog-ack-btn ${
                    dialog.variant === 'error' || dialog.variant === 'danger'
                      ? 'btn-danger'
                      : 'btn-primary'
                  }`}
                  onClick={() => handleClose(undefined)}
                >
                  {dialog.buttonText}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
};

export const useDialog = () => {
  const context = useContext(DialogContext);
  if (!context) {
    throw new Error('useDialog must be used within a DialogProvider');
  }
  return context;
};
