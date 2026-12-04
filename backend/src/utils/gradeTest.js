function gradeTest(questions, answers) {
  const selected = new Map(answers.map((answer) => [answer.questionIndex, answer.selectedOption]));
  let score = 0;
  let totalMarks = 0;

  const review = questions.map((question, index) => {
    totalMarks += question.points;
    const selectedOption = selected.has(index) ? selected.get(index) : null;
    const isCorrect = selectedOption === question.correctAnswer;
    const awarded = isCorrect ? question.points : 0;
    score += awarded;
    return {
      index,
      questionText: question.questionText,
      options: question.options,
      selectedOption,
      correctAnswer: question.correctAnswer,
      isCorrect,
      points: question.points,
      awarded,
    };
  });

  const percentage = totalMarks === 0 ? 0 : Math.round((score / totalMarks) * 10000) / 100;
  return { score, totalMarks, percentage, review };
}

function isPassing(percentage, passingPercentage) {
  return percentage >= passingPercentage;
}

module.exports = { gradeTest, isPassing };
