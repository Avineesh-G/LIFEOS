import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Sparkle, 
  DownloadSimple, 
  CheckCircle, 
  WarningCircle, 
  ArrowRight, 
  ShieldCheck, 
  ArrowClockwise, 
  X,
  DeviceMobile,
  CircleNotch,
  GithubLogo,
} from '@phosphor-icons/react';
import { OFFICIAL_DEVELOPER_GITHUB } from '../data/appUpdates';
import { 
  checkForAppUpdate, 
  startApkUpdate, 
  checkCanInstallApk, 
  openInstallSettings, 
  installVerifiedApk,
  isNativeAndroid,
  CURRENT_VERSION_NAME,
  CURRENT_VERSION_CODE,
  AppVersionInfo,
  DownloadProgressEvent,
  VERCEL_APK_URL
} from '../utils/updater';
import { sendUpdateAvailableNotification } from '../utils/notifications';
import { registerDismissible } from '../utils/backNavigation';

interface InAppUpdateModalProps {
  forceOpen?: boolean;
  onClose?: () => void;
}

const SNOOZE_TIME_KEY = 'lifeos_update_snoozed_time';
const SNOOZE_VERSION_KEY = 'lifeos_update_snoozed_version';
const SNOOZE_DURATION_MS = 24 * 60 * 60 * 1000; // 24h cooldown per dismissed version
let autoCheckCompletedThisSession = false;

export default function InAppUpdateModal({ forceOpen = false, onClose }: InAppUpdateModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState<AppVersionInfo | null>(null);
  const [installedVersionName, setInstalledVersionName] = useState<string>(CURRENT_VERSION_NAME);
  const [installedVersionCode, setInstalledVersionCode] = useState<number>(CURRENT_VERSION_CODE);
  const [status, setStatus] = useState<'idle' | 'checking' | 'permission_needed' | 'downloading' | 'installing' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [bytesRead, setBytesRead] = useState(0);
  const [totalBytes, setTotalBytes] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusNotice, setStatusNotice] = useState('');

  useEffect(() => {
    if (isOpen) {
      return registerDismissible('in-app-update-modal', () => {
        if (status !== 'downloading' && status !== 'installing') {
          setIsOpen(false);
          if (onClose) onClose();
          return true;
        }
        return false;
      });
    }
  }, [isOpen, status, onClose]);

  const autoRetryDoneRef = useRef(false);
  const isResumingRef = useRef(false);

  useEffect(() => {
    let timer: NodeJS.Timeout;

    const runAutoCheck = async () => {
      if (autoCheckCompletedThisSession) return;
      autoCheckCompletedThisSession = true;

      try {
        const res = await checkForAppUpdate();
        setInstalledVersionName(res.currentVersion);
        setInstalledVersionCode(res.currentVersionCode);

        if (!res.hasUpdate || !res.remoteVersion || res.remoteVersion.versionCode <= res.currentVersionCode) {
          return;
        }

        // Respect per-version 24h snooze written when the user dismisses the modal
        try {
          const snoozedAt = Number(localStorage.getItem(SNOOZE_TIME_KEY) || '0');
          const snoozedVersion = Number(localStorage.getItem(SNOOZE_VERSION_KEY) || '0');
          if (
            snoozedVersion === res.remoteVersion.versionCode &&
            snoozedAt > 0 &&
            Date.now() - snoozedAt < SNOOZE_DURATION_MS
          ) {
            return;
          }
        } catch {
          // Ignore storage read errors
        }

        setRemoteVersion(res.remoteVersion);
        setStatus('idle');
        setIsOpen(true);

        sendUpdateAvailableNotification(
          res.currentVersion,
          res.remoteVersion.versionName,
          res.remoteVersion.releaseNotes
        );

        window.dispatchEvent(
          new CustomEvent('lifeos-show-notification-banner', {
            detail: {
              id: `update_${res.remoteVersion.versionCode}`,
              title: `Update Available: LifeOS v${res.remoteVersion.versionName}`,
              message: 'A newer version of LifeOS is available with new features and performance enhancements.',
              details: res.remoteVersion.releaseNotes,
              type: 'update',
              actionLabel: 'Update Now',
              onAction: () => {
                setIsOpen(true);
              },
            },
          })
        );
      } catch (err) {
        console.warn('[InAppUpdateModal] Auto check failed:', err);
      }
    };

    timer = setTimeout(runAutoCheck, 1100);

    const handleManualTrigger = async (event?: any) => {
      if (event?.detail?.remoteVersion) {
        setRemoteVersion(event.detail.remoteVersion);
        setStatus('idle');
        autoRetryDoneRef.current = false;
        setIsOpen(true);
        return;
      }
      setStatus('checking');
      setIsOpen(true);
      try {
        const res = await checkForAppUpdate();
        setInstalledVersionName(res.currentVersion);
        setInstalledVersionCode(res.currentVersionCode);
        if (res.remoteVersion) {
          setRemoteVersion(res.remoteVersion);
        }
      } catch (e) {
        console.warn('Manual update check failed', e);
      } finally {
        setStatus('idle');
      }
    };

    window.addEventListener('lifeos-open-updater', handleManualTrigger);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('lifeos-open-updater', handleManualTrigger);
    };
  }, []);

  useEffect(() => {
    const handleResumeCheck = async () => {
      if (status !== 'permission_needed' || isResumingRef.current) return;
      isResumingRef.current = true;

      try {
        const canInstall = await checkCanInstallApk();
        if (canInstall) {
          setStatusNotice('Permission granted! Proceeding with update...');
          const installRes = await installVerifiedApk();
          if (installRes.success && !installRes.needPermission) {
            setStatus('installing');
          } else {
            executeDownload();
          }
        }
      } catch (e) {
        console.warn('Error checking install permission on resume', e);
      } finally {
        isResumingRef.current = false;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        handleResumeCheck();
      }
    };

    window.addEventListener('focus', handleResumeCheck);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('focus', handleResumeCheck);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [status, remoteVersion]);

  useEffect(() => {
    if (forceOpen) {
      setIsOpen(true);
    }
  }, [forceOpen]);

  const handleDismiss = () => {
    try {
      localStorage.setItem(SNOOZE_TIME_KEY, Date.now().toString());
      if (remoteVersion?.versionCode) {
        localStorage.setItem(SNOOZE_VERSION_KEY, String(remoteVersion.versionCode));
      }
    } catch {
      // Ignore storage write errors
    }
    setIsOpen(false);
    if (onClose) onClose();
  };

  const executeDownload = async () => {
    if (!remoteVersion) return;

    setErrorMessage('');
    setStatusNotice('');
    setStatus('downloading');
    setProgress(0);
    setBytesRead(0);
    setTotalBytes(remoteVersion.apkSizeBytes || 14404380);

    await startApkUpdate(
      remoteVersion,
      (ev: DownloadProgressEvent) => {
        if (ev.progress >= 0) {
          setProgress(ev.progress);
        }
        setBytesRead(ev.bytesRead);
        if (ev.totalBytes > 0) {
          setTotalBytes(ev.totalBytes);
        }

        if (ev.progress >= 100) {
          setStatus('installing');
        }
      },
      (err: string, isChecksumError?: boolean) => {
        console.error('Update error encountered:', err, 'checksum:', isChecksumError);

        if (isChecksumError && !autoRetryDoneRef.current) {
          autoRetryDoneRef.current = true;
          setStatusNotice('Download was corrupted, retrying automatically...');
          setTimeout(() => {
            executeDownload();
          }, 1500);
          return;
        }

        setErrorMessage(isChecksumError ? 'Downloaded file was corrupted (integrity check failed).' : err);
        setStatus('error');
      },
      () => {
        setStatus('permission_needed');
      }
    );
  };

  const hasUpdate = remoteVersion ? remoteVersion.versionCode > installedVersionCode : false;

  const handleStartUpdate = async () => {
    if (!remoteVersion || !hasUpdate) return;

    setErrorMessage('');
    setStatusNotice('');

    if (isNativeAndroid()) {
      const canInstall = await checkCanInstallApk();
      if (!canInstall) {
        setStatus('permission_needed');
        return;
      }
    }

    await executeDownload();
  };

  const handleCheckAgain = async () => {
    setStatus('checking');
    try {
      const res = await checkForAppUpdate();
      setInstalledVersionName(res.currentVersion);
      setInstalledVersionCode(res.currentVersionCode);
      if (res.remoteVersion) {
        setRemoteVersion(res.remoteVersion);
      }
    } catch (e) {
      console.warn('Refresh update check failed', e);
    } finally {
      setStatus('idle');
    }
  };

  const handleGrantPermission = async () => {
    await openInstallSettings();
  };

  const handleManualDownload = () => {
    const downloadUrl = remoteVersion?.apkUrl && remoteVersion.apkUrl.startsWith('http')
      ? remoteVersion.apkUrl
      : VERCEL_APK_URL;
    window.open(downloadUrl, '_system');
  };

  const formatMB = (bytes: number) => {
    if (!bytes || bytes <= 0) return '0.0 MB';
    return (bytes / 1000000).toFixed(1) + ' MB';
  };

  if (!isOpen) return null;

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 select-none">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/85"
          onClick={status === 'downloading' || status === 'installing' ? undefined : handleDismiss}
        />

        {/* Natural Liquid Glass Modal Card */}
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Application update"
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          className="relative w-full max-w-[400px] max-h-[90dvh] overflow-y-auto overflow-x-hidden rounded-[28px] liquid-sheet border-none shadow-[0_24px_64px_rgba(0,0,0,0.95)] z-10"
        >
          {/* Header */}
          <div className="p-6 pb-4 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-2xl glass-tile flex items-center justify-center shrink-0"
                style={{ color: 'var(--app-accent-text, #93C5FD)' }}
              >
                {hasUpdate ? (
                  <DownloadSimple size={24} weight="duotone" />
                ) : (
                  <CheckCircle size={24} weight="fill" />
                )}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white tracking-tight">
                    {hasUpdate ? 'LifeOS Update' : 'LifeOS Up to Date'}
                  </h3>
                  <span
                    className="text-[11px] font-semibold px-2 py-0.5 rounded-full glass-flat"
                    style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                  >
                    v{hasUpdate ? (remoteVersion?.versionName || 'New') : installedVersionName}
                  </span>
                </div>
                <p className="text-xs text-white/50 mt-0.5">
                  {hasUpdate ? 'Direct In-App Auto-Updater' : 'Latest Release Installed'}
                </p>
              </div>
            </div>

            {status !== 'downloading' && status !== 'installing' && (
              <button
                onClick={handleDismiss}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white/60 hover:text-white glass-flat active:scale-95 transition-[transform,opacity,background-color,color] shrink-0 cursor-pointer"
                aria-label="Close"
              >
                <X size={16} weight="bold" />
              </button>
            )}
          </div>

          {/* Body Content */}
          <div className="px-6 pb-6 pt-1 space-y-4">
            {/* Version Card */}
            {hasUpdate ? (
              <div className="p-4 rounded-2xl glass-tile space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-medium text-white/50 uppercase tracking-wider">
                      Current
                    </span>
                    <span className="text-sm font-semibold text-white">
                      v{installedVersionName}
                    </span>
                  </div>

                  <div
                    className="w-7 h-7 rounded-full glass-flat flex items-center justify-center"
                    style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                  >
                    <ArrowRight size={14} weight="bold" />
                  </div>

                  <div className="flex flex-col items-end gap-0.5">
                    <span
                      className="text-[11px] font-medium uppercase tracking-wider"
                      style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                    >
                      Latest
                    </span>
                    <span
                      className="text-sm font-bold"
                      style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                    >
                      v{remoteVersion?.versionName || CURRENT_VERSION_NAME}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/5 flex items-center justify-between text-xs text-white/50">
                  <span className="flex items-center gap-1.5 font-medium">
                    <DownloadSimple size={14} className="shrink-0" style={{ color: 'var(--app-accent-text, #93C5FD)' }} />
                    Download Size
                  </span>
                  <span className="font-semibold text-white/80">
                    {remoteVersion?.apkSize || '14.4 MB'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl glass-tile flex items-center justify-between">
                <div className="flex items-center gap-2.5" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>
                  <ShieldCheck size={20} weight="fill" className="shrink-0" />
                  <span className="text-xs font-semibold text-white/90">
                    Version {CURRENT_VERSION_NAME} (Build {CURRENT_VERSION_CODE})
                  </span>
                </div>
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full glass-flat uppercase tracking-wider"
                  style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                >
                  Latest
                </span>
              </div>
            )}

            {/* Status Views */}
            {status === 'checking' ? (
              <div className="py-6 text-center space-y-3">
                <CircleNotch size={32} weight="bold" className="animate-spin mx-auto" style={{ color: 'var(--app-accent-text, #93C5FD)' }} />
                <div>
                  <h4 className="text-sm font-semibold text-white">Checking for Updates...</h4>
                  <p className="text-xs text-white/50 mt-0.5">Connecting to LifeOS release server</p>
                </div>
              </div>
            ) : status === 'permission_needed' ? (
              <div className="p-4 rounded-2xl glass-tile space-y-3">
                <div className="flex items-start gap-3">
                  <div
                    className="w-8 h-8 rounded-xl glass-flat flex items-center justify-center shrink-0"
                    style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                  >
                    <DeviceMobile size={18} weight="bold" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>Permission Required</h4>
                    <p className="text-xs text-white/70 mt-1 leading-relaxed">
                      LifeOS needs permission to install its own updates. You'll only need to grant this once.
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleGrantPermission}
                  className="w-full py-3 px-4 rounded-2xl glass-tile hover:bg-white/[0.12] active:bg-white/[0.18] font-bold text-xs flex items-center justify-center gap-2 active:scale-98 transition-[transform,opacity,background-color,color] cursor-pointer"
                  style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                >
                  <ShieldCheck size={16} weight="bold" />
                  <span>Grant Permission</span>
                </button>
              </div>
            ) : status === 'downloading' ? (
              <div className="space-y-3 py-1">
                {statusNotice && (
                  <div
                    className="p-2.5 rounded-2xl glass-tile text-xs flex items-center gap-2"
                    style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                  >
                    <ArrowClockwise size={14} className="animate-spin shrink-0" />
                    <span>{statusNotice}</span>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <DownloadSimple size={16} className="animate-bounce" style={{ color: 'var(--app-accent-text, #93C5FD)' }} />
                    <span className="text-xs font-medium text-white/90">Downloading LifeOS.apk</span>
                  </div>
                  <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>
                    {progress >= 0 ? `${progress}%` : 'Connecting...'}
                  </span>
                </div>

                {/* Glass Progress Bar (GPU scaleX, zero width reflow) */}
                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full w-full rounded-full transition-transform duration-300 origin-left"
                    style={{
                      transform: `scaleX(${Math.max(0, Math.min(1, progress / 100))})`,
                      backgroundColor: 'var(--app-accent-text, #93C5FD)',
                    }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-white/50">
                  <span>In-App Download</span>
                  <span className="tabular-nums">
                    {`${formatMB(bytesRead)} / ${formatMB(totalBytes > 0 ? totalBytes : (remoteVersion?.apkSizeBytes || 14404380))}`}
                  </span>
                </div>
              </div>
            ) : status === 'installing' ? (
              <div className="p-5 rounded-2xl glass-tile text-center space-y-2 py-5">
                <CircleNotch size={32} weight="bold" className="animate-spin mx-auto" style={{ color: 'var(--app-accent-text, #93C5FD)' }} />
                <h4 className="text-sm font-semibold" style={{ color: 'var(--app-accent-text, #93C5FD)' }}>Launching Package Installer...</h4>
                <p className="text-xs text-white/50">Tap "Update" on the system prompt appearing on your screen.</p>
              </div>
            ) : status === 'error' ? (
              <div className="p-4 rounded-2xl glass-tile space-y-3">
                <div className="flex items-start gap-2.5 text-[var(--app-accent-text,#93C5FD)]">
                  <WarningCircle size={18} weight="bold" className="shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold text-[var(--app-accent-text,#93C5FD)]">Update Interrupted</h4>
                    <p className="text-xs text-white/70 mt-0.5 leading-relaxed">
                      {errorMessage || 'Download failed. Please check connection and try again.'}
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleStartUpdate}
                  className="w-full py-2.5 rounded-2xl glass-tile hover:bg-white/[0.12] active:bg-white/[0.18] text-[var(--app-accent-text,#93C5FD)] text-xs font-bold active:scale-98 transition-[transform,opacity,background-color,color] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowClockwise size={14} weight="bold" />
                  <span>Retry Download</span>
                </button>
              </div>
            ) : hasUpdate ? (
              <div className="space-y-3">
                <div className="text-xs text-white/70 leading-relaxed max-h-32 overflow-y-auto pr-1 space-y-1">
                  <div className="text-white font-semibold flex items-center gap-1.5">
                    <CheckCircle size={14} weight="fill" style={{ color: 'var(--app-accent-text, #93C5FD)' }} />
                    <span>What's New in this Build:</span>
                  </div>
                  <p className="text-[11px] text-white/50 leading-relaxed pl-5">
                    {remoteVersion?.releaseNotes || 'Optimized performance, updated natural glass interfaces, refined navigation, and stability improvements.'}
                  </p>
                </div>
                <a
                  href={OFFICIAL_DEVELOPER_GITHUB}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-2.5 rounded-xl glass-flat hover:bg-white/[0.08] text-xs text-white/80 hover:text-white transition-[transform,opacity,background-color,color] cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <GithubLogo size={16} weight="duotone" style={{ color: 'var(--app-accent-text, #93C5FD)' }} />
                    <span className="font-medium text-[11.5px]">GitHub: Avineesh-G/LIFEOS</span>
                  </div>
                  <ArrowRight size={12} weight="bold" className="text-white/40" />
                </a>
              </div>
            ) : (
              <div className="space-y-3 text-center py-1">
                <p className="text-xs text-white/60 leading-relaxed">
                  You are currently running the latest build of LifeOS with all features and optimizations enabled.
                </p>
                <a
                  href={OFFICIAL_DEVELOPER_GITHUB}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl glass-flat hover:bg-white/[0.08] text-xs text-white/70 hover:text-white transition-[transform,opacity,background-color,color] cursor-pointer"
                >
                  <GithubLogo size={15} weight="duotone" style={{ color: 'var(--app-accent-text, #93C5FD)' }} />
                  <span className="text-[11px]">View on GitHub</span>
                </a>
              </div>
            )}

            {/* Actions */}
            {status === 'idle' && (
              <div className="flex items-center gap-2.5 pt-1">
                {hasUpdate ? (
                  <>
                    <button
                      type="button"
                      onClick={handleDismiss}
                      className="flex-1 py-3 px-4 rounded-2xl glass-tile hover:bg-white/[0.10] text-white/70 hover:text-white text-xs font-medium transition-[transform,opacity,background-color,color] text-center active:scale-98 cursor-pointer"
                    >
                      Later
                    </button>
                    <button
                      type="button"
                      onClick={handleStartUpdate}
                      className="flex-[2] py-3 px-4 rounded-2xl text-white text-xs font-bold active:scale-98 transition-[transform,opacity,background-color,color] flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                      style={{
                        background: 'var(--preset-gradient, linear-gradient(155deg, #1E1E24 0%, #141418 100%))',
                      }}
                    >
                      <DownloadSimple size={16} weight="bold" />
                      <span>Update Now</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleCheckAgain}
                      className="flex-1 py-3 px-4 rounded-2xl glass-tile hover:bg-white/[0.10] text-white/70 hover:text-white text-xs font-medium transition-[transform,opacity,background-color,color] flex items-center justify-center gap-1.5 active:scale-98 cursor-pointer"
                    >
                      <ArrowClockwise size={14} weight="bold" />
                      <span>Check Again</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDismiss}
                      className="flex-[2] py-3 px-4 rounded-2xl glass-tile hover:bg-white/[0.14] text-xs font-bold active:scale-98 transition-[transform,opacity,background-color,color] flex items-center justify-center gap-2 cursor-pointer"
                      style={{ color: 'var(--app-accent-text, #93C5FD)' }}
                    >
                      <CheckCircle size={16} weight="bold" />
                      <span>Got It</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
