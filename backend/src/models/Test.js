const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
  {
    questionText: { type: String, required: true, trim: true, maxlength: 1000 },
    options: {
      type: [String],
      required: true,
      validate: {
        validator(value) {
          return (
            Array.isArray(value) &&
            value.length >= 2 &&
            value.length <= 6 &&
            value.every((option) => typeof option === 'string' && option.trim().length > 0 && option.trim().length <= 300)
          );
        },
        message: 'Each question needs 2 to 6 non-empty options',
      },
    },
    correctAnswer: { type: Number, required: true, min: 0 },
    points: { type: Number, required: true, min: 1, max: 100 },
  },
  { _id: true }
);

const testSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 160 },
    description: { type: String, required: true, trim: true, minlength: 5, maxlength: 2000 },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    duration: { type: Number, required: true, min: 1, max: 300 },
    passingPercentage: { type: Number, default: 50, min: 0, max: 100 },
    questions: {
      type: [questionSchema],
      required: true,
      validate: [(value) => value.length >= 1 && value.length <= 50, 'A test must contain 1 to 50 questions'],
    },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

testSchema.pre('validate', function validateCorrectAnswers() {
  this.questions.forEach((question, index) => {
    if (question.correctAnswer >= question.options.length) {
      this.invalidate(`questions.${index}.correctAnswer`, 'Correct answer index is outside the option list');
    }
  });
});

testSchema.index({ course: 1, status: 1 });

module.exports = mongoose.model('Test', testSchema);
