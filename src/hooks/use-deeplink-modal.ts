'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useSaveUserLink } from '@/hooks/use-save-user-link';
import { generateQrSvg, downloadQrAsPng } from '@/lib/utils/qr';
import { createLatestRequestGuard } from '@/lib/utils/latest-request';
import { createBranchLink } from '@/lib/utils/branch';

export interface DeeplinkConfig {
  primaryUrl: string;
  branch: {
    campaign: string;
    channel: string;
    feature: string;
    tags: string[];
    data: Record<string, string | number | boolean | null>;
  };
  save: {
    source: 'plan' | 'collection';
    title: string;
  };
  qrFilename: string;
}

export interface DeeplinkModalState {
  qrSvg: string;
  creating: boolean;
  branchUrl: string | null;
  branchError: string | null;
  copied: boolean;
  copiedPrimary: boolean;
  copyPrimaryUrl: () => Promise<void>;
  copyBranchUrl: () => Promise<void>;
  downloadPng: () => void;
  handleCreateBranchLink: () => Promise<void>;
}

export interface DeeplinkModalResult {
  state: DeeplinkModalState;
  qrContainerRef: React.RefObject<HTMLDivElement | null>;
}

export function useDeeplinkModal(
  config: DeeplinkConfig,
  userId: string | undefined,
): DeeplinkModalResult {
  const { mutateAsync: saveUserLink } = useSaveUserLink();
  const [qrSvg, setQrSvg] = useState('');
  const qrContainerRef = useRef<HTMLDivElement>(null);
  const [creating, setCreating] = useState(false);
  const [branchUrl, setBranchUrl] = useState<string | null>(null);
  const [branchError, setBranchError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedPrimary, setCopiedPrimary] = useState(false);
  const copyPrimaryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyBranchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const branchRequestGuard = useRef(createLatestRequestGuard());

  useEffect(() => {
    return () => {
      if (copyPrimaryTimerRef.current) clearTimeout(copyPrimaryTimerRef.current);
      if (copyBranchTimerRef.current) clearTimeout(copyBranchTimerRef.current);
    };
  }, []);

  // Generate QR code when primary URL changes. Guard against out-of-order
  // resolutions so a stale URL's QR can't overwrite the current one.
  useEffect(() => {
    if (!config.primaryUrl) return;
    let cancelled = false;
    generateQrSvg(config.primaryUrl, 160).then((svg) => {
      if (!cancelled) setQrSvg(svg);
    });
    return () => {
      cancelled = true;
    };
  }, [config.primaryUrl]);

  const copyPrimaryUrl = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(config.primaryUrl);
      setCopiedPrimary(true);
      if (copyPrimaryTimerRef.current) clearTimeout(copyPrimaryTimerRef.current);
      copyPrimaryTimerRef.current = setTimeout(() => setCopiedPrimary(false), 1500);
    } catch {
      // No-op for clipboard failures
    }
  }, [config.primaryUrl]);

  const copyBranchUrl = useCallback(async () => {
    if (!branchUrl) return;
    try {
      await navigator.clipboard.writeText(branchUrl);
      setCopied(true);
      if (copyBranchTimerRef.current) clearTimeout(copyBranchTimerRef.current);
      copyBranchTimerRef.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // No-op for clipboard failures
    }
  }, [branchUrl]);

  const downloadPng = useCallback(() => {
    if (!qrContainerRef.current) return;
    downloadQrAsPng(qrContainerRef.current, config.qrFilename);
  }, [config.qrFilename]);

  const handleCreateBranchLink = useCallback(async () => {
    const isCurrent = branchRequestGuard.current.start();
    setCreating(true);
    setBranchError(null);
    setBranchUrl(null);

    try {
      const result = await createBranchLink({
        fallbackUrl: config.primaryUrl,
        campaign: config.branch.campaign,
        channel: config.branch.channel,
        feature: config.branch.feature,
        tags: config.branch.tags,
        data: config.branch.data,
      });
      if (!isCurrent()) return;

      setBranchUrl(result.url);
      const newSvg = await generateQrSvg(result.url, 160);
      if (!isCurrent()) return;
      setQrSvg(newSvg);
      setCopied(false);

      if (userId) {
        await saveUserLink({
          branchUrl: result.url,
          branchLinkId: result.branchLinkId ?? null,
          fallbackUrl: config.primaryUrl,
          campaign: config.branch.campaign,
          channel: config.branch.channel,
          feature: config.branch.feature,
          tags: config.branch.tags,
          data: config.branch.data,
          source: config.save.source,
          title: config.save.title,
        });
      }
    } catch (err) {
      if (isCurrent()) setBranchError(err instanceof Error ? err.message : String(err));
    } finally {
      if (isCurrent()) setCreating(false);
    }
  }, [config, userId, saveUserLink]);

  return {
    state: {
      qrSvg,
      creating,
      branchUrl,
      branchError,
      copied,
      copiedPrimary,
      copyPrimaryUrl,
      copyBranchUrl,
      downloadPng,
      handleCreateBranchLink,
    },
    qrContainerRef,
  };
}
