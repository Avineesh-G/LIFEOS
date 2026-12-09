import React, { useState, useMemo, useRef, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CloudArrowUp,
  FolderSimplePlus,
  Folder,
  FileText,
  FilePdf,
  FileImage,
  ShareNetwork,
  Trash,
  MagnifyingGlass,
  CaretLeft,
  WarningCircle,
  X,
  HardDrive,
  BookOpen,
} from '../ui/tokens/icons';
import { LargeTitleHeader } from '../ui/navigation/LargeTitleHeader';
import { triggerHaptic } from '../utils/haptics';
import { useWindowedList } from '../hooks/useWindowedList';
import { navigateBack } from '../utils/backNavigation';
import { useM3Feedback } from '../components/m3/M3FeedbackContext';
import {
  MAX_DRIVE_STORAGE_BYTES,
  formatStorageSize,
  uploadDriveFile,
  deleteDriveFile,
  checkStorageQuota,
  UploadControlHandle,
} from '../services/driveStorageService';
import type { AppData, DriveFile, DriveFolder } from '../types';

const FileReaderModal = lazy(() =>
  import('../components/drive/FileReaderModal').then((m) => ({ default: m.FileReaderModal }))
);
import DriveNewFolderModal from '../features/drive/sheets/DriveNewFolderModal';
import DriveUploadSheet from '../features/drive/sheets/DriveUploadSheet';

interface DriveProps {
  data: AppData;
  updateData: (partial: Partial<AppData>) => Promise<any>;
}

export default function Drive({ data, updateData }: DriveProps) {
  const navigate = useNavigate();
  const { confirmDelete } = useM3Feedback();
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'size'>('date');

  // Uploading state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number>(0);
  const [uploadBytes, setUploadBytes] = useState<{ transferred: number; total: number } | null>(null);
  const [uploadingFileName, setUploadingFileName] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Active upload cancellation handle
  const uploadControlRef = useRef<UploadControlHandle | null>(null);

  // New folder dialog state
  const [isNewFolderOpen, setIsNewFolderOpen] = useState(false);
  const [hasOpenedNewFolder, setHasOpenedNewFolder] = useState(false);

  // File Reader modal state (Reading mode)
  const [activeReadingFile, setActiveReadingFile] = useState<DriveFile | null>(null);
  const [isReaderOpen, setIsReaderOpen] = useState(false);
  const [hasOpenedReader, setHasOpenedReader] = useState(false);

  const handleOpenFile = (file: DriveFile) => {
    triggerHaptic('light');
    setHasOpenedReader(true);
    setActiveReadingFile(file);
    setIsReaderOpen(true);
  };

  // Hidden file inputs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // Native Android Upload Action Sheet
  const [isUploadSheetOpen, setIsUploadSheetOpen] = useState(false);
  const [hasOpenedUploadSheet, setHasOpenedUploadSheet] = useState(false);

  // Storage calculation
  const allFiles = useMemo(() => data.driveFiles || [], [data.driveFiles]);
  const allFolders = useMemo(() => data.driveFolders || [], [data.driveFolders]);

  const usedBytes = useMemo(() => {
    return allFiles.reduce((acc: number, f: DriveFile) => acc + (Number(f.fileSize) || 0), 0);
  }, [allFiles]);

  const usedPercent = useMemo(() => {
    return Math.min(100, (usedBytes / MAX_DRIVE_STORAGE_BYTES) * 100);
  }, [usedBytes]);

  const isQuotaFull = usedBytes >= MAX_DRIVE_STORAGE_BYTES;

  // Categorized bytes
  const categoryStats = useMemo(() => {
    let docs = 0;
    let images = 0;
    let media = 0;
    let other = 0;

    allFiles.forEach((f: DriveFile) => {
      const ext = f.name.split('.').pop()?.toLowerCase() || '';
      const size = Number(f.fileSize) || 0;
      if (['pdf', 'doc', 'docx', 'txt', 'rtf', 'xlsx', 'pptx'].includes(ext)) {
        docs += size;
      } else if (['jpg', 'jpeg', 'png', 'webp', 'heic', 'gif', 'svg'].includes(ext)) {
        images += size;
      } else if (['mp3', 'wav', 'm4a', 'mp4', 'mov', 'mkv'].includes(ext)) {
        media += size;
      } else {
        other += size;
      }
    });

    return { docs, images, media, other };
  }, [allFiles]);

  // Current folder breadcrumb
  const currentFolder = useMemo(() => {
    if (!currentFolderId) return null;
    return allFolders.find((f: DriveFolder) => f.id === currentFolderId) || null;
  }, [currentFolderId, allFolders]);

  // Visible items inside current folder
  const visibleFolders = useMemo(() => {
    if (currentFolderId) return [];
    return allFolders.filter((f: DriveFolder) =>
      f.name.toLowerCase().includes(searchQuery.toLowerCase().trim())
    );
  }, [allFolders, currentFolderId, searchQuery]);

  const visibleFiles = useMemo(() => {
    let list = allFiles.filter((f: DriveFile) => (f.folderId || null) === currentFolderId);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((f: DriveFile) => f.name.toLowerCase().includes(q));
    }

    return list.sort((a: DriveFile, b: DriveFile) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'size') return (b.fileSize || 0) - (a.fileSize || 0);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [allFiles, currentFolderId, searchQuery, sortBy]);

  const { folderStatsById, folderById } = useMemo(() => {
    const stats = new Map<string, { count: number; size: number }>();
    for (const f of allFiles) {
      if (!f.folderId) continue;
      const cur = stats.get(f.folderId) || { count: 0, size: 0 };
      cur.count += 1;
      cur.size += f.fileSize || 0;
      stats.set(f.folderId, cur);
    }
    const byId = new Map<string, DriveFolder>();
    for (const folder of allFolders) {
      byId.set(folder.id, folder);
    }
    return { folderStatsById: stats, folderById: byId };
  }, [allFiles, allFolders]);

  const {
    visibleItems: windowedFiles,
    hasMore: hasMoreFiles,
    sentinelRef: filesSentinelRef,
  } = useWindowedList(visibleFiles, `${currentFolderId || 'root'}-${searchQuery}-${sortBy}`);

  // Cancel in-flight upload
  const handleCancelUpload = () => {
    triggerHaptic('medium');
    if (uploadControlRef.current) {
      uploadControlRef.current.cancel();
    }
    setIsUploading(false);
    setUploadingFileName('');
    setUploadPercent(0);
    setUploadBytes(null);
    setUploadError('Upload cancelled.');
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  // Perform upload for a list of File objects
  const performUpload = async (files: File[]) => {
    if (!files || files.length === 0) return;

    setUploadError(null);
    setIsUploading(true);

    const updatedFileList = [...allFiles];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadingFileName(file.name);
        setUploadPercent(5);
        setUploadBytes({ transferred: 0, total: file.size });

        // Pre-check quota
        const quota = checkStorageQuota(file.size, { ...data, driveFiles: updatedFileList });
        if (!quota.allowed) {
          throw new Error(
            `Cannot upload "${file.name}": Storage quota reached (${formatStorageSize(
              quota.currentUsedBytes
            )} of 5.0 GB used). Delete files to free space.`
          );
        }

        const uploaded = await uploadDriveFile(
          file,
          currentFolderId,
          { ...data, driveFiles: updatedFileList },
          (percent, transferred, total) => {
            setUploadPercent(percent);
            if (total > 0) {
              setUploadBytes({ transferred, total });
            }
          },
          uploadControlRef
        );

        updatedFileList.push(uploaded);
      }

      setUploadPercent(100);
      await updateData({ driveFiles: updatedFileList });
      triggerHaptic('success');
      // Visibly show 100% completion state for 450ms before hiding banner
      await new Promise((r) => setTimeout(r, 450));
    } catch (err: any) {
      if (err?.message === 'UPLOAD_CANCELLED') {
        setUploadError('Upload cancelled.');
      } else {
        console.error('File upload error:', err);
        setUploadError(err?.message || 'Upload failed. Check connection.');
      }
      triggerHaptic('error');
    } finally {
      setIsUploading(false);
      setUploadingFileName('');
      setUploadPercent(0);
      setUploadBytes(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  // Handle multi-file upload from input
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await performUpload(Array.from(files));
  };

  // Create folder
  const handleCreateFolder = async (folderName: string, folderColor: string) => {
    if (!folderName.trim()) return;
    const newFolder: DriveFolder = {
      id: `folder_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: folderName.trim(),
      color: folderColor,
      parentId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await updateData({ driveFolders: [...allFolders, newFolder] });
    triggerHaptic('success');
  };

  // Delete file with native application confirmation dialog
  const handleDeleteFile = async (file: DriveFile) => {
    await confirmDelete({
      title: 'Delete Document?',
      itemName: file.name,
      message: `Are you sure you want to permanently delete "${file.name}"? This will free up ${formatStorageSize(file.fileSize)} of your 5.0 GB storage.`,
      section: 'drive',
      confirmLabel: 'Delete File',
      cancelLabel: 'Keep File',
      onConfirm: async () => {
        triggerHaptic('medium');
        const filtered = allFiles.filter((f: DriveFile) => f.id !== file.id);
        await updateData({ driveFiles: filtered });
        if (activeReadingFile?.id === file.id) {
          setIsReaderOpen(false);
          setActiveReadingFile(null);
        }
        deleteDriveFile(file).catch(() => { });
      },
    });
  };

  // Delete folder with native application confirmation dialog
  const handleDeleteFolder = async (folder: DriveFolder) => {
    const filesInFolder = allFiles.filter((f: DriveFile) => f.folderId === folder.id);
    const msg = filesInFolder.length > 0
      ? `Are you sure you want to delete folder "${folder.name}" and all ${filesInFolder.length} files inside it?`
      : `Are you sure you want to delete empty folder "${folder.name}"?`;

    await confirmDelete({
      title: 'Delete Folder?',
      itemName: folder.name,
      message: msg,
      section: 'drive',
      confirmLabel: 'Delete Folder',
      cancelLabel: 'Keep Folder',
      onConfirm: async () => {
        triggerHaptic('medium');
        for (const file of filesInFolder) {
          deleteDriveFile(file).catch(() => { });
        }
        const updatedFiles = allFiles.filter((f: DriveFile) => f.folderId !== folder.id);
        const updatedFolders = allFolders.filter((f: DriveFolder) => f.id !== folder.id);
        await updateData({ driveFiles: updatedFiles, driveFolders: updatedFolders });
        if (currentFolderId === folder.id) setCurrentFolderId(null);
      },
    });
  };

  // Native share sheet
  const handleNativeShare = async (file: DriveFile) => {
    triggerHaptic('light');
    if (navigator.share) {
      try {
        await navigator.share({
          title: file.name,
          text: `File: ${file.name} (${formatStorageSize(file.fileSize)})`,
          url: file.downloadUrl,
        });
      } catch {
        // User cancelled
      }
    } else if (file.downloadUrl) {
      try {
        await navigator.clipboard.writeText(file.downloadUrl);
        triggerHaptic('success');
      } catch { }
    }
  };

  // File icon or thumbnail preview with dynamic folder color matching
  const getFileIcon = (file: DriveFile, accentColor: string = '#7AA2FF') => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';

    // Render image thumbnail preview if available
    if (file.localCachedUri && ['jpg', 'jpeg', 'png', 'webp', 'heic', 'gif'].includes(ext)) {
      return (
        <img
          src={file.localCachedUri}
          alt={file.name}
          className="w-full h-full object-cover rounded-xl"
          loading="lazy"
        />
      );
    }

    if (['jpg', 'jpeg', 'png', 'webp', 'heic', 'gif'].includes(ext) || file.mimeType?.startsWith('image/')) {
      return <FileImage size={22} weight="duotone" style={{ color: accentColor }} />;
    }
    if (ext === 'pdf' || file.mimeType?.includes('pdf')) {
      return <FilePdf size={22} weight="duotone" style={{ color: accentColor }} />;
    }
    return <FileText size={22} weight="duotone" style={{ color: accentColor }} />;
  };

  return (
    <div className="w-full text-white selection:bg-white/20 pb-6 select-none font-sans">
      {/* ── Standard Large Title Header Bar ── */}
      <LargeTitleHeader
        title={currentFolder ? currentFolder.name : "Drive & Docs"}
        subtitle={currentFolder ? "Folder · Cloud Storage" : "Cloud Storage · 5.0 GB Quota"}
        onBack={() => {
          if (isUploadSheetOpen) {
            setIsUploadSheetOpen(false);
          } else if (isReaderOpen) {
            setIsReaderOpen(false);
            setActiveReadingFile(null);
          } else if (isNewFolderOpen) {
            setIsNewFolderOpen(false);
          } else if (currentFolderId) {
            setCurrentFolderId(null);
          } else {
            navigateBack(navigate);
          }
        }}
        actions={
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 p-0.5 rounded-full glass-flat">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setHasOpenedNewFolder(true);
                  setIsNewFolderOpen(true);
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full text-white/80 hover:text-white hover:bg-white/10 active:scale-95 transition-[transform,opacity,background-color,color] text-[12px] font-semibold cursor-pointer"
                title="Create New Folder"
              >
                <FolderSimplePlus size={15} weight="bold" style={{ color: 'var(--app-accent-text, #93C5FD)' }} />
                <span className="hidden sm:inline">Folder</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setHasOpenedUploadSheet(true);
                  setIsUploadSheetOpen(true);
                }}
                disabled={isQuotaFull || isUploading}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full active:scale-95 transition-[transform,opacity,background-color,color] text-[12px] font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed shadow-sm cursor-pointer touch-manipulation"
                style={{
                  background: 'var(--preset-gradient, linear-gradient(155deg, #1E1E24 0%, #141418 100%))',
                }}
              >
                <CloudArrowUp size={15} weight="bold" />
                <span>Upload</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFileUpload}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        }
      />

      {/* ── 5.0 GB Storage Filler Gauge ── */}
      <div className="p-4 sm:p-5 rounded-3xl glass-card mb-4 space-y-3">
        <div className="flex items-center justify-between text-[13px]">
          <div className="flex items-center gap-2">
            <HardDrive size={16} weight="duotone" style={{ color: 'var(--app-accent-text, #93C5FD)' }} />
            <span className="font-bold text-white tracking-tight">Storage Capacity</span>
          </div>
          <span className="font-semibold text-white/60 font-stat">
            {formatStorageSize(usedBytes)} / 5.0 GB
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-3 rounded-full bg-white/[0.08] overflow-hidden p-0.5">
          <div
            className="h-full rounded-full transition-[transform,opacity,background-color,color] duration-300"
            style={{
              width: `${Math.max(1, usedPercent)}%`,
              background: 'var(--preset-gradient, linear-gradient(155deg, #1E1E24 0%, #141418 100%))',
            }}
          />
        </div>

        {/* Capacity Breakdown */}
        <div className="flex items-center justify-between text-[11px] text-white/50 pt-1 flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--app-accent-text, #93C5FD)' }} />
              Docs: {formatStorageSize(categoryStats.docs)}
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--app-accent-end, #60A5FA)' }} />
              Images: {formatStorageSize(categoryStats.images)}
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--app-accent-text, #93C5FD)' }} />
              Media: {formatStorageSize(categoryStats.media)}
            </span>
          </div>

          <span className="font-medium text-white/70">
            {usedPercent.toFixed(1)}% full
          </span>
        </div>

        {/* Warning if full */}
        {isQuotaFull && (
          <div className="p-2.5 rounded-xl bg-[#1B1B20] flex items-center gap-2 text-[12px] text-[var(--app-accent-text,#93C5FD)]">
            <WarningCircle size={16} weight="bold" className="shrink-0" />
            <span>Storage limit reached (5.0 GB). Delete files to free up space.</span>
          </div>
        )}
      </div>

      {/* ── Active Upload Bar with Cancel / Delete Option ── */}
      {isUploading && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3.5 rounded-2xl glass-tile mb-4 shadow-lg"
          style={{ backgroundColor: 'var(--app-accent-soft, #1B1B20)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div
                className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin shrink-0"
                style={{ borderColor: 'var(--app-accent-text, #93C5FD)', borderTopColor: 'transparent' }}
              />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold text-white truncate">
                  Uploading {uploadingFileName}...
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[12px] font-bold tabular-nums" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>
                    {uploadPercent}%
                  </span>
                  <span className="text-[11px] text-white/60">
                    {uploadPercent >= 100 ? 'Completed' : 'uploading...'}
                  </span>
                  {uploadBytes && uploadBytes.total > 0 && (
                    <span className="text-[11px] text-white/40 truncate">
                      • {formatStorageSize(uploadBytes.transferred)} of {formatStorageSize(uploadBytes.total)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Cancel / Delete button on the upload bar */}
            {uploadPercent < 100 && (
              <button
                type="button"
                onClick={handleCancelUpload}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1B1B20] hover:bg-[#1B1B20] active:scale-95 text-[var(--app-accent-text,#93C5FD)] text-[12px] font-semibold transition-[transform,opacity,background-color,color] shrink-0 cursor-pointer touch-manipulation"
                title="Cancel and delete this upload"
              >
                <Trash size={14} weight="bold" />
                <span>Cancel</span>
              </button>
            )}
          </div>

          {/* Smooth animated progress track */}
          <div className="w-full bg-white/10 rounded-full h-1.5 mt-2.5 overflow-hidden">
            <div
              className="h-full transition-[transform,opacity,background-color,color] duration-150 ease-out rounded-full"
              style={{
                width: `${Math.min(100, Math.max(0, uploadPercent))}%`,
                background: 'var(--preset-gradient, linear-gradient(155deg, #1E1E24 0%, #141418 100%))',
              }}
            />
          </div>
        </motion.div>
      )}

      {/* Upload Error / Notice Banner */}
      {uploadError && (
        <div className="p-3 rounded-2xl glass-flat mb-4 flex items-center justify-between text-[12px] text-white/80">
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            aria-label="Dismiss notice"
            className="p-1 text-white/50 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ── Search & Filter Controls ── */}
      <div className="flex items-center gap-2.5 mb-4">
        <div className="relative flex-1">
          <MagnifyingGlass size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search documents or folders..."
            className="w-full pl-9 pr-3.5 py-2.5 rounded-2xl bg-white/[0.06] text-[13px] text-white placeholder-white/40 focus:outline-none focus:bg-white/[0.1] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Sort Select */}
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as any)}
          aria-label="Sort documents"
          className="py-2.5 px-3 rounded-2xl bg-white/[0.06] text-[12px] text-white/80 focus:outline-none focus:bg-white/[0.1] transition-colors"
        >
          <option value="date" className="bg-[#1C1C1E]">Recent</option>
          <option value="name" className="bg-[#1C1C1E]">Name</option>
          <option value="size" className="bg-[#1C1C1E]">Size</option>
        </select>
      </div>

      {/* ── Breadcrumb Navigation ── */}
      {currentFolder && (
        <div className="flex items-center gap-2 mb-3 text-[13px] px-1">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setCurrentFolderId(null);
            }}
            className="flex items-center gap-1 hover:underline font-medium cursor-pointer"
            style={{ color: 'var(--app-accent-text, #93C5FD)' }}
          >
            <CaretLeft size={16} weight="bold" />
            <span>All Files</span>
          </button>
          <span className="text-white/30">/</span>
          <span className="text-white font-semibold truncate">{currentFolder.name}</span>
        </div>
      )}

      {/* ── Folders Grid (Root View Only) ── */}
      {!currentFolderId && visibleFolders.length > 0 && (
        <div className="mb-5 space-y-2">
          <div className="text-[12px] font-semibold text-white/50 px-1 uppercase tracking-wider">
            Folders ({visibleFolders.length})
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {visibleFolders.map((folder: DriveFolder) => {
              const folderStat = folderStatsById.get(folder.id);
              const fileCountInFolder = folderStat?.count || 0;
              const folderSize = folderStat?.size || 0;

              return (
                <div
                  key={folder.id}
                  onClick={() => {
                    triggerHaptic('selection');
                    setCurrentFolderId(folder.id);
                  }}
                  className="p-3.5 rounded-2xl glass-card active:scale-[0.98] transition-[transform,opacity,background-color,color] cursor-pointer flex flex-col justify-between group"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--app-accent-soft, #1B1B20)', color: 'var(--app-accent-text, #93C5FD)' }}
                    >
                      <Folder size={20} weight="duotone" />
                    </div>

                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleDeleteFolder(folder)}
                        title="Delete folder"
                        aria-label={`Delete folder ${folder.name}`}
                        className="p-1.5 rounded-lg text-white/40 hover:text-[var(--app-accent-text,#93C5FD)] hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <Trash size={15} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-[14px] font-semibold text-white tracking-tight truncate">
                      {folder.name}
                    </h3>
                    <p className="text-[11px] text-white/40 mt-0.5">
                      {fileCountInFolder} files · {formatStorageSize(folderSize)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Files List ── */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[12px] font-semibold text-white/50 uppercase tracking-wider">
            {currentFolder ? `Files in ${currentFolder.name}` : 'All Documents'} ({visibleFiles.length})
          </span>
        </div>

        {visibleFiles.length === 0 ? (
          <div className="py-12 px-4 rounded-3xl glass-card text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.05] text-white/40 flex items-center justify-center mx-auto">
              <FileText size={24} weight="duotone" />
            </div>
            <h3 className="text-[15px] font-semibold text-white">No files here</h3>
            <p className="text-[12.5px] text-white/40 max-w-xs mx-auto">
              {searchQuery ? 'No documents matched your search.' : 'Tap "Upload" to upload PDFs, notes, certificates, or pictures.'}
            </p>
            {!searchQuery && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setIsUploadSheetOpen(true);
                }}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-semibold text-white shadow-md active:scale-95 transition-[transform,opacity,background-color,color] touch-manipulation cursor-pointer"
                style={{ background: 'var(--preset-gradient, linear-gradient(155deg, #1E1E24 0%, #141418 100%))' }}
              >
                <CloudArrowUp size={16} weight="bold" />
                <span>Upload Document</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {windowedFiles.map((file: DriveFile) => {
              const parentFolder = file.folderId
                ? folderById.get(file.folderId)
                : currentFolder;
              const fileAccent = 'var(--app-accent-text, #93C5FD)';

              return (
                <div
                  key={file.id}
                  className="p-3.5 rounded-2xl glass-card lifeos-contain-item lifeos-window-row flex items-center justify-between gap-3 transition-colors"
                >
                  {/* File Icon / Thumbnail & Info (Click to Open Reader) */}
                  <div
                    onClick={() => handleOpenFile(file)}
                    className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer group"
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 overflow-hidden transition-[transform,opacity,background-color,color]"
                      style={{
                        backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                      }}
                    >
                      {getFileIcon(file, fileAccent)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h4
                        className="text-[13.5px] font-semibold text-white truncate transition-colors"
                        title={file.name}
                      >
                        {file.name}
                      </h4>
                      <p className="text-[11px] text-white/40 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>{formatStorageSize(file.fileSize)} · {new Date(file.createdAt).toLocaleDateString()}</span>
                        {parentFolder && !currentFolder && (
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wide"
                            style={{
                              backgroundColor: 'var(--app-accent-soft, #1B1B20)',
                              color: 'var(--app-accent-text, #93C5FD)',
                            }}
                          >
                            {parentFolder.name}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* File Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    {/* Read / View File Button */}
                    <button
                      type="button"
                      onClick={() => handleOpenFile(file)}
                      title="Open in Reader Mode"
                      className="p-2 rounded-xl hover:bg-white/[0.08] active:scale-95 transition-[transform,opacity,background-color,color] cursor-pointer"
                      style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                    >
                      <BookOpen size={18} weight="bold" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleNativeShare(file)}
                      title="Share link"
                      className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/[0.08] active:scale-95 transition-[transform,opacity,background-color,color] cursor-pointer"
                    >
                      <ShareNetwork size={18} weight="duotone" />
                    </button>

                    {/* Prominent Delete Button */}
                    <button
                      type="button"
                      onClick={() => handleDeleteFile(file)}
                      title="Delete file"
                      className="p-2 rounded-xl text-white/40 hover:text-[var(--app-accent-text,#93C5FD)] hover:bg-[#1B1B20] active:scale-95 transition-[transform,opacity,background-color,color] cursor-pointer"
                    >
                      <Trash size={18} weight="duotone" />
                    </button>
                  </div>
                </div>
              );
            })}
            {hasMoreFiles && <div ref={filesSentinelRef} className="h-4" aria-hidden="true" />}
          </div>
        )}
      </div>

      {/* ── Drive Modals & Lazy File Reader ── */}
      {hasOpenedNewFolder && (
        <DriveNewFolderModal
          isOpen={isNewFolderOpen}
          onClose={() => setIsNewFolderOpen(false)}
          onCreateFolder={handleCreateFolder}
        />
      )}

      {hasOpenedUploadSheet && (
        <DriveUploadSheet
          isOpen={isUploadSheetOpen}
          onClose={() => setIsUploadSheetOpen(false)}
          onUploadFiles={performUpload}
          onTriggerGallery={() => galleryInputRef.current?.click()}
          onTriggerFiles={() => fileInputRef.current?.click()}
        />
      )}

      {hasOpenedReader && (
        <Suspense fallback={null}>
          <FileReaderModal
            file={activeReadingFile}
            isOpen={isReaderOpen}
            onClose={() => {
              setIsReaderOpen(false);
              setActiveReadingFile(null);
            }}
            onDeleteFile={handleDeleteFile}
            data={data}
            updateData={updateData}
          />
        </Suspense>
      )}
    </div>
  );
}
