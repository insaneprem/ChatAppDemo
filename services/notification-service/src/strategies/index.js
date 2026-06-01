"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificationContext = exports.NotificationContext = exports.SmsNotificationStrategy = exports.EmailNotificationStrategy = exports.PushNotificationStrategy = void 0;
const sse_1 = require("../sse");
/**
 * Concrete Strategy: Real-time Browser Push Notifications (via Server-Sent Events)
 */
class PushNotificationStrategy {
    async send(recipient, payload) {
        console.log(`[Push Strategy] Dispatching push alert to ${recipient}:`, payload);
        // Attempt sending directly to SSE browser stream if active
        const sent = sse_1.sseConnectionManager.sendToUser(recipient, {
            type: 'NOTIFICATION',
            data: payload,
        });
        if (sent) {
            console.log(`[Push Strategy] Push notification delivered successfully via SSE channel to ${recipient}.`);
        }
        else {
            console.log(`[Push Strategy] Recipient ${recipient} is offline. Saved as pending push notice.`);
        }
    }
}
exports.PushNotificationStrategy = PushNotificationStrategy;
/**
 * Concrete Strategy: Email Transmission
 */
class EmailNotificationStrategy {
    async send(recipient, payload) {
        console.log(`[Email Strategy] Sending SMTP email to ${recipient}...`);
        // Simulate SMTP network call
        await new Promise((resolve) => setTimeout(resolve, 500));
        // Verifiable Dead Letter Queue demonstration:
        // If the recipient contains "fail_test", we raise a network exception
        // to verify that RabbitMQ's Dead Letter Queue (DLQ) works exactly as designed!
        if (recipient.includes('fail_test')) {
            console.error(`[Email Strategy] SMTP connection refused for ${recipient}! Queueing for retry...`);
            throw new Error(`SMTP connection timeout for ${recipient}`);
        }
        console.log(`[Email Strategy] Email successfully sent to ${recipient}. Subject: ${payload.title || 'New Alert'}`);
    }
}
exports.EmailNotificationStrategy = EmailNotificationStrategy;
/**
 * Concrete Strategy: SMS Notification
 */
class SmsNotificationStrategy {
    async send(recipient, payload) {
        console.log(`[SMS Strategy] Dispatching Twilio SMS to ${recipient}...`);
        await new Promise((resolve) => setTimeout(resolve, 300));
        console.log(`[SMS Strategy] SMS successfully delivered to ${recipient}: "${payload.body}"`);
    }
}
exports.SmsNotificationStrategy = SmsNotificationStrategy;
/**
 * Context Selector: Strategy Context
 */
class NotificationContext {
    strategies = new Map();
    constructor() {
        this.strategies.set('PUSH', new PushNotificationStrategy());
        this.strategies.set('EMAIL', new EmailNotificationStrategy());
        this.strategies.set('SMS', new SmsNotificationStrategy());
    }
    /**
     * Executes the appropriate dispatch strategy.
     */
    async dispatch(method, recipient, payload) {
        const strategy = this.strategies.get(method);
        if (!strategy) {
            throw new Error(`Notification strategy not supported for method: ${method}`);
        }
        await strategy.send(recipient, payload);
    }
}
exports.NotificationContext = NotificationContext;
exports.notificationContext = new NotificationContext();
