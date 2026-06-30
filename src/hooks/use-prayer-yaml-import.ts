'use client';

import { useState, useMemo, useCallback } from 'react';
import type { DragEvent } from 'react';
import { extractCampaignFromFilename, parsePrayerFiles } from '@/lib/utils/prayer-yaml';
import type { ParsedPrayerFile, PrayerYamlParseError } from '@/lib/utils/prayer-yaml';
import { buildPrayerDeeplink } from '@/lib/utils/prayer-deeplink';
import { buildPrayerLiquidTemplate } from '@/lib/utils/prayer-liquid';

const BEACON_DEEPLINK_MAX_LENGTH = 255;

type ImportedPrayer = ParsedPrayerFile;

export interface ComputedPrayer {
  language: string;
  languageName: string;
  title: string;
  description: string;
  filename: string;
  campaign: string;
  deeplink: string;
  deeplinkLength: number;
  exceedsBeaconLimit: boolean;
}

interface UsePrayerYamlImportProps {
  utmMedium: string;
  utmSource: string;
  utmCampaign: string;
}

export function usePrayerYamlImport({ utmMedium, utmSource, utmCampaign }: UsePrayerYamlImportProps) {
  const [importedPrayers, setImportedPrayers] = useState<ImportedPrayer[]>([]);
  const [parseErrors, setParseErrors] = useState<PrayerYamlParseError[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);

  const computedPrayers = useMemo<ComputedPrayer[]>(() => {
    return importedPrayers.map((prayer) => {
      const campaign = extractCampaignFromFilename(prayer.filename) || utmCampaign;
      const deeplink = buildPrayerDeeplink({
        title: prayer.title,
        description: prayer.description,
        utmMedium,
        utmSource,
        utmCampaign: campaign,
      });
      return {
        ...prayer,
        campaign,
        deeplink,
        deeplinkLength: deeplink.length,
        exceedsBeaconLimit: deeplink.length > BEACON_DEEPLINK_MAX_LENGTH,
      };
    });
  }, [importedPrayers, utmMedium, utmSource, utmCampaign]);

  const allLinks = useMemo(
    () => computedPrayers.map((p) => ({ language: p.language, deeplink: p.deeplink })),
    [computedPrayers],
  );

  const liquidTemplate = useMemo(() => buildPrayerLiquidTemplate(allLinks), [allLinks]);

  const tsvExport = useMemo(() => {
    const header = 'Language\tLanguage Name\tTitle\tDeeplink\n';
    const rows = computedPrayers
      .map((p) => `${p.language}\t${p.languageName}\t${p.title}\t${p.deeplink}`)
      .join('\n');
    return header + rows;
  }, [computedPrayers]);

  const handleFiles = useCallback(async (files: File[]) => {
    const yamlFiles = files.filter((f) => /\.ya?ml$/i.test(f.name));
    if (yamlFiles.length === 0) return;

    const result = await parsePrayerFiles(yamlFiles);

    setImportedPrayers((prev) => {
      const existingLanguages = new Set(prev.map((p) => p.language));
      const newPrayers = result.parsed.filter((p) => !existingLanguages.has(p.language));
      return [...prev, ...newPrayers];
    });
    setParseErrors((prev) => {
      const existingFilenames = new Set(prev.map((e) => e.filename));
      const newErrors = result.errors.filter((e) => !existingFilenames.has(e.filename));
      return [...prev, ...newErrors];
    });
  }, []);

  const updatePrayerTitle = useCallback((language: string, title: string) => {
    setImportedPrayers((prev) =>
      prev.map((p) => (p.language === language ? { ...p, title } : p)),
    );
  }, []);

  const removePrayer = useCallback((language: string) => {
    setImportedPrayers((prev) => prev.filter((p) => p.language !== language));
  }, []);

  const clearAll = useCallback(() => {
    setImportedPrayers([]);
    setParseErrors([]);
  }, []);

  const handleDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    async (e: DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const files = Array.from(e.dataTransfer.files);
      await handleFiles(files);
    },
    [handleFiles],
  );

  return {
    computedPrayers,
    parseErrors,
    isDragOver,
    allLinks,
    liquidTemplate,
    tsvExport,
    handleFiles,
    updatePrayerTitle,
    removePrayer,
    clearAll,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  };
}
