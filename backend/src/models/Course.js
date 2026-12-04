const mongoose = require('mongoose');

const lessonSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    content: { type: String, required: true, trim: true, maxlength: 20000 },
    order: { type: Number, required: true, min: 1 },
  },
  { _id: true }
);

const courseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 140 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 5000 },
    thumbnail: { type: String, default: '', trim: true, maxlength: 500 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
    lessons: { type: [lessonSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

courseSchema.index({ status: 1, createdAt: -1 });
courseSchema.index({ title: 1 });

module.exports = mongoose.model('Course', courseSchema);
