'use client';
import { Reorder, useDragControls } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BoardViewRow } from '@/app/(main)/boards/[boardId]/BoardViewRow';
import { useBoard, useMessages } from '@/components/hooks';
import { GripVertical } from '@/components/icons';
import { isSingleWebsiteMetricsBarRow } from '@/lib/dashboardSync';
import type { BoardRow } from '@/lib/types';
import { DashboardCompactWebsiteRow } from './DashboardCompactWebsiteRow';
import styles from './DashboardViewBody.module.css';

function DashboardSortableRow({
  row,
  isDragging,
  onDragStart,
  onDragEnd,
}: {
  row: BoardRow;
  isDragging: boolean;
  onDragStart: (rowId: string) => void;
  onDragEnd: () => void;
}) {
  const dragControls = useDragControls();
  const { t, labels } = useMessages();
  const singleWebsiteCheck = isSingleWebsiteMetricsBarRow(row);
  const compactComponent = singleWebsiteCheck.matched ? row.columns[0]?.component : undefined;

  return (
    <Reorder.Item
      as="div"
      value={row}
      dragListener={false}
      dragControls={dragControls}
      className={styles.item}
      style={{ zIndex: isDragging ? 20 : 'auto' }}
      onDragStart={() => onDragStart(row.id)}
      onDragEnd={onDragEnd}
    >
      {compactComponent && singleWebsiteCheck.websiteId ? (
        <DashboardCompactWebsiteRow
          component={compactComponent}
          websiteId={singleWebsiteCheck.websiteId}
          dragControls={dragControls}
          isDragging={isDragging}
        />
      ) : (
        <div className={`${styles.legacyRow} ${isDragging ? styles.legacyDragging : ''}`}>
          <button
            type="button"
            className={styles.legacyDragHandle}
            aria-label={t(labels.dashboard)}
            onPointerDown={e => {
              e.preventDefault();
              dragControls.start(e);
            }}
          >
            <GripVertical size={16} aria-hidden="true" />
          </button>
          <div className={styles.legacyRowContent}>
            <BoardViewRow columns={row.columns} />
          </div>
        </div>
      )}
    </Reorder.Item>
  );
}

export function DashboardViewBody() {
  const { board, reorderRows } = useBoard();
  const boardRows = board?.parameters?.rows ?? [];

  const [orderedRows, setOrderedRows] = useState<BoardRow[]>(boardRows);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartIdsRef = useRef<string[]>([]);
  const latestRowsRef = useRef<BoardRow[]>(boardRows);

  useEffect(() => {
    if (!isDraggingRef.current) {
      latestRowsRef.current = boardRows;
      setOrderedRows(boardRows);
    }
  }, [boardRows]);

  const handleReorder = useCallback((nextRows: BoardRow[]) => {
    latestRowsRef.current = nextRows;
    setOrderedRows(nextRows);
  }, []);

  const handleDragStart = useCallback((rowId: string) => {
    isDraggingRef.current = true;
    dragStartIdsRef.current = latestRowsRef.current.map(row => row.id);
    setDraggingId(rowId);
  }, []);

  const handleDragEnd = useCallback(() => {
    isDraggingRef.current = false;
    setDraggingId(null);

    const prevIds = dragStartIdsRef.current;
    const nextRows = latestRowsRef.current;
    const nextIds = nextRows.map(row => row.id);

    const orderChanged =
      prevIds.length === nextIds.length && prevIds.some((id, index) => id !== nextIds[index]);

    if (orderChanged && reorderRows) {
      reorderRows(nextRows).catch(() => {});
    }
  }, [reorderRows]);

  return (
    <Reorder.Group
      as="div"
      axis="y"
      values={orderedRows}
      onReorder={handleReorder}
      className={styles.list}
    >
      {orderedRows.map(row => (
        <DashboardSortableRow
          key={row.id}
          row={row}
          isDragging={draggingId === row.id}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        />
      ))}
    </Reorder.Group>
  );
}
