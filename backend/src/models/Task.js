const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Task title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  inputText: {
    type: String,
    required: [true, 'Input text is required'],
    trim: true
  },
  operation: {
    type: String,
    required: [true, 'Operation is required'],
    enum: {
      values: ['uppercase', 'lowercase', 'reverse', 'word_count'],
      message: '{VALUE} is not a supported operation'
    }
  },
  status: {
    type: String,
    required: true,
    enum: ['pending', 'running', 'success', 'failed'],
    default: 'pending'
  },
  result: {
    type: String,
    default: null
  },
  logs: {
    type: [String],
    default: ['Task created in MongoDB, status set to pending.']
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Tasks must be associated with a user']
  }
}, {
  timestamps: true
});

// Indexes for rapid UI filtering, sorting, and user queries
taskSchema.index({ userId: 1, createdAt: -1 });
taskSchema.index({ status: 1 });

module.exports = mongoose.model('Task', taskSchema);
