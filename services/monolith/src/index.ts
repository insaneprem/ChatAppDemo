import * as dotenv from 'dotenv';
import * as path from 'path';

// 1. Configure global MaxListeners to prevent memory leak warnings
// due to multiple microservices registering shutdown hooks on the process object.
process.setMaxListeners(30);

console.log('====================================================');
console.log('       CHATLY CONSOLIDATED BACKEND MONOLITH          ');
console.log('====================================================');
console.log('[Monolith] Starting all microservices concurrently in-process...');

// 2. Load root .env environment variables
const envPath = path.resolve(process.cwd(), '.env');
dotenv.config({ path: envPath });
console.log(`[Monolith] Loaded environment variables from ${envPath}`);

// 3. Boot database-backed microservices sequentially
async function startAll() {
  try {
    console.log('[Monolith] Booting Auth Service...');
    await import('../../auth-service/dist/index.js');
    
    console.log('[Monolith] Booting User Service...');
    await import('../../user-service/dist/index.js');

    console.log('[Monolith] Booting Message Service...');
    await import('../../message-service/dist/index.js');

    console.log('[Monolith] Booting Presence Service...');
    await import('../../presence-service/dist/index.js');

    console.log('[Monolith] Booting Chat Service...');
    await import('../../chat-service/dist/index.js');

    console.log('[Monolith] Booting Notification Service...');
    await import('../../notification-service/dist/index.js');

    console.log('[Monolith] Booting Media Service...');
    await import('../../media-service/dist/index.js');

    console.log('[Monolith] Booting API Gateway (Public Gateway)...');
    await import('../../api-gateway/dist/index.js');

    console.log('====================================================');
    console.log('   ALL CHATLY SERVICES RUNNING IN SINGLE CONTAINER  ');
    console.log('====================================================');
  } catch (err) {
    console.error('[Monolith] Failed to start one or more microservices:', err);
    process.exit(1);
  }
}

startAll();
