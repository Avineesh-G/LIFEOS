import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleGymVideoRequest } from '../shared/gym/gymVideoServerHandler.ts';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  await handleGymVideoRequest(req, res);
}

