import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleGymVideosManifestRequest } from '../shared/gym/gymVideoServerHandler.ts';

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  handleGymVideosManifestRequest(req, res);
}

