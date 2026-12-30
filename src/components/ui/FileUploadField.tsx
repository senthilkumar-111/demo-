import React, { useId, useState } from 'react';
import { AlertCircle, FileText, Trash2, Upload } from 'lucide-react';
import { validateVerificationFile } from '../../lib/validation';

interface FileUploadFieldProps {
  label: string;
  helperText?: string;
  kind?: 'document' | 'image';
  selectedFile: File | null;
  onFileSelect: (file: File | null) => void;
}

export function FileUploadField({
  label,
  helperText,
  kind = 'document',
  selectedFile,
  onFileSelect,
}: FileUploadFieldProps) {
  const inputId = useId();
  const [error, setError] = useState<string | null>(null);

  const accept = kind === 'document' ? '.pdf,.jpg,.jpeg,.png' : '.jpg,.jpeg,.png,.webp';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateVerificationFile(file, kind);
    if (validationError) {
      setError(validationError);
      e.target.value = '';
      return;
    }

    setError(null);
    onFileSelect(file);
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-semibold text-agri-text">
        {label}
      </label>

      {!selectedFile ? (
        <label
          htmlFor={inputId}
          className={[
            'flex flex-col items-center justify-center gap-2 p-5 rounded-md border-2 border-dashed cursor-pointer',
            'min-h-[112px] bg-agri-surface hover:bg-agri-primary-tint/40 transition-colors text-center',
            error ? 'border-agri-error bg-agri-error-bg/20' : 'border-agri-border-strong',
          ].join(' ')}
        >
          <Upload className="w-6 h-6 text-agri-primary" aria-hidden="true" />
          <span className="text-sm font-semibold text-agri-primary">Choose file to upload</span>
          <span className="text-xs text-agri-muted">
            {helperText || (kind === 'document' ? 'PDF, JPG, or PNG up to 10 MB' : 'JPG, PNG, or WebP up to 5 MB')}
          </span>
          <input id={inputId} type="file" accept={accept} onChange={handleChange} className="sr-only" />
        </label>
      ) : (
        <div className="flex items-center justify-between gap-3 p-3 rounded-md border border-agri-primary bg-agri-primary-tint/40">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 text-agri-primary shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-agri-text truncate">{selectedFile.name}</p>
              <p className="text-xs text-agri-muted">{(selectedFile.size / 1024).toFixed(0)} KB</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setError(null);
              onFileSelect(null);
            }}
            aria-label={`Remove ${selectedFile.name}`}
            className="tap-target inline-flex items-center justify-center rounded-sm text-agri-error hover:bg-agri-error-bg px-2.5"
          >
            <Trash2 className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-sm font-medium text-agri-error">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
