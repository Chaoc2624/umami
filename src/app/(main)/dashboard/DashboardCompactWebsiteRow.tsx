'use client';
import type { DragControls } from 'motion/react';
import Link from 'next/link';
import { Favicon } from '@/components/common/Favicon';
import {
  useDateRange,
  useMessages,
  useNavigation,
  useTimezone,
  useWebsiteQuery,
} from '@/components/hooks';
import { useWebsiteStatsQuery } from '@/components/hooks/queries/useWebsiteStatsQuery';
import { ArrowRight, Globe, GripVertical } from '@/components/icons';
import { decodePunycodeDomain, formatLongNumber, formatShortTime } from '@/lib/format';
import type { BoardComponentConfig } from '@/lib/types';
import styles from './DashboardCompactWebsiteRow.module.css';

interface CompactMetric {
  key: string;
  label: string;
  value: number;
  change: number;
  formatValue: (n: number) => string;
  reverseColors?: boolean;
}

export function DashboardCompactWebsiteRow({
  component,
  websiteId,
  dragControls,
  isDragging,
}: {
  component: BoardComponentConfig;
  websiteId: string;
  dragControls: DragControls;
  isDragging: boolean;
}) {
  const { timezone } = useTimezone();
  const { isAllTime, dateCompare, hasComparison } = useDateRange({ timezone });
  const { t, labels, messages, getErrorMessage } = useMessages();
  const { renderUrl } = useNavigation();

  const { data: website, error: websiteError } = useWebsiteQuery(websiteId);
  const websiteStatus = (websiteError as { status?: number } | null)?.status;
  const isUnavailable = websiteStatus === 401 || websiteStatus === 404;

  const { data, isLoading, isFetching, error } = useWebsiteStatsQuery({
    websiteId: isUnavailable ? '' : websiteId,
    compare: component.props?.compareMode ? dateCompare?.compare : undefined,
  });

  const displayTitle = component.title || website?.name || '';
  const decodedDomain = website?.domain ? decodePunycodeDomain(website.domain) : '';
  const showDomain =
    !!decodedDomain && decodedDomain.trim().toLowerCase() !== displayTitle.trim().toLowerCase();

  const { pageviews, visitors, visits, bounces, totaltime, comparison } = data || {};
  const showChange = !isAllTime && hasComparison;

  const metricLabels = [
    { key: 'visitors', label: t(labels.visitors) },
    { key: 'visits', label: t(labels.visits) },
    { key: 'views', label: t(labels.views) },
    { key: 'bounceRate', label: t(labels.bounceRate) },
    { key: 'visitDuration', label: t(labels.visitDuration) },
  ];

  const metrics: CompactMetric[] | null = data
    ? [
        {
          key: 'visitors',
          label: t(labels.visitors),
          value: visitors,
          change: visitors - comparison.visitors,
          formatValue: formatLongNumber,
        },
        {
          key: 'visits',
          label: t(labels.visits),
          value: visits,
          change: visits - comparison.visits,
          formatValue: formatLongNumber,
        },
        {
          key: 'views',
          label: t(labels.views),
          value: pageviews,
          change: pageviews - comparison.pageviews,
          formatValue: formatLongNumber,
        },
        {
          key: 'bounceRate',
          label: t(labels.bounceRate),
          value: (Math.min(visits, bounces) / visits) * 100,
          change:
            (Math.min(visits, bounces) / visits) * 100 -
            (Math.min(comparison.visits, comparison.bounces) / comparison.visits) * 100,
          formatValue: n => `${Math.round(+n)}%`,
          reverseColors: true,
        },
        {
          key: 'visitDuration',
          label: t(labels.visitDuration),
          value: totaltime / visits,
          change: totaltime / visits - comparison.totaltime / comparison.visits,
          formatValue: n =>
            `${+n < 0 ? '-' : ''}${formatShortTime(Math.abs(~~n), ['m', 's'], ' ')}`,
        },
      ]
    : null;

  const errorMessage = getErrorMessage(error);
  const showSkeleton = !metrics && (isLoading || isFetching) && !errorMessage && !isUnavailable;

  return (
    <div className={`${styles.rowCard} ${isDragging ? styles.dragging : ''}`}>
      <div className={styles.siteSection}>
        <button
          type="button"
          className={styles.dragHandle}
          aria-label={displayTitle || t(labels.website)}
          onPointerDown={e => {
            e.preventDefault();
            dragControls.start(e);
          }}
        >
          <GripVertical size={16} aria-hidden="true" />
        </button>

        <Link href={renderUrl(`/websites/${websiteId}`)} className={styles.siteLink}>
          <span className={styles.faviconWrap}>
            {website?.domain ? (
              <Favicon domain={website.domain} />
            ) : (
              <Globe size={15} aria-hidden="true" />
            )}
          </span>
          <span className={styles.siteMeta}>
            <span className={styles.siteTitle} title={displayTitle}>
              {displayTitle || t(labels.website)}
            </span>
            {showDomain && (
              <span className={styles.siteDomain} title={decodedDomain}>
                {decodedDomain}
              </span>
            )}
          </span>
        </Link>
      </div>

      {isUnavailable || errorMessage ? (
        <div className={styles.statusMessage}>{errorMessage || t(messages.error)}</div>
      ) : showSkeleton ? (
        <div className={styles.metricsGrid}>
          {metricLabels.map(({ key, label }) => (
            <div key={key} className={styles.metricCell}>
              <span className={styles.metricLabel}>{label}</span>
              <span className={styles.skeletonValue} />
            </div>
          ))}
        </div>
      ) : (
        <div className={`${styles.metricsGrid} ${isFetching ? styles.fetching : ''}`}>
          {(metrics ?? []).map(({ key, label, value, change, formatValue, reverseColors }) => {
            const safeValue = Number(value) || 0;
            const diff = value - change;
            const pct = diff !== 0 ? ((value - diff) / diff) * 100 : value !== 0 ? 100 : 0;
            const safePct = Number(pct) || 0;

            const neutral = change === 0 || Number.isNaN(change);
            const positive = change > 0;
            const negative = change < 0;
            const good = reverseColors ? negative : positive;
            const pillToneClass = neutral
              ? styles.changeNeutral
              : good
                ? styles.changePositive
                : styles.changeNegative;

            return (
              <div key={key} className={styles.metricCell}>
                <span className={styles.metricLabel}>{label}</span>
                <div className={styles.metricValueRow}>
                  <span
                    className={styles.metricValue}
                    title={Number.isFinite(value) ? String(value) : undefined}
                  >
                    {formatValue(safeValue)}
                  </span>
                  {showChange && (
                    <span
                      className={`${styles.changePill} ${pillToneClass}`}
                      title={formatValue(Number.isFinite(change) ? change : 0)}
                    >
                      {!neutral && (
                        <ArrowRight
                          size={10}
                          aria-hidden="true"
                          className={positive ? styles.changeArrowUp : styles.changeArrowDown}
                        />
                      )}
                      <span>{`${Math.abs(~~safePct)}%`}</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
