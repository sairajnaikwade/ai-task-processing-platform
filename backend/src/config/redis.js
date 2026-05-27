const { createClient } = require('redis');

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
console.log(`Connecting to Redis at: ${redisUrl}`);

const client = createClient({
  url: redisUrl,
  socket: {
    reconnectStrategy: (retries) => {
      // Exponential backoff with max 3000ms delay
      const delay = Math.min(retries * 100, 3000);
      console.log(`Redis reconnect attempt #${retries} in ${delay}ms`);
      return delay;
    }
  }
});

client.on('error', (err) => {
  console.error(`Redis client error: ${err.message}`);
});

client.on('connect', () => {
  console.log('Redis client connecting...');
});

client.on('ready', () => {
  console.log('Redis client is ready and connected.');
});

const connectRedis = async () => {
  try {
    await client.connect();
  } catch (err) {
    console.error(`Initial Redis connection failed: ${err.message}`);
  }
};

module.exports = {
  client,
  connectRedis
};
