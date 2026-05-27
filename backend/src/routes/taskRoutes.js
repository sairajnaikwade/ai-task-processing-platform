const express = require('express');
const router = express.Router();
const taskController = require('../controllers/taskController');
const authMiddleware = require('../middleware/auth');
const { taskCreationLimiter, apiLimiter } = require('../middleware/rateLimiter');

// Protect all routes below with JWT authentication middleware
router.use(authMiddleware);

// Task operations endpoints
router.post('/', taskCreationLimiter, taskController.createTask);
router.get('/', apiLimiter, taskController.getTasks);
router.get('/:id', apiLimiter, taskController.getTaskById);

module.exports = router;
