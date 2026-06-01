import * as http from 'http';
import { WebSocket } from 'ws';
export declare const activeConnections: Map<string, WebSocket[]>;
export declare function initWebSocketServer(server: http.Server): void;
/**
 * Pushes a real-time event to all active sockets belonging to a user.
 */
export declare function sendToUser(userId: string, payload: any): void;
//# sourceMappingURL=index.d.ts.map