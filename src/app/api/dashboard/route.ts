import { z } from 'zod';
import { BOARD_TYPES } from '@/lib/boards';
import { syncDashboardWebsites } from '@/lib/dashboardSync';
import { parseRequest } from '@/lib/request';
import { badRequest, json, unauthorized } from '@/lib/response';
import type { BoardParameters } from '@/lib/types';
import { hasValidBoardReports } from '@/permissions';
import { createBoard, getActiveUserWebsites, getBoard, updateBoard } from '@/queries/prisma';

export async function GET(request: Request) {
  const { auth, error } = await parseRequest(request);

  if (error) {
    return error();
  }

  const userId = auth.user.id;
  const [board, websites] = await Promise.all([getBoard(userId), getActiveUserWebsites(userId)]);

  if (board && board.userId !== userId) {
    return unauthorized();
  }

  const parameters =
    board?.parameters && typeof board.parameters === 'object' && !Array.isArray(board.parameters)
      ? (board.parameters as BoardParameters)
      : {};
  const syncedRows = syncDashboardWebsites(parameters.rows, websites);

  if (!board) {
    const now = new Date();

    return json({
      id: userId,
      type: BOARD_TYPES.dashboard,
      name: 'Dashboard',
      description: '',
      userId,
      teamId: null,
      createdAt: now,
      updatedAt: now,
      parameters: {
        rows: syncedRows,
      },
    });
  }

  return json({
    ...board,
    parameters: {
      ...parameters,
      rows: syncedRows,
    },
  });
}

export async function POST(request: Request) {
  const schema = z.object({
    name: z.string().max(200).optional(),
    description: z.string().max(500).optional(),
    parameters: z.object({}).passthrough().optional(),
  });

  const { auth, body, error } = await parseRequest(request, schema);

  if (error) {
    return error();
  }

  const userId = auth.user.id;
  const existing = await getBoard(userId);

  if (existing && existing.userId !== userId) {
    return unauthorized();
  }

  const data = {
    name: body.name,
    description: body.description,
    parameters: body.parameters ?? {},
  };

  if (!(await hasValidBoardReports(existing?.type ?? 'dashboard', data.parameters))) {
    return badRequest({ message: 'Board contains invalid saved reports.' });
  }

  if (existing) {
    const result = await updateBoard(userId, data);

    return json(result);
  }

  const result = await createBoard({
    id: userId,
    type: 'dashboard',
    userId,
    ...data,
  });

  return json(result);
}
