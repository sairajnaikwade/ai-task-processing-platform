const Task = require('../models/Task');
const { client: redisClient } = require('../config/redis');

// Create a new task and push it to Redis queue
exports.createTask = async (req, res, next) => {
  try {
    const { title, inputText, operation } = req.body;
    const userId = req.user.id;

    if (!title || !inputText || !operation) {
      return res.status(400).json({ error: 'Please provide title, input text, and operation.' });
    }

    // Validate operations
    const supportedOps = ['uppercase', 'lowercase', 'reverse', 'word_count'];
    if (!supportedOps.includes(operation)) {
      return res.status(400).json({ error: `Unsupported operation: '${operation}'. Must be one of ${supportedOps.join(', ')}` });
    }

    // 1. Create the task in 'pending' status
    const task = new Task({
      title,
      inputText,
      operation,
      userId,
      status: 'pending',
      logs: [
        `[${new Date().toISOString()}] Task initialized in database. Status: pending.`
      ]
    });

    await task.save();

    // 2. Prepare payload for Redis
    const queuePayload = JSON.stringify({
      taskId: task._id.toString(),
      inputText: task.inputText,
      operation: task.operation
    });

    // 3. Push to Redis queue with error handling if Redis is down
    try {
      if (!redisClient.isOpen || !redisClient.isReady) {
        throw new Error('Redis connection is closed or not ready');
      }

      await redisClient.lPush('task_queue', queuePayload);

      // Append log representing successful enqueueing
      task.logs.push(`[${new Date().toISOString()}] Task successfully enqueued to Redis queue 'task_queue'.`);
      await task.save();

      return res.status(201).json({
        message: 'Task created and queued successfully.',
        task
      });
    } catch (redisError) {
      console.error(`Queue push failure for task ${task._id}: ${redisError.message}`);
      
      // Update task status in database to failed since it cannot be processed
      task.status = 'failed';
      task.logs.push(`[${new Date().toISOString()}] Error: Failed to push task to execution queue (Redis unavailable).`);
      task.logs.push(`[${new Date().toISOString()}] Task aborted.`);
      await task.save();

      return res.status(500).json({
        error: 'Task saved but failed to queue. Queue service is temporarily unavailable.',
        task
      });
    }
  } catch (err) {
    next(err);
  }
};

// Retrieve all tasks belonging to the authenticated user
exports.getTasks = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const tasks = await Task.find({ userId })
      .select('title operation status result createdAt')
      .sort({ createdAt: -1 });

    return res.status(200).json({ tasks });
  } catch (err) {
    next(err);
  }
};

// Retrieve a single task by ID (including detailed execution logs)
exports.getTaskById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const task = await Task.findOne({ _id: id, userId });
    if (!task) {
      return res.status(404).json({ error: 'Task not found or unauthorized access.' });
    }

    return res.status(200).json({ task });
  } catch (err) {
    next(err);
  }
};
