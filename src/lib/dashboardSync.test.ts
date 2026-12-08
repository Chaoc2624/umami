import { describe, expect, test } from 'vitest';
import {
  AUTO_WEBSITE_COL_PREFIX,
  AUTO_WEBSITE_ROW_PREFIX,
  type DashboardSyncWebsite,
  isSingleWebsiteMetricsBarRow,
  syncDashboardWebsites,
} from '@/lib/dashboardSync';
import type { BoardRow } from '@/lib/types';

const siteA: DashboardSyncWebsite = { id: 'site-a', name: 'Site A', domain: 'a.example.com' };
const siteB: DashboardSyncWebsite = { id: 'site-b', name: 'Site B', domain: 'b.example.com' };
const siteC: DashboardSyncWebsite = { id: 'site-c', name: 'Site C', domain: 'c.example.com' };

describe('syncDashboardWebsites', () => {
  test('populates deterministic WebsiteMetricsBar rows for an empty dashboard', () => {
    const first = syncDashboardWebsites(undefined, [siteA, siteB]);
    const second = syncDashboardWebsites([], [siteA, siteB]);

    expect(first).toEqual([
      {
        id: `${AUTO_WEBSITE_ROW_PREFIX}site-a`,
        columns: [
          {
            id: `${AUTO_WEBSITE_COL_PREFIX}site-a`,
            size: 100,
            component: {
              type: 'WebsiteMetricsBar',
              title: 'Site A',
              entityType: 'website',
              entityId: 'site-a',
              description: '',
            },
          },
        ],
      },
      {
        id: `${AUTO_WEBSITE_ROW_PREFIX}site-b`,
        columns: [
          {
            id: `${AUTO_WEBSITE_COL_PREFIX}site-b`,
            size: 100,
            component: {
              type: 'WebsiteMetricsBar',
              title: 'Site B',
              entityType: 'website',
              entityId: 'site-b',
              description: '',
            },
          },
        ],
      },
    ]);
    expect(second).toEqual(first);
  });

  test('preserves existing order and custom titles while appending missing websites', () => {
    const existingRows: BoardRow[] = [
      {
        id: 'custom-row-b',
        columns: [
          {
            id: 'custom-col-b',
            size: 100,
            component: {
              type: 'WebsiteMetricsBar',
              title: '3D Print',
              entityType: 'website',
              entityId: 'site-b',
              description: '',
            },
          },
        ],
      },
      {
        id: 'custom-row-a',
        columns: [
          {
            id: 'custom-col-a',
            size: 100,
            component: {
              type: 'WebsiteMetricsBar',
              title: 'AUV',
              entityType: 'website',
              entityId: 'site-a',
              description: '',
            },
          },
        ],
      },
    ];

    const result = syncDashboardWebsites(existingRows, [siteA, siteB, siteC]);

    expect(result.map(row => row.id)).toEqual([
      'custom-row-b',
      'custom-row-a',
      `${AUTO_WEBSITE_ROW_PREFIX}site-c`,
    ]);
    expect(result[0].columns[0].component?.title).toBe('3D Print');
    expect(result[1].columns[0].component?.title).toBe('AUV');
    expect(result[2].columns[0].component?.title).toBe('Site C');
  });

  test('removes single-column WebsiteMetricsBar rows for deleted websites', () => {
    const existingRows: BoardRow[] = [
      {
        id: 'deleted-row',
        columns: [
          {
            id: 'deleted-col',
            size: 100,
            component: {
              type: 'WebsiteMetricsBar',
              title: 'Old Site',
              entityType: 'website',
              entityId: 'deleted-site',
            },
          },
        ],
      },
      {
        id: 'legacy-deleted-row',
        columns: [
          {
            id: 'legacy-deleted-col',
            size: 100,
            component: {
              type: 'WebsiteMetricsBar',
              title: 'Legacy Deleted',
              websiteId: 'legacy-deleted-site',
            },
          },
        ],
      },
      {
        id: 'keep-row-a',
        columns: [
          {
            id: 'keep-col-a',
            size: 100,
            component: {
              type: 'WebsiteMetricsBar',
              title: 'Keep A',
              websiteId: 'site-a',
            },
          },
        ],
      },
    ];

    const result = syncDashboardWebsites(existingRows, [siteA, siteB]);

    expect(result.map(row => row.id)).toEqual(['keep-row-a', `${AUTO_WEBSITE_ROW_PREFIX}site-b`]);
  });

  test('preserves non-WebsiteMetricsBar, pixel/link, and multi-column rows without duplicating websites', () => {
    const existingRows: BoardRow[] = [
      {
        id: 'text-row',
        columns: [
          {
            id: 'text-col',
            size: 100,
            component: {
              type: 'TextBlock',
              title: 'Notes',
              props: { text: 'Hello' },
            },
          },
        ],
      },
      {
        id: 'pixel-row',
        columns: [
          {
            id: 'pixel-col',
            size: 100,
            component: {
              type: 'WebsiteMetricsBar',
              title: 'Pixel Metrics',
              entityType: 'pixel',
              entityId: 'pixel-1',
            },
          },
        ],
      },
      {
        id: 'multi-col-row',
        columns: [
          {
            id: 'col-1',
            size: 50,
            component: {
              type: 'WebsiteMetricsBar',
              title: 'Site A Inline',
              entityType: 'website',
              entityId: 'site-a',
            },
          },
          {
            id: 'col-2',
            size: 50,
            component: {
              type: 'WebsiteChart',
              title: 'Site A Chart',
              entityType: 'website',
              entityId: 'site-a',
            },
          },
        ],
      },
    ];

    const result = syncDashboardWebsites(existingRows, [siteA, siteB]);

    expect(result.map(row => row.id)).toEqual([
      'text-row',
      'pixel-row',
      'multi-col-row',
      `${AUTO_WEBSITE_ROW_PREFIX}site-b`,
    ]);
    expect(isSingleWebsiteMetricsBarRow(existingRows[0])).toEqual({ matched: false });
    expect(isSingleWebsiteMetricsBarRow(existingRows[1])).toEqual({ matched: false });
    expect(isSingleWebsiteMetricsBarRow(existingRows[2])).toEqual({ matched: false });
  });

  test('returns empty array when user has no websites and no existing rows', () => {
    expect(syncDashboardWebsites(null, [])).toEqual([]);
  });
});
