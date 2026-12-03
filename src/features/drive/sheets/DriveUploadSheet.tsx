import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Camera, ImageIcon, FileText } from '../../../ui/tokens/icons';
import { triggerHaptic } from '../../../utils/haptics';
import { capturePhotoFromCamera } from '../../../utils/imagePicker';

function dataUrlToFile(dataUrl: string, fileName: string): File {
  const arr = dataUrl.split(',');
  const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/jpeg';
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) u8arr[n] = bstr.charCodeAt(n);
  return new File([u8arr], fileName, { type: mime });
}

// ── Section 1: Mobile Upload Action Sheet ───────────────────────────────────
export interface DriveUploadSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadFiles: (files: File[]) => Promise<void>;
  onTriggerGallery: () => void;
  onTriggerFiles: () => void;
}

export default function DriveUploadSheet({
  isOpen,
  onClose,
  onUploadFiles,
  onTriggerGallery,
  onTriggerFiles,
}: DriveUploadSheetProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-[110] bg-black/60" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Upload to Drive"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="fixed inset-x-0 bottom-0 z-[120] rounded-t-[32px] bg-[#1C1C1E] p-5 shadow-2xl flex flex-col gap-3 select-none max-h-[85dvh] overflow-y-auto"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 24px)' }}
          >
            <div className="w-10 h-1.5 rounded-full bg-white/20 mx-auto -mt-1 mb-2" />

            <div className="flex items-center justify-between pb-2">
              <h3 className="text-[15px] font-bold text-white tracking-tight">Upload to Drive</h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="p-1 rounded-full text-white/50 hover:text-white"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            <button
              type="button"
              onClick={async () => {
                onClose();
                triggerHaptic('medium');
                try {
                  const photo = await capturePhotoFromCamera();
                  if (photo?.dataUrl) {
                    const file = dataUrlToFile(photo.dataUrl, `Scan_${Date.now()}.jpg`);
                    await onUploadFiles([file]);
                  }
                } catch (err) {
                  console.warn('Camera capture cancelled or failed:', err);
                }
              }}
              className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] active:scale-[0.98] transition-[transform,opacity,background-color,color] text-left cursor-pointer touch-manipulation"
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--app-accent-soft, rgba(10, 132, 255, 0.14))',
                  color: 'var(--app-accent-text, #64D2FF)',
                }}
              >
                <Camera size={22} weight="duotone" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold text-white">Camera / Scan Document</div>
                <div className="text-[11.5px] text-white/50">Capture receipt, assignment, or document</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                triggerHaptic('light');
                onTriggerGallery();
              }}
              className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] active:scale-[0.98] transition-[transform,opacity,background-color,color] text-left cursor-pointer touch-manipulation"
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--app-accent-soft, rgba(10, 132, 255, 0.14))',
                  color: 'var(--app-accent-text, #64D2FF)',
                }}
              >
                <ImageIcon size={22} weight="duotone" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold text-white">Photo Gallery</div>
                <div className="text-[11.5px] text-white/50">Select photos and screenshots from gallery</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                triggerHaptic('light');
                onTriggerFiles();
              }}
              className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] active:scale-[0.98] transition-[transform,opacity,background-color,color] text-left cursor-pointer touch-manipulation"
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--app-accent-soft, rgba(10, 132, 255, 0.14))',
                  color: 'var(--app-accent-text, #64D2FF)',
                }}
              >
                <FileText size={22} weight="duotone" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold text-white">Files & Documents</div>
                <div className="text-[11.5px] text-white/50">Browse device storage for PDFs, sheets, or notes</div>
              </div>
            </button>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

