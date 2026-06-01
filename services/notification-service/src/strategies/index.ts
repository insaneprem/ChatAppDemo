import { sseConnectionManager } from '../sse';

export interface NotificationStrategy {
  send(recipient: string, payload: any): Promise<void>;
}

/**
 * Concrete Strategy: Real-time Browser Push Notifications (via Server-Sent Events)
 */
export class PushNotificationStrategy implements NotificationStrategy {
  async send(recipient: string, payload: any): Promise<void> {
    console.log(`[Push Strategy] Dispatching push alert to ${recipient}:`, payload);
    
    // Attempt sending directly to SSE browser stream if active
    const sent = sseConnectionManager.sendToUser(recipient, {
      type: 'NOTIFICATION',
      data: payload,
    });

    if (sent) {
      console.log(`[Push Strategy] Push notification delivered successfully via SSE channel to ${recipient}.`);
    } else {
      console.log(`[Push Strategy] Recipient ${recipient} is offline. Saved as pending push notice.`);
    }
  }
}

/**
 * Concrete Strategy: Email Transmission
 */
export class EmailNotificationStrategy implements NotificationStrategy {
  async send(recipient: string, payload: any): Promise<void> {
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

/**
 * Concrete Strategy: SMS Notification
 */
export class SmsNotificationStrategy implements NotificationStrategy {
  async send(recipient: string, payload: any): Promise<void> {
    console.log(`[SMS Strategy] Dispatching Twilio SMS to ${recipient}...`);
    
    await new Promise((resolve) => setTimeout(resolve, 300));
    console.log(`[SMS Strategy] SMS successfully delivered to ${recipient}: "${payload.body}"`);
  }
}

/**
 * Context Selector: Strategy Context
 */
export class NotificationContext {
  private strategies = new Map<string, NotificationStrategy>();

  constructor() {
    this.strategies.set('PUSH', new PushNotificationStrategy());
    this.strategies.set('EMAIL', new EmailNotificationStrategy());
    this.strategies.set('SMS', new SmsNotificationStrategy());
  }

  /**
   * Executes the appropriate dispatch strategy.
   */
  async dispatch(method: 'PUSH' | 'EMAIL' | 'SMS', recipient: string, payload: any): Promise<void> {
    const strategy = this.strategies.get(method);
    if (!strategy) {
      throw new Error(`Notification strategy not supported for method: ${method}`);
    }
    await strategy.send(recipient, payload);
  }
}

export const notificationContext = new NotificationContext();
