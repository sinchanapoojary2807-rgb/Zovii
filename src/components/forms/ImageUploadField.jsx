import React, { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, RefreshCw, Trash2, Upload } from 'lucide-react';
import { Button } from '../ui/Button';
import { formatFileSize } from '../../utils/formatters';
import { validateCategoryImageFile } from '../../utils/validators';

export function ImageUploadField({
  id = 'image-upload',
  label = 'Image',
  file = null,
  existingUrl = '',
  removed = false,
  error = '',
  accept = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp',
  helperText = 'JPG, JPEG, PNG or WEBP up to 5 MB.',
  validateFile = validateCategoryImageFile,
  onSelectFile,
  onRemove,
  onValidationError,
  disabled = false,
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [objectUrl, setObjectUrl] = useState('');
  const [previewFailed, setPreviewFailed] = useState(false);

  useEffect(() => {
    setPreviewFailed(false);
    if (!file) {
      setObjectUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const activePreviewUrl = objectUrl || (!removed ? existingUrl : '');
  const hasImage = Boolean(activePreviewUrl);

  const handleCandidateFile = (candidate) => {
    if (!candidate || disabled) return;
    const validationError = validateFile ? validateFile(candidate) : null;
    if (validationError) {
      onValidationError?.(validationError);
      return;
    }
    onValidationError?.('');
    onSelectFile?.(candidate);
  };

  const handleInputChange = (e) => {
    const selected = e.target.files?.[0];
    if (selected) {
      handleCandidateFile(selected);
    }
    e.target.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) {
      handleCandidateFile(dropped);
    }
  };

  const triggerFilePicker = () => {
    if (!disabled) {
      inputRef.current?.click();
    }
  };

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-ink">
          {label}
        </label>
      )}

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        onChange={handleInputChange}
        disabled={disabled}
        className="sr-only"
      />

      {hasImage ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-lg border p-3 transition-colors ${
            isDragging ? 'border-sage-dark bg-[#E3E7DF]/40' : 'border-border bg-canvas/50'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md border border-border bg-surface-muted flex items-center justify-center">
              {!previewFailed ? (
                <img
                  src={activePreviewUrl}
                  alt={file ? file.name : `${label} preview`}
                  onError={() => setPreviewFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImageIcon className="h-6 w-6 text-ink-muted" aria-hidden="true" />
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-2">
              <div className="text-xs">
                <p className="font-medium text-ink truncate">
                  {file ? file.name : 'Current category image'}
                </p>
                <p className="text-ink-muted">
                  {file ? `${formatFileSize(file.size)} · Ready to upload` : 'Stored in Supabase Storage'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={triggerFilePicker}
                  disabled={disabled}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Replace Image
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    onValidationError?.('');
                    onRemove?.();
                  }}
                  disabled={disabled}
                  className="text-danger hover:bg-[#F5E2DF]/60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove Image
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          data-testid="image-dropzone"
          className={`flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-6 text-center transition-colors ${
            isDragging
              ? 'border-sage-dark bg-[#E3E7DF]/50'
              : error
              ? 'border-danger bg-[#F5E2DF]/30'
              : 'border-border bg-canvas/40 hover:bg-canvas/70'
          }`}
        >
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-ink-muted">
            <Upload className="h-4 w-4" strokeWidth={1.6} />
          </div>
          <p className="text-xs font-medium text-ink">
            Drag and drop an image here, or browse from your device
          </p>
          <p className="mt-1 text-[11px] text-ink-muted">{helperText}</p>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={triggerFilePicker}
            disabled={disabled}
            className="mt-3"
          >
            Browse Files
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
