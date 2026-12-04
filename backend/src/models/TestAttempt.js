const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema(
  {
    questionIndex: { type: Number, required: true, min: 0 },
    selectedOption: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const testAttemptSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    test: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    answers: { type: [answerSchema], default: [] },
    score: { type: Number, default: 0, min: 0 },
    totalMarks: { type: Number, default: 0, min: 0 },
    percentage: { type: Number, default: 0, min: 0, max: 100 },
    passed: { type: Boolean, default: false },
    startedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    submittedAt: { type: Date },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'expired'],
      default: 'in_progress',
    },
  },
  { timestamps: true }
);

testAttemptSchema.index({ student: 1, test: 1 }, { unique: true });
testAttemptSchema.index({ test: 1, submittedAt: -1 });
testAttemptSchema.index({ student: 1, createdAt: -1 });
testAttemptSchema.index({ status: 1, submittedAt: -1 });

module.exports = mongoose.model('TestAttempt', testAttemptSchema);
