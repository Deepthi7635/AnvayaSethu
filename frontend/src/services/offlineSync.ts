import { api } from "./api";
import {
  clearPendingHelpdesk,
  clearPendingQueries,
  getOfflineBundle,
  getPendingHelpdesk,
  getPendingQueries,
  saveOfflineBundle,
} from "./offlineDb";

export async function downloadAndSaveOfflineData() {
  const bundle = await api.getOfflineBundle();
  await saveOfflineBundle(bundle);
  localStorage.setItem("anvayasethu_last_sync", bundle.synced_at);
  return bundle;
}

export async function getOfflineSummary() {
  const bundle = await getOfflineBundle();
  const pending = await getPendingQueries();
  const pendingHelpdesk = await getPendingHelpdesk();
  return {
    hasData: Boolean(bundle),
    syncedAt: bundle?.synced_at || localStorage.getItem("anvayasethu_last_sync"),
    pendingCount: pending.length + pendingHelpdesk.length,
  };
}

export async function syncWhenOnline(): Promise<{ syncedQueries: number; syncedHelpdesk: number; syncedBundle: boolean; syncedAt?: string }> {
  let syncedQueries = 0;
  let syncedHelpdesk = 0;
  let syncedBundle = false;
  let syncedAt: string | undefined;

  try {
    const bundle = await downloadAndSaveOfflineData();
    syncedBundle = true;
    syncedAt = bundle.synced_at;
  } catch {
    return { syncedQueries: 0, syncedHelpdesk: 0, syncedBundle: false };
  }

  const pending = await getPendingQueries();
  if (pending.length > 0) {
    for (const item of pending) {
      try {
        await api.sendChat({ message: item.query, language: item.language });
        syncedQueries += 1;
      } catch {
        // stop if network drops again
        break;
      }
    }
    if (syncedQueries === pending.length) {
      await clearPendingQueries();
    }
  }

  const pendingTickets = await getPendingHelpdesk();
  if (pendingTickets.length > 0) {
    for (const ticket of pendingTickets) {
      try {
        await api.createHelpdeskTicket({
          query: ticket.query,
          language: ticket.language,
          category: ticket.category,
        });
        syncedHelpdesk += 1;
      } catch {
        break;
      }
    }
    if (syncedHelpdesk === pendingTickets.length) {
      await clearPendingHelpdesk();
    }
  }

  return { syncedQueries, syncedHelpdesk, syncedBundle, syncedAt };
}
