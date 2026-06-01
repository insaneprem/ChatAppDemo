export interface NotificationStrategy {
    send(recipient: string, payload: any): Promise<void>;
}
/**
 * Concrete Strategy: Real-time Browser Push Notifications (via Server-Sent Events)
 */
export declare class PushNotificationStrategy implements NotificationStrategy {
    send(recipient: string, payload: any): Promise<void>;
}
/**
 * Concrete Strategy: Email Transmission
 */
export declare class EmailNotificationStrategy implements NotificationStrategy {
    send(recipient: string, payload: any): Promise<void>;
}
/**
 * Concrete Strategy: SMS Notification
 */
export declare class SmsNotificationStrategy implements NotificationStrategy {
    send(recipient: string, payload: any): Promise<void>;
}
/**
 * Context Selector: Strategy Context
 */
export declare class NotificationContext {
    private strategies;
    constructor();
    /**
     * Executes the appropriate dispatch strategy.
     */
    dispatch(method: 'PUSH' | 'EMAIL' | 'SMS', recipient: string, payload: any): Promise<void>;
}
export declare const notificationContext: NotificationContext;
//# sourceMappingURL=index.d.ts.map