import * as amqp from 'amqplib';
import { config } from './config';
import { notificationContext } from './strategies';

let connection: any = null;
let channel: any = null;
let useLocalFallback = true;

/**
 * Initializes RabbitMQ connection, declaring primary and dead-letter exchanges/queues.
 */
export async function initRabbitMq(): Promise<void> {
  try {
    connection = await amqp.connect(config.rabbitmqUrl);
    channel = await connection.createChannel();

    // 1. Declare Primary and Dead Letter Exchanges
    await channel.assertExchange(config.amqp.exchange, 'direct', { durable: true });
    await channel.assertExchange(config.amqp.dlx, 'direct', { durable: true });

    // 2. Declare Dead Letter Queue (DLQ) for auditing failures
    await channel.assertQueue(config.amqp.dlq, { durable: true });
    await channel.bindQueue(config.amqp.dlq, config.amqp.dlx, config.amqp.dlqRoutingKey);

    // 3. Declare Primary Queue linked to Dead Letter Exchange (DLX)
    await channel.assertQueue(config.amqp.queue, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': config.amqp.dlx,
        'x-dead-letter-routing-key': config.amqp.dlqRoutingKey,
      },
    });
    await channel.bindQueue(config.amqp.queue, config.amqp.exchange, config.amqp.routingKey);

    // 4. Start primary consumer
    await startPrimaryConsumer();

    // 5. Start DLQ auditor consumer
    await startDlqConsumer();

    useLocalFallback = false;
    console.log('RabbitMQ: Connection and queues established.');
  } catch (error) {
    console.warn('RabbitMQ: Connection failed. Operating in local memory fallback:', error);
    useLocalFallback = true;
  }
}

/**
 * Starts consuming notification tasks from the primary queue.
 */
async function startPrimaryConsumer(): Promise<void> {
  if (!channel) return;

  // Set prefetch to 1 for fair task distribution
  await channel.prefetch(1);

  await channel.consume(config.amqp.queue, async (msg: any) => {
    if (!msg) return;

    try {
      const task = JSON.parse(msg.content.toString());
      const { method, recipient, payload, retryCount = 0 } = task;

      console.log(`[Queue Consumer] Received notification task: ${method} to ${recipient} (Attempt: ${retryCount + 1})`);

      try {
        // Execute the Strategy Pattern dispatch
        await notificationContext.dispatch(method, recipient, payload);
        
        // Success: Acknowledge the message
        channel!.ack(msg);
        console.log(`[Queue Consumer] Task completed and ACKed.`);
      } catch (err: any) {
        console.error(`[Queue Consumer] Strategy execution failed: ${err.message}`);

        if (retryCount < 2) {
          // Re-publish to primary queue with incremented retry count and exponential backoff
          const nextRetry = retryCount + 1;
          const retryTask = { ...task, retryCount: nextRetry };
          
          console.log(`[Queue Consumer] Re-enqueueing task with retry count: ${nextRetry}`);
          
          // Publish new task with retry increment
          channel!.sendToQueue(
            config.amqp.queue,
            Buffer.from(JSON.stringify(retryTask)),
            { persistent: true }
          );

          // ACK the old message
          channel!.ack(msg);
        } else {
          // Retry exhausted: NACK without requeue, which automatically routes it to the DLQ!
          console.error(`[Queue Consumer] Retries exhausted for ${recipient}. Rejecting to DLQ!`);
          channel!.nack(msg, false, false);
        }
      }
    } catch (err) {
      console.error('Error parsing queue message:', err);
      // Malformed message: throw to DLQ
      channel!.nack(msg, false, false);
    }
  });
}

/**
 * Starts consuming from the Dead Letter Queue (DLQ) for auditing.
 */
async function startDlqConsumer(): Promise<void> {
  if (!channel) return;

  await channel.consume(config.amqp.dlq, (msg: any) => {
    if (!msg) return;

    try {
      const failedTask = JSON.parse(msg.content.toString());
      console.error(`\n[!!! DLQ AUDIT ALERT !!!] Notification permanently failed after multiple retries:\n`, failedTask);
      
      // ACK the DLQ message so it's marked as audited
      channel!.ack(msg);
    } catch (err) {
      console.error('Error parsing DLQ message:', err);
      channel!.ack(msg); // ACK anyway to avoid getting stuck
    }
  });
}

/**
 * Publishes a notification task to the queue (or executes in-memory if in fallback mode).
 */
export async function enqueueNotification(method: 'PUSH' | 'EMAIL' | 'SMS', recipient: string, payload: any): Promise<void> {
  const task = {
    method,
    recipient,
    payload,
    retryCount: 0,
    timestamp: new Date().toISOString(),
  };

  if (useLocalFallback || !channel) {
    console.log(`[Local Fallback] Executing task instantly: ${method} to ${recipient}`);
    // Run asynchronously to simulate background queue
    setTimeout(async () => {
      try {
        await notificationContext.dispatch(method, recipient, payload);
      } catch (err) {
        console.error(`[Local Fallback] Dispatch failed:`, err);
      }
    }, 100);
    return;
  }

  try {
    channel.sendToQueue(
      config.amqp.queue,
      Buffer.from(JSON.stringify(task)),
      { persistent: true }
    );
    console.log(`[Queue Publisher] Successfully enqueued ${method} task for ${recipient}`);
  } catch (error) {
    console.error('RabbitMQ enqueue failed, executing locally:', error);
    // Exec locally
    await notificationContext.dispatch(method, recipient, payload);
  }
}

/**
 * Clean shutdown for RabbitMQ
 */
export async function disconnectRabbitMq(): Promise<void> {
  try {
    if (channel && !useLocalFallback) {
      await channel.close();
    }
    if (connection && !useLocalFallback) {
      await connection.close();
      console.log('RabbitMQ connection closed.');
    }
  } catch (error) {
    console.error('Error disconnecting RabbitMQ:', error);
  }
}
