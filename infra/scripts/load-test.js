import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    // 1. Simulate a storm of active users checking profiles and searching chats
    http_api_load: {
      executor: 'ramping-vus',
      startVUs: 10,
      stages: [
        { duration: '30s', target: 100 }, // ramp up to 100 concurrent HTTP users
        { duration: '1m', target: 100 },  // hold 100 users for 1 minute
        { duration: '30s', target: 0 },   // ramp down
      ],
      gracefulRampDown: '5s',
    },
    // 2. Simulate real-time active WebSocket message bursts and presence heartbeats
    websocket_chat_storm: {
      executor: 'ramping-vus',
      startVUs: 5,
      stages: [
        { duration: '30s', target: 50 },  // ramp up to 50 active persistent socket connections
        { duration: '1m', target: 50 },   // hold 50 users sending message payloads
        { duration: '30s', target: 0 },   // ramp down
      ],
      gracefulRampDown: '5s',
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of HTTP requests should complete in <500ms
    http_req_failed: ['rate<0.01'],    // less than 1% errors
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000';
const WS_URL = __ENV.WS_URL || 'ws://localhost:5000';

// Mock phone pool for stress tests
function getMockUser(id) {
  const paddedId = String(id).padStart(4, '0');
  return {
    phone: `+1555${paddedId}`,
    password: 'password123',
    displayName: `Load User ${paddedId}`,
  };
}

export default function () {
  // Scenario 1: HTTP API Load
  const vuId = __VU;
  const user = getMockUser(vuId);
  
  // A. Register user (fails gracefully if user already exists, which is acceptable)
  const registerPayload = JSON.stringify({
    phone: user.phone,
    password: user.password,
    displayName: user.displayName,
  });
  
  const headers = { 'Content-Type': 'application/json' };
  
  http.post(`${BASE_URL}/api/auth/register`, registerPayload, { headers });
  sleep(1);

  // B. Login user to get JWT Access Token
  const loginPayload = JSON.stringify({
    phone: user.phone,
    password: user.password,
  });

  const loginRes = http.post(`${BASE_URL}/api/auth/login`, loginPayload, { headers });
  
  const loginOk = check(loginRes, {
    'login status is 200': (r) => r.status === 200,
    'login has access token': (r) => {
      try {
        return JSON.parse(r.body).accessToken !== undefined;
      } catch (e) {
        return false;
      }
    },
  });

  if (!loginOk) {
    sleep(2);
    return;
  }

  const loginData = JSON.parse(loginRes.body);
  const token = loginData.accessToken;
  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };

  // C. Query Conversations list
  const convsRes = http.get(`${BASE_URL}/api/messages/conversations`, { headers: authHeaders });
  check(convsRes, {
    'get conversations status is 200': (r) => r.status === 200,
  });
  sleep(2);

  // D. Perform global search on message logs
  const searchRes = http.get(`${BASE_URL}/api/messages/search?q=hello`, { headers: authHeaders });
  check(searchRes, {
    'message search status is 200': (r) => r.status === 200,
  });
  sleep(2);
}

// Separate WS scenario
export function websocket_chat_storm() {
  const vuId = __VU;
  const user = getMockUser(vuId);
  const headers = { 'Content-Type': 'application/json' };

  // Log in to get token for WS connection
  const loginPayload = JSON.stringify({
    phone: user.phone,
    password: user.password,
  });

  const loginRes = http.post(`${BASE_URL}/api/auth/login`, loginPayload, { headers });
  if (loginRes.status !== 200) {
    sleep(1);
    return;
  }

  const token = JSON.parse(loginRes.body).accessToken;
  const userId = JSON.parse(loginRes.body).user.id;
  const socketUrl = `${WS_URL}/?token=${token}`;

  const res = ws.connect(socketUrl, {}, function (socket) {
    socket.on('open', () => {
      // 1. Emit instant heartbeat presence ping
      socket.send(JSON.stringify({
        event: 'HEARTBEAT',
        data: {},
      }));

      // 2. Schedule heartbeats and periodic typing notifications
      socket.setInterval(() => {
        socket.send(JSON.stringify({
          event: 'HEARTBEAT',
          data: {},
        }));
      }, 15000);

      // 3. Emit random typing signals and message bursts
      socket.setTimeout(() => {
        socket.send(JSON.stringify({
          event: 'TYPING_STARTED',
          data: { conversationId: `group_stress_channel_1` },
        }));
      }, 2000);

      socket.setTimeout(() => {
        socket.send(JSON.stringify({
          event: 'TYPING_STOPPED',
          data: { conversationId: `group_stress_channel_1` },
        }));
      }, 5000);

      socket.setTimeout(() => {
        socket.send(JSON.stringify({
          event: 'SEND_MESSAGE',
          data: {
            receiverId: `user_stress_target_99`,
            content: `Stress testing message payload from VU ${vuId}`,
            type: 'TEXT',
            conversationId: `user_${userId}_user_stress_target_99`,
          },
        }));
      }, 7000);
    });

    socket.on('message', (message) => {
      const msg = JSON.parse(message);
      check(msg, {
        'received message event is correct': (m) => m.event !== undefined,
      });
    });

    socket.on('close', () => {
      // socket disconnected
    });

    socket.on('error', (err) => {
      // socket exception
    });

    // Run persistent socket connection for 30 seconds
    socket.setTimeout(() => {
      socket.close();
    }, 30000);
  });

  check(res, {
    'websocket connection status is 101': (r) => r && r.status === 101,
  });
}
