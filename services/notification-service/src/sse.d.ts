import { Response } from 'express';
declare class SseConnectionManager {
    private connections;
    /**
     * Registers a new SSE stream for a user.
     */
    addConnection(userId: string, res: Response): void;
    /**
     * Pushes an event down the user's active SSE streams.
     * Returns true if successfully written to at least one stream, false otherwise.
     */
    sendToUser(userId: string, payload: any): boolean;
}
export declare const sseConnectionManager: SseConnectionManager;
export {};
//# sourceMappingURL=sse.d.ts.map