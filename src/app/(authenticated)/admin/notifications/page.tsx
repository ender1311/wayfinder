'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { useAuth } from '@/providers/AuthProvider';
import { isAllowedGoogleDomain } from '@/lib/auth';
import { PageHero } from '@/components/PageHero';

interface Webhook {
  id?: string;
  webhookUrl: string;
  channelName?: string;
  isActive: boolean;
  createdBy: string;
  createdAt: Date | string | { toDate: () => Date };
}

function formatCreatedAt(val: Date | string | { toDate: () => Date }): string {
  const d =
    val instanceof Date
      ? val
      : typeof val === 'string'
        ? new Date(val)
        : val.toDate();
  return d.toLocaleDateString();
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const isAdmin = isAllowedGoogleDomain(user?.email);
  const t = useTranslations('admin');
  const tCommon = useTranslations('common');

  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newWebhookUrl, setNewWebhookUrl] = useState('');
  const [newChannelName, setNewChannelName] = useState('');
  const [testingWebhookId, setTestingWebhookId] = useState<string | null>(null);
  const [sendingNotifications, setSendingNotifications] = useState(false);

  const loadWebhooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/notifications');

      if (!response.ok) {
        throw new Error(`Failed to load webhooks: ${response.statusText}`);
      }

      const data = await response.json();
      setWebhooks(data.webhooks || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('notifications.errorLoadWebhooks'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (isAdmin) {
      loadWebhooks();
    }
  }, [isAdmin, loadWebhooks]);

  async function addWebhook() {
    if (!newWebhookUrl.trim()) {
      alert(t('notifications.alertUrlRequired'));
      return;
    }

    try {
      const response = await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          webhookUrl: newWebhookUrl.trim(),
          channelName: newChannelName.trim() || undefined,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to add webhook');
      }

      setNewWebhookUrl('');
      setNewChannelName('');
      setShowAddModal(false);
      await loadWebhooks();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to add webhook');
    }
  }

  async function deleteWebhook(webhookId: string) {
    if (!confirm(t('notifications.confirmDelete'))) return;

    try {
      const response = await fetch('/api/admin/notifications', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ webhookId }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete webhook');
      }

      await loadWebhooks();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete webhook');
    }
  }

  async function testWebhook(webhookId: string) {
    setTestingWebhookId(webhookId);
    try {
      const response = await fetch('/api/admin/notifications/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ webhookId }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to send test notification');
      }

      alert(t('notifications.alertTestSuccess'));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to send test notification');
    } finally {
      setTestingWebhookId(null);
    }
  }

  async function sendNotifications() {
    if (!confirm(t('notifications.confirmSend'))) return;

    setSendingNotifications(true);
    try {
      const response = await fetch('/api/admin/notifications/send', {
        method: 'POST',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to send notifications');
      }

      const data = await response.json();
      alert(data.message || t('notifications.alertSendSuccess'));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to send notifications');
    } finally {
      setSendingNotifications(false);
    }
  }

  return (
    <div className="container mx-auto px-4 py-8">
      {!isAdmin ? (
        <div className="yv-banner yv-banner-error">
          <p>{t('notifications.accessDenied')}</p>
        </div>
      ) : (
        <>
          <PageHero
            eyebrow={t('notifications.eyebrow')}
            title={t('notifications.title')}
            description={t('notifications.description')}
          />

          {error && (
            <div className="mb-4 yv-banner yv-banner-error">
              <p>{error}</p>
            </div>
          )}

          <div className="mb-6 flex gap-4">
            <button
              onClick={() => setShowAddModal(true)}
              className="yv-button-brand"
            >
              {t('notifications.addWebhook')}
            </button>
            <button
              onClick={sendNotifications}
              disabled={sendingNotifications}
              className="rounded-[var(--yv-radius-standard)] border border-[rgba(18,18,18,0.4)] bg-transparent px-4 py-2 text-sm font-normal text-charcoal hover:opacity-85 transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sendingNotifications ? t('notifications.sending') : t('notifications.sendNow')}
            </button>
          </div>

          {loading ? (
            <div className="text-center py-8">
              <p className="text-muted">{t('notifications.loadingWebhooks')}</p>
            </div>
          ) : webhooks.length === 0 ? (
            <div className="rounded-[var(--yv-radius-card)] border border-border bg-cream p-8 text-center">
              <p className="text-muted">
                {t('notifications.emptyState')}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {webhooks.map((webhook) => (
                <div
                  key={webhook.id}
                  className="rounded-[var(--yv-radius-card)] border border-border bg-cream p-4 flex items-center justify-between"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium text-charcoal">
                        {webhook.channelName || t('notifications.unnamedChannel')}
                      </h3>
                      {webhook.isActive ? (
                        <span className="rounded-full bg-green-100 text-green-800 text-xs px-2 py-1">{t('notifications.active')}</span>
                      ) : (
                        <span className="rounded-full bg-[rgba(18,18,18,0.06)] text-muted text-xs px-2 py-1">{t('notifications.inactive')}</span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-muted break-all">
                      {webhook.webhookUrl}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {t('notifications.createdBy', { by: webhook.createdBy, date: formatCreatedAt(webhook.createdAt) })}
                    </p>
                  </div>
                  <div className="flex gap-2 ms-4">
                    <button
                      onClick={() => testWebhook(webhook.id!)}
                      disabled={testingWebhookId === webhook.id || !webhook.isActive}
                      className="rounded-[var(--yv-radius-standard)] border border-border px-3 py-1.5 text-sm font-normal text-charcoal hover:bg-[rgba(18,18,18,0.04)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {testingWebhookId === webhook.id ? t('notifications.testing') : t('notifications.test')}
                    </button>
                    <button
                      onClick={() => deleteWebhook(webhook.id!)}
                      className="rounded-[var(--yv-radius-standard)] border border-orange-20 px-3 py-1.5 text-sm font-normal text-orange-40 hover:bg-orange-10 transition-colors"
                    >
                      {t('notifications.delete')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {showAddModal && (
            <div
              className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-title"
              tabIndex={-1}
              onClick={() => setShowAddModal(false)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setShowAddModal(false);
              }}
            >
              <div
                className="bg-cream rounded-[var(--yv-radius-card)] border border-border p-6 max-w-md w-full mx-4"
                onClick={(e) => e.stopPropagation()}
              >
                <h2 id="modal-title" className="text-xl font-semibold mb-4 text-charcoal">
                  {t('notifications.modalTitle')}
                </h2>
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="webhook-url"
                      className="block text-sm font-medium text-charcoal mb-1"
                    >
                      {t('notifications.webhookUrlLabel')}
                    </label>
                    <input
                      id="webhook-url"
                      type="url"
                      value={newWebhookUrl}
                      onChange={(e) => setNewWebhookUrl(e.target.value)}
                      placeholder="https://prod-XX.westus.logic.azure.com:443/workflows/..."
                      className="w-full rounded-[var(--yv-radius-standard)] border border-border px-3 py-2 text-sm text-charcoal bg-cream"
                    />
                    <p className="mt-1 text-xs text-muted">
                      {t('notifications.webhookUrlHint')}
                    </p>
                  </div>
                  <div>
                    <label
                      htmlFor="channel-name"
                      className="block text-sm font-medium text-charcoal mb-1"
                    >
                      {t('notifications.channelNameLabel')}
                    </label>
                    <input
                      id="channel-name"
                      type="text"
                      value={newChannelName}
                      onChange={(e) => setNewChannelName(e.target.value)}
                      placeholder={t('notifications.channelNamePlaceholder')}
                      className="w-full rounded-[var(--yv-radius-standard)] border border-border px-3 py-2 text-sm text-charcoal bg-cream"
                    />
                  </div>
                </div>
                <div className="mt-6 flex gap-3 justify-end">
                  <button
                    onClick={() => setShowAddModal(false)}
                    className="rounded-[var(--yv-radius-standard)] border border-border px-4 py-2 text-sm font-normal text-charcoal hover:bg-[rgba(18,18,18,0.04)] transition-colors"
                  >
                    {tCommon('cancel')}
                  </button>
                  <button
                    onClick={addWebhook}
                    className="rounded-[var(--yv-radius-standard)] bg-ink px-4 py-2 text-sm font-normal text-off-white shadow-[var(--yv-inset-button)] hover:opacity-90 transition-opacity"
                  >
                    {t('notifications.add')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
