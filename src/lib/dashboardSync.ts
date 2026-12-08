import { BOARD_ENTITY_TYPES, getComponentEntity } from '@/lib/boards';
import type { BoardRow } from '@/lib/types';

export interface DashboardSyncWebsite {
  id: string;
  name: string;
  domain?: string | null;
}

export const AUTO_WEBSITE_ROW_PREFIX = 'auto-website-';
export const AUTO_WEBSITE_COL_PREFIX = 'auto-col-';

export function isSingleWebsiteMetricsBarRow(row: BoardRow): {
  matched: boolean;
  websiteId?: string;
} {
  if (!row || !Array.isArray(row.columns) || row.columns.length !== 1) {
    return { matched: false };
  }

  const component = row.columns[0]?.component;
  if (component?.type !== 'WebsiteMetricsBar') {
    return { matched: false };
  }

  const { entityType, entityId } = getComponentEntity(component);
  if (entityType !== BOARD_ENTITY_TYPES.website || !entityId) {
    return { matched: false };
  }

  return { matched: true, websiteId: entityId };
}

export function createAutoWebsiteRow(website: DashboardSyncWebsite): BoardRow {
  return {
    id: `${AUTO_WEBSITE_ROW_PREFIX}${website.id}`,
    columns: [
      {
        id: `${AUTO_WEBSITE_COL_PREFIX}${website.id}`,
        size: 100,
        component: {
          type: 'WebsiteMetricsBar',
          title: website.name,
          entityType: BOARD_ENTITY_TYPES.website,
          entityId: website.id,
          description: '',
        },
      },
    ],
  };
}

export function syncDashboardWebsites(
  existingRows: BoardRow[] | undefined | null,
  websites: DashboardSyncWebsite[],
): BoardRow[] {
  const activeWebsiteIds = new Set(websites.map(website => website.id));
  const seenWebsiteIds = new Set<string>();
  const syncedRows: BoardRow[] = [];

  for (const row of existingRows ?? []) {
    if (!row || !Array.isArray(row.columns)) {
      continue;
    }

    const singleCheck = isSingleWebsiteMetricsBarRow(row);
    if (singleCheck.matched && singleCheck.websiteId) {
      if (!activeWebsiteIds.has(singleCheck.websiteId)) {
        continue;
      }

      seenWebsiteIds.add(singleCheck.websiteId);
      syncedRows.push(row);
      continue;
    }

    for (const column of row.columns) {
      const component = column?.component;
      if (component?.type === 'WebsiteMetricsBar') {
        const { entityType, entityId } = getComponentEntity(component);
        if (
          entityType === BOARD_ENTITY_TYPES.website &&
          entityId &&
          activeWebsiteIds.has(entityId)
        ) {
          seenWebsiteIds.add(entityId);
        }
      }
    }

    syncedRows.push(row);
  }

  for (const website of websites) {
    if (seenWebsiteIds.has(website.id)) {
      continue;
    }

    seenWebsiteIds.add(website.id);
    syncedRows.push(createAutoWebsiteRow(website));
  }

  return syncedRows;
}
