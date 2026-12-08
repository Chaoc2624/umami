'use client';
import { useQueryClient } from '@tanstack/react-query';
import { Loading, useToast } from '@umami/react-zen';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { v4 as uuid } from 'uuid';
import { BoardContext, type LayoutGetter } from '@/app/(main)/boards/BoardProvider';
import { getComponentDefinition } from '@/app/(main)/boards/boardComponentRegistry';
import { useApi, useDashboardQuery, useMessages, useModified } from '@/components/hooks';
import { BOARD_TYPES } from '@/lib/boards';
import type { Board, BoardParameters, BoardRow } from '@/lib/types';

const createDefaultBoard = (): Partial<Board> => ({
  type: BOARD_TYPES.dashboard,
  name: '',
  description: '',
  parameters: {
    rows: [{ id: uuid(), columns: [{ id: uuid(), component: null }] }],
  },
});

function sanitizeBoardParameters(parameters?: BoardParameters): BoardParameters | undefined {
  if (!parameters?.rows) {
    return parameters;
  }

  return {
    ...parameters,
    rows: parameters.rows.map(row => ({
      ...row,
      columns: row.columns.map(column => {
        if (column.component && !getComponentDefinition(column.component.type)) {
          return {
            ...column,
            component: null,
          };
        }

        return column;
      }),
    })),
  };
}

export function DashboardProvider({
  editing = false,
  children,
}: {
  editing?: boolean;
  children: ReactNode;
}) {
  const { data, isFetching, isLoading } = useDashboardQuery();
  const { post, useMutation } = useApi();
  const queryClient = useQueryClient();
  const { touch } = useModified();
  const { toast } = useToast();
  const { t, labels, messages } = useMessages();
  const initialBoard = data ?? createDefaultBoard();
  const [board, setBoard] = useState<Partial<Board>>(initialBoard);
  const boardRef = useRef<Partial<Board>>(initialBoard);
  const lastConfirmedBoardRef = useRef<Partial<Board>>(initialBoard);
  const reorderSeqRef = useRef(0);
  const layoutGetterRef = useRef<LayoutGetter | null>(null);

  const registerLayoutGetter = useCallback((getter: LayoutGetter) => {
    layoutGetterRef.current = getter;
  }, []);

  useEffect(() => {
    if (data) {
      const nextBoard = {
        ...data,
        parameters: sanitizeBoardParameters(data.parameters),
      };

      boardRef.current = nextBoard;
      lastConfirmedBoardRef.current = nextBoard;
      setBoard(nextBoard);
    }
  }, [data]);

  const { mutateAsync, isPending } = useMutation({
    mutationFn: (boardData: Partial<Board>) => {
      return post('/dashboard', boardData);
    },
  });

  const { mutateAsync: saveOrderAsync } = useMutation({
    mutationFn: (boardData: Partial<Board>) => {
      return post('/dashboard', boardData);
    },
  });

  const updateBoard = useCallback((data: Partial<Board>) => {
    setBoard(current => {
      const nextBoard = { ...current, ...data };
      boardRef.current = nextBoard;

      return nextBoard;
    });
  }, []);

  const saveBoard = useCallback(async () => {
    const currentBoard = boardRef.current;
    const dashboardName = t(labels.dashboard);
    const layoutData = layoutGetterRef.current?.();
    const parameters = sanitizeBoardParameters(
      layoutData ? { ...currentBoard.parameters, ...layoutData } : currentBoard.parameters,
    );

    const result = await mutateAsync({
      ...currentBoard,
      name: dashboardName,
      description: '',
      parameters,
    });

    const savedBoard: Partial<Board> = {
      ...currentBoard,
      ...result,
      name: dashboardName,
      description: '',
      parameters: sanitizeBoardParameters(result?.parameters ?? parameters),
    };

    boardRef.current = savedBoard;
    lastConfirmedBoardRef.current = savedBoard;
    setBoard(savedBoard);
    queryClient.setQueriesData({ queryKey: ['dashboard'] }, savedBoard);

    toast(t(messages.saved));
    touch('dashboard');
    touch('boards');

    return result;
  }, [labels.dashboard, messages.saved, mutateAsync, queryClient, t, toast, touch]);

  const reorderRows = useCallback(
    async (nextRows: BoardRow[]) => {
      const seq = ++reorderSeqRef.current;
      const currentBoard = boardRef.current;
      const nextParameters = sanitizeBoardParameters({
        ...currentBoard.parameters,
        rows: nextRows,
      });
      const optimisticBoard: Partial<Board> = {
        ...currentBoard,
        name: currentBoard.name || t(labels.dashboard),
        description: currentBoard.description ?? '',
        parameters: nextParameters,
      };

      boardRef.current = optimisticBoard;
      setBoard(optimisticBoard);

      try {
        const result = await saveOrderAsync({
          name: optimisticBoard.name,
          description: optimisticBoard.description,
          parameters: nextParameters,
        });

        const savedBoard: Partial<Board> = {
          ...optimisticBoard,
          ...result,
          parameters: sanitizeBoardParameters(result?.parameters ?? nextParameters),
        };

        if (seq === reorderSeqRef.current) {
          lastConfirmedBoardRef.current = savedBoard;
          boardRef.current = savedBoard;
          setBoard(savedBoard);
          queryClient.setQueriesData({ queryKey: ['dashboard'] }, savedBoard);
        }

        return result;
      } catch (err) {
        if (seq === reorderSeqRef.current) {
          const rollbackBoard = lastConfirmedBoardRef.current;
          boardRef.current = rollbackBoard;
          setBoard(rollbackBoard);
          toast(t(messages.error));
        }

        throw err;
      }
    },
    [labels.dashboard, messages.error, queryClient, saveOrderAsync, t, toast],
  );

  if (isFetching && isLoading) {
    return <Loading placement="absolute" />;
  }

  return (
    <BoardContext.Provider
      value={{
        board,
        editing,
        updateBoard,
        saveBoard,
        reorderRows,
        isPending,
        registerLayoutGetter,
      }}
    >
      {children}
    </BoardContext.Provider>
  );
}
