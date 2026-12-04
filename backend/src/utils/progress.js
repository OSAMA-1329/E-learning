function calculateProgress(completedLessonIds, lessons) {
  const total = Array.isArray(lessons) ? lessons.length : 0;
  if (!total) return { progress: 0, status: 'active' };
  const validIds = new Set(lessons.map((lesson) => String(lesson._id)));
  const completed = (completedLessonIds || []).filter((id) => validIds.has(String(id))).length;
  const progress = Math.round((completed / total) * 100);
  return { progress, status: progress === 100 ? 'completed' : 'active' };
}

module.exports = { calculateProgress };
