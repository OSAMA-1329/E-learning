import { useEffect, useMemo, useState } from 'react';
import { Navigate, Outlet, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { useAuth, getErrorMessage } from './context/AuthContext';
import { useToast } from './context/ToastContext';
import DashboardLayout from './components/layout/DashboardLayout';
import Button from './components/common/Button';
import Card from './components/common/Card';
import EmptyState from './components/common/EmptyState';
import ErrorState from './components/common/ErrorState';
import Input from './components/common/Input';
import Loader from './components/common/Loader';
import PageHeader from './components/common/PageHeader';
import Textarea from './components/common/Textarea';
import { courseApi, dashboardApi, enrollmentApi, testApi } from './services/resources';
import { formatDate, formatDuration, remainingLabel } from './utils/format';
import { validateEmail, validatePassword } from './utils/validators';

const studentLinks = [
  { to: '/dashboard', label: 'Dashboard', end: true },
  { to: '/courses', label: 'Explore courses' },
  { to: '/tests', label: 'Tests' },
  { to: '/results', label: 'Results' },
];
const adminLinks = [
  { to: '/admin/dashboard', label: 'Dashboard', end: true },
  { to: '/admin/courses', label: 'Courses' },
  { to: '/admin/tests', label: 'Tests' },
  { to: '/admin/students', label: 'Students' },
];

function ProtectedRoute({ role }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader label="Checking your session" />;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/dashboard'} replace />;
  return <Outlet />;
}

function AppLayout({ role }) {
  return <DashboardLayout items={role === 'admin' ? adminLinks : studentLinks} />;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <Loader label="Loading your workspace" />;
  return <Navigate to={user ? (user.role === 'admin' ? '/admin/dashboard' : '/dashboard') : '/login'} replace />;
}

function AuthPage({ register = false }) {
  const { user, loading, login, register: signUp } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) return <Loader label="Checking your session" />;
  if (user) return <HomeRedirect />;

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!validateEmail(values.email)) return setError('Enter a valid email address.');
    if (register && values.name.trim().length < 2) return setError('Name must be at least 2 characters.');
    if (register && !validatePassword(values.password)) return setError('Password must be at least 8 characters and contain a letter and a number.');
    setBusy(true);
    try {
      const signedIn = register ? await signUp(values) : await login(values);
      toast.push(register ? 'Your account is ready.' : 'Welcome back.', 'success');
      navigate(signedIn.role === 'admin' ? '/admin/dashboard' : '/dashboard', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <section className="auth-panel">
        <div className="sidebar-brand">
          <div className="brand-mark">H</div>
          <div><strong>Harvee</strong><span>E-Learning</span></div>
        </div>
        <div>
          <h1>Learn at your pace. Grow with purpose.</h1>
          <p>Access your courses, track progress, and take assessments in one place.</p>
          <div className="auth-points">
            <div>Structured lessons and course progress</div>
            <div>Timed assessments with clear results</div>
            <div>A learning dashboard built around you</div>
          </div>
        </div>
        <small>Harvee Designs E-Learning</small>
      </section>
      <main className="auth-form-wrap">
        <section className="auth-card">
          <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
          <p className="muted">{register ? 'Sign up to start learning.' : 'Sign in to continue to your learning workspace.'}</p>
          <form className="form-stack" onSubmit={submit}>
            {register ? <Input label="Full name" name="name" autoComplete="name" required maxLength={80} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} /> : null}
            <Input label="Email address" name="email" type="email" autoComplete="email" required value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} />
            <Input label="Password" name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} />
            {error ? <p className="field-error" role="alert">{error}</p> : null}
            <Button type="submit" loading={busy}>{register ? 'Create account' : 'Sign in'}</Button>
          </form>
          <p className="muted" style={{ marginTop: 18 }}>
            {register ? 'Already have an account? ' : 'New to Harvee? '}
            <a href={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</a>
          </p>
        </section>
      </main>
    </div>
  );
}

function DataPage({ title, subtitle, load, children: renderContent }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const response = await load();
      setData(response.data.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { refresh(); }, []);
  return (
    <>
      {title ? <PageHeader title={title} subtitle={subtitle} /> : null}
      {loading ? <Loader /> : error ? <ErrorState message={error} onRetry={refresh} /> : renderContent(data, refresh)}
    </>
  );
}

function StatGrid({ stats }) {
  return (
    <div className="grid-stats">
      {Object.entries(stats || {}).map(([label, value]) => (
        <div className="stat-card" key={label}><span>{label.replace(/[A-Z]/g, (letter) => ` ${letter}`).replace(/^./, (letter) => letter.toUpperCase())}</span><strong>{value}</strong></div>
      ))}
    </div>
  );
}

function StudentDashboard() {
  const { user } = useAuth();
  return (
    <DataPage title={`Hello, ${user?.name?.split(' ')[0] || 'learner'}`} subtitle="Pick up where you left off." load={dashboardApi.student}>
      {(data) => (
        <>
          <StatGrid stats={data.stats} />
          <section className="split">
            <Card>
              <div className="section-title"><h2>Your courses</h2><a href="/courses">Explore courses</a></div>
              {data.courses.length ? data.courses.map((item) => (
                <div className="list-row" key={item.id}>
                  <div><strong>{item.course.title}</strong><div className="progress" style={{ marginTop: 8 }}><span style={{ width: `${item.progress}%` }} /></div><small className="muted">{item.progress}% complete</small></div>
                  <a href={`/courses/${item.course.id}`}>Continue</a>
                </div>
              )) : <p className="muted">You are not enrolled in a course yet.</p>}
            </Card>
            <Card>
              <div className="section-title"><h2>Recent activity</h2><a href="/results">View results</a></div>
              {data.activities.length ? data.activities.map((item, index) => <div className="list-row" key={`${item.type}-${item.at}-${index}`}><div><strong>{item.title}</strong><div className="muted">{item.detail}</div></div><small className="muted">{formatDate(item.at)}</small></div>) : <p className="muted">Your learning activity will appear here.</p>}
            </Card>
          </section>
        </>
      )}
    </DataPage>
  );
}

function AdminDashboard() {
  return (
    <DataPage title="Admin dashboard" subtitle="Overview of your learning platform." load={dashboardApi.admin}>
      {(data) => (
        <>
          <StatGrid stats={data.stats} />
          <section className="split">
            <Card>
              <div className="section-title"><h2>Recent enrollments</h2><a href="/admin/students">Manage students</a></div>
              {data.recentEnrollments.length ? data.recentEnrollments.map((entry) => <div className="list-row" key={entry.id}><div><strong>{entry.student?.name || 'Student'}</strong><div className="muted">{entry.course?.title || 'Course'} · {entry.progress}%</div></div><small>{formatDate(entry.enrolledAt)}</small></div>) : <p className="muted">No enrollments yet.</p>}
            </Card>
            <Card>
              <div className="section-title"><h2>Recent test submissions</h2><a href="/admin/tests">Manage tests</a></div>
              {data.recentSubmissions.length ? data.recentSubmissions.map((entry) => <div className="list-row" key={entry.id}><div><strong>{entry.student?.name || 'Student'}</strong><div className="muted">{entry.test?.title || 'Test'} · {entry.percentage}%</div></div><span className={`badge ${entry.passed ? 'badge-success' : 'badge-danger'}`}>{entry.passed ? 'Passed' : 'Not passed'}</span></div>) : <p className="muted">No submissions yet.</p>}
            </Card>
          </section>
        </>
      )}
    </DataPage>
  );
}

function CourseCatalog() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const toast = useToast();
  return (
    <>
      <PageHeader title="Explore courses" subtitle="Find a course and build your skills." />
      <form className="toolbar" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search); }}>
        <Input label="Search courses" name="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        <Button type="submit" className="toolbar-button">Search</Button>
      </form>
      <DataPage key={`${query}-${page}`} title="" load={() => courseApi.browse({ search: query || undefined, page, limit: 9 })}>
        {(result) => (
          <>
            {result.items.length ? <div className="course-grid">{result.items.map((course) => (
              <article className="card course-card" key={course.id}>
                <div className="thumb">{course.thumbnail ? <img src={course.thumbnail} alt="" /> : null}</div>
                <div className="body">
                  <h2>{course.title}</h2><p className="muted">{course.description}</p><small>{course.lessonCount} lessons</small>
                  {course.enrolled ? <Button variant="secondary" onClick={() => navigate(`/courses/${course.id}`)}>Continue learning</Button> : <Button onClick={async () => { try { await enrollmentApi.enroll(course.id); toast.push('You are enrolled.', 'success'); navigate(`/courses/${course.id}`); } catch (error) { toast.push(getErrorMessage(error), 'danger'); } }}>Enroll</Button>}
                </div>
              </article>
            ))}</div> : <EmptyState title="No courses found" message="Try a different search, or check back later." />}
            {result.pagination?.totalPages > 1 ? <div className="pager"><Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page} of {result.pagination.totalPages}</span><Button variant="secondary" disabled={page >= result.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</Button></div> : null}
          </>
        )}
      </DataPage>
    </>
  );
}

function CourseDetail() {
  const { courseId } = useParams();
  const toast = useToast();
  const [refreshKey, setRefreshKey] = useState(0);
  const [busy, setBusy] = useState(false);
  return (
    <DataPage key={`${courseId}-${refreshKey}`} load={() => courseApi.detail(courseId)}>
      {(course) => (
        <>
          <PageHeader title={course.title} subtitle={course.description} />
          {!course.enrollment ? <Card><p>Enroll in this course to access its lessons and assessments.</p><Button loading={busy} onClick={async () => { setBusy(true); try { await enrollmentApi.enroll(course.id); setRefreshKey((key) => key + 1); toast.push('You are enrolled.', 'success'); } catch (error) { toast.push(getErrorMessage(error), 'danger'); } finally { setBusy(false); } }}>Enroll now</Button></Card> : (
            <>
              <Card><strong>Course progress: {course.enrollment.progress}%</strong><div className="progress" style={{ marginTop: 10 }}><span style={{ width: `${course.enrollment.progress}%` }} /></div></Card>
              <div className="lesson-list">{course.lessons.map((lesson) => <Card key={lesson.id}><div className="section-title"><h2>{lesson.order}. {lesson.title}</h2><span className={`badge ${lesson.completed ? 'badge-success' : 'badge-info'}`}>{lesson.completed ? 'Complete' : 'In progress'}</span></div><p style={{ whiteSpace: 'pre-wrap' }}>{lesson.content}</p>{!lesson.completed ? <Button size="small" loading={busy} onClick={async () => { setBusy(true); try { await enrollmentApi.completeLesson(course.id, lesson.id); setRefreshKey((key) => key + 1); toast.push('Lesson marked complete.', 'success'); } catch (error) { toast.push(getErrorMessage(error), 'danger'); } finally { setBusy(false); } }}>Mark complete</Button> : null}</Card>)}</div>
              {course.tests.length ? <Card><h2>Course tests</h2>{course.tests.map((test) => <div className="list-row" key={test.id}><div><strong>{test.title}</strong><div className="muted">{test.questionCount} questions · {formatDuration(test.duration)}</div></div><a href={`/tests/${test.id}`}>View test</a></div>)}</Card> : null}
            </>
          )}
        </>
      )}
    </DataPage>
  );
}

function StudentTests() {
  return (
    <DataPage title="Your tests" subtitle="Assessments for courses you are enrolled in." load={testApi.available}>
      {(tests) => tests.length ? <div className="course-grid">{tests.map((test) => <Card key={test.id}><h2>{test.title}</h2><p className="muted">{test.description}</p><p>{test.course.title} · {test.questionCount} questions · {formatDuration(test.duration)}</p>{test.attempt?.status === 'submitted' || test.attempt?.status === 'expired' ? <a href={`/results/${test.attempt.id}`}>View result</a> : <a href={`/tests/${test.id}`}>{test.attempt?.status === 'in_progress' ? 'Resume test' : 'Start test'}</a>}</Card>)}</div> : <EmptyState title="No tests available" message="Enroll in a course with an active assessment to see it here." />}
    </DataPage>
  );
}

function TakeTest() {
  const { testId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [attempt, setAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [testInfo, setTestInfo] = useState(null);
  useEffect(() => {
    let active = true;
    testApi.detail(testId).then((response) => {
      if (active) setTestInfo(response.data.data);
    }).catch((requestError) => { if (active) setError(getErrorMessage(requestError)); });
    return () => { active = false; };
  }, [testId]);

  useEffect(() => {
    if (!attempt?.expiresAt) return undefined;
    const update = () => setTimeLeft(Math.max(0, new Date(attempt.expiresAt).getTime() - Date.now()));
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [attempt]);

  async function start() {
    setBusy(true);
    setError('');
    try {
      const response = await testApi.start(testId);
      const data = response.data.data;
      setAttempt({ id: data.attemptId, expiresAt: data.expiresAt, test: data.test });
      setAnswers({});
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!attempt) return;
    setBusy(true);
    setError('');
    try {
      const payload = Object.entries(answers).map(([questionIndex, selectedOption]) => ({ questionIndex: Number(questionIndex), selectedOption }));
      const response = await testApi.submit(testId, payload);
      navigate(`/results/${response.data.data.attemptId}`, { replace: true });
    } catch (requestError) {
      const message = getErrorMessage(requestError);
      setError(message);
      toast.push(message, 'danger');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (timeLeft === 0 && attempt && !busy) submit();
  }, [timeLeft]);

  if (error && !testInfo) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (!testInfo) return <Loader label="Loading test" />;
  if (!attempt) return (
    <>
      <PageHeader title={testInfo.title} subtitle={testInfo.description} />
      {error ? <p className="field-error" role="alert">{error}</p> : null}
      {testInfo.attempt?.status === 'submitted' || testInfo.attempt?.status === 'expired' ? <Card><p>You have already submitted this test.</p><a href={`/results/${testInfo.attempt.id}`}>View result</a></Card> : <Card><p>{testInfo.questionCount} questions · {formatDuration(testInfo.duration)} · Pass mark {testInfo.passingPercentage}%</p><Button loading={busy} onClick={start}>{testInfo.attempt?.status === 'in_progress' ? 'Resume test' : 'Start test'}</Button></Card>}
    </>
  );
  return (
    <>
      <PageHeader title={attempt.test.title} subtitle={`Time remaining: ${remainingLabel(timeLeft || 0)}`} />
      {error ? <p className="field-error" role="alert">{error}</p> : null}
      {attempt.test.questions.map((question) => (
        <Card key={question.index}>
          <h2>{question.index + 1}. {question.questionText}</h2>
          {question.options.map((option, optionIndex) => <label key={optionIndex} className={`option ${answers[question.index] === optionIndex ? 'selected' : ''}`}><input type="radio" name={`question-${question.index}`} checked={answers[question.index] === optionIndex} onChange={() => setAnswers({ ...answers, [question.index]: optionIndex })} />{option}</label>)}
        </Card>
      ))}
      <Button loading={busy} onClick={submit}>Submit test</Button>
    </>
  );
}

function ResultsPage() {
  return (
    <DataPage title="Test results" subtitle="Review your previous attempts." load={testApi.history}>
      {(attempts) => attempts.length ? <div className="table-wrap"><table><thead><tr><th>Test</th><th>Course</th><th>Submitted</th><th>Score</th><th>Result</th></tr></thead><tbody>{attempts.map((attempt) => <tr key={attempt.id}><td>{attempt.test?.title || 'Test'}</td><td>{attempt.course?.title || 'Course'}</td><td>{formatDate(attempt.submittedAt)}</td><td>{attempt.score ?? 0}/{attempt.totalMarks ?? 0} ({attempt.percentage ?? 0}%)</td><td>{attempt.status === 'in_progress' ? 'In progress' : <a href={`/results/${attempt.id}`}>{attempt.passed ? 'Passed' : attempt.status === 'expired' ? 'Expired' : 'Review'}</a>}</td></tr>)}</tbody></table></div> : <EmptyState title="No results yet" message="Completed test attempts will appear here." />}
    </DataPage>
  );
}

function ResultDetail() {
  const { attemptId } = useParams();
  return (
    <DataPage load={() => testApi.result(attemptId)}>
      {(result) => (
        <>
          <PageHeader title={result.test.title} subtitle={`${result.course?.title || 'Course'} · Submitted ${formatDate(result.submittedAt)}`} />
          <Card><h2>{result.passed ? 'Passed' : 'Keep practicing'}</h2><p>{result.score}/{result.totalMarks} · {result.percentage}% (pass mark {result.passingPercentage}%)</p></Card>
          {result.questions.map((question) => <Card key={question.index}><h3>{question.index + 1}. {question.questionText}</h3>{question.options.map((option, index) => <p key={index}>{question.correctAnswer === index ? '✓ ' : ''}{option}{question.selectedOption === index ? ' — your answer' : ''}</p>)}<small className={question.isCorrect ? 'badge badge-success' : 'badge badge-danger'}>{question.awarded}/{question.points} points</small></Card>)}
        </>
      )}
    </DataPage>
  );
}

function AdminCourses() {
  const toast = useToast();
  const [refresh, setRefresh] = useState(0);
  const [values, setValues] = useState({ title: '', description: '', thumbnail: '', lessonTitle: '', lessonContent: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function createCourse(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const lessons = values.lessonTitle.trim() && values.lessonContent.trim() ? [{ title: values.lessonTitle, content: values.lessonContent }] : [];
      await courseApi.create({ title: values.title, description: values.description, thumbnail: values.thumbnail, lessons });
      setValues({ title: '', description: '', thumbnail: '', lessonTitle: '', lessonContent: '' });
      setRefresh((value) => value + 1);
      toast.push('Course created.', 'success');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeader title="Courses" subtitle="Create and manage learning content." />
      <Card><h2>Create a course</h2><form className="form-stack" onSubmit={createCourse}><Input label="Course title" name="title" minLength={3} maxLength={140} required value={values.title} onChange={(event) => setValues({ ...values, title: event.target.value })} /><Textarea label="Description" name="description" minLength={10} maxLength={5000} required value={values.description} onChange={(event) => setValues({ ...values, description: event.target.value })} /><Input label="Thumbnail URL (optional)" name="thumbnail" type="url" value={values.thumbnail} onChange={(event) => setValues({ ...values, thumbnail: event.target.value })} /><Input label="First lesson title (optional)" name="lessonTitle" value={values.lessonTitle} onChange={(event) => setValues({ ...values, lessonTitle: event.target.value })} /><Textarea label="First lesson content (optional)" name="lessonContent" value={values.lessonContent} onChange={(event) => setValues({ ...values, lessonContent: event.target.value })} />{error ? <p className="field-error">{error}</p> : null}<Button type="submit" loading={busy}>Create course</Button></form></Card>
      <DataPage key={refresh} title="All courses" load={() => courseApi.adminList({ limit: 50 })}>
        {(result) => result.items.length ? <div className="table-wrap"><table><thead><tr><th>Course</th><th>Lessons</th><th>Students</th><th>Status</th><th>Actions</th></tr></thead><tbody>{result.items.map((course) => <tr key={course.id}><td>{course.title}</td><td>{course.lessons.length}</td><td>{course.enrollmentCount}</td><td>{course.status}</td><td><Button size="small" variant="secondary" onClick={async () => { try { await courseApi.setStatus(course.id, course.status === 'active' ? 'inactive' : 'active'); setRefresh((value) => value + 1); } catch (error) { toast.push(getErrorMessage(error), 'danger'); } }}>{course.status === 'active' ? 'Deactivate' : 'Activate'}</Button> <Button size="small" variant="danger" onClick={async () => { if (!window.confirm(`Delete "${course.title}"?`)) return; try { await courseApi.remove(course.id); setRefresh((value) => value + 1); toast.push('Course deleted.', 'success'); } catch (error) { toast.push(getErrorMessage(error), 'danger'); } }}>Delete</Button></td></tr>)}</tbody></table></div> : <EmptyState title="No courses yet" message="Create the first course above." />}
      </DataPage>
    </>
  );
}

function AdminTests() {
  const toast = useToast();
  const [refresh, setRefresh] = useState(0);
  const [courses, setCourses] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [values, setValues] = useState({ title: '', description: '', course: '', duration: 30, passingPercentage: 50, questionText: '', options: '', correctAnswer: 0, points: 1 });
  useEffect(() => { courseApi.adminList({ limit: 50 }).then((response) => setCourses(response.data.data.items)).catch((requestError) => setError(getErrorMessage(requestError))); }, []);
  async function createTest(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const options = values.options.split('\n').map((option) => option.trim()).filter(Boolean);
      await testApi.create({
        title: values.title,
        description: values.description,
        course: values.course,
        duration: Number(values.duration),
        passingPercentage: Number(values.passingPercentage),
        questions: [{ questionText: values.questionText, options, correctAnswer: Number(values.correctAnswer), points: Number(values.points) }],
      });
      setValues({ title: '', description: '', course: '', duration: 30, passingPercentage: 50, questionText: '', options: '', correctAnswer: 0, points: 1 });
      setRefresh((value) => value + 1);
      toast.push('Test created.', 'success');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeader title="Tests" subtitle="Create and manage course assessments." />
      <Card><h2>Create a test</h2>{error ? <p className="field-error" role="alert">{error}</p> : null}<form className="form-stack" onSubmit={createTest}>
        <Input label="Test title" name="title" minLength={3} required value={values.title} onChange={(event) => setValues({ ...values, title: event.target.value })} />
        <Textarea label="Description" name="description" minLength={5} required value={values.description} onChange={(event) => setValues({ ...values, description: event.target.value })} />
        <label className="field"><span>Course</span><select className="select" required value={values.course} onChange={(event) => setValues({ ...values, course: event.target.value })}><option value="">Select a course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
        <div className="grid-stats"><Input label="Duration (minutes)" name="duration" type="number" min="1" max="300" required value={values.duration} onChange={(event) => setValues({ ...values, duration: event.target.value })} /><Input label="Passing percentage" name="passingPercentage" type="number" min="0" max="100" required value={values.passingPercentage} onChange={(event) => setValues({ ...values, passingPercentage: event.target.value })} /></div>
        <Input label="Question" name="questionText" minLength={5} required value={values.questionText} onChange={(event) => setValues({ ...values, questionText: event.target.value })} />
        <Textarea label="Answer options (one per line)" name="options" required value={values.options} onChange={(event) => setValues({ ...values, options: event.target.value })} />
        <Input label="Correct option number (starting at 1)" name="correctAnswer" type="number" min="1" required value={Number(values.correctAnswer) + 1} onChange={(event) => setValues({ ...values, correctAnswer: Number(event.target.value) - 1 })} />
        <Input label="Points for this question" name="points" type="number" min="1" max="100" required value={values.points} onChange={(event) => setValues({ ...values, points: event.target.value })} />
        <Button type="submit" loading={busy} disabled={!courses.length}>Create test</Button>
      </form></Card>
      <DataPage key={refresh} title="All tests" load={() => testApi.adminList({ limit: 50 })}>
        {(result) => result.items.length ? <div className="table-wrap"><table><thead><tr><th>Test</th><th>Course</th><th>Questions</th><th>Submissions</th><th>Status</th><th>Action</th></tr></thead><tbody>{result.items.map((test) => <tr key={test.id}><td>{test.title}</td><td>{test.course?.title}</td><td>{test.questionCount}</td><td>{test.submissionCount}</td><td>{test.status}</td><td><Button size="small" variant="secondary" onClick={async () => { try { await testApi.setStatus(test.id, test.status === 'active' ? 'inactive' : 'active'); setRefresh((value) => value + 1); } catch (requestError) { toast.push(getErrorMessage(requestError), 'danger'); } }}>Set {test.status === 'active' ? 'inactive' : 'active'}</Button></td></tr>)}</tbody></table></div> : <EmptyState title="No tests yet" message="Create an assessment above." />}
      </DataPage>
    </>
  );
}

function AdminStudents() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  return (
    <>
      <PageHeader title="Students" subtitle="Browse registered learners and their course activity." />
      <form className="toolbar" onSubmit={(event) => { event.preventDefault(); setQuery(search); }}><Input label="Search students" name="search" value={search} onChange={(event) => setSearch(event.target.value)} /><Button type="submit">Search</Button></form>
      <DataPage key={query} title="" load={() => dashboardApi.students({ search: query || undefined, limit: 50 })}>
        {(result) => result.items.length ? <div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Courses</th><th>Joined</th></tr></thead><tbody>{result.items.map((student) => <tr key={student.id}><td>{student.name}</td><td>{student.email}</td><td>{student.enrollmentCount}</td><td>{formatDate(student.createdAt)}</td></tr>)}</tbody></table></div> : <EmptyState title="No students found" message="Try changing your search." />}
      </DataPage>
    </>
  );
}

export default function App() {
  const { user } = useAuth();
  const initialRoute = useMemo(() => user?.role === 'admin' ? '/admin/dashboard' : '/dashboard', [user]);
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<AuthPage />} />
      <Route path="/register" element={<AuthPage register />} />
      <Route element={<ProtectedRoute role="student" />}>
        <Route element={<AppLayout role="student" />}>
          <Route path="/dashboard" element={<StudentDashboard />} />
          <Route path="/courses" element={<CourseCatalog />} />
          <Route path="/courses/:courseId" element={<CourseDetail />} />
          <Route path="/tests" element={<StudentTests />} />
          <Route path="/tests/:testId" element={<TakeTest />} />
          <Route path="/results" element={<ResultsPage />} />
          <Route path="/results/:attemptId" element={<ResultDetail />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute role="admin" />}>
        <Route element={<AppLayout role="admin" />}>
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/courses" element={<AdminCourses />} />
          <Route path="/admin/tests" element={<AdminTests />} />
          <Route path="/admin/students" element={<AdminStudents />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to={user ? initialRoute : '/login'} replace />} />
    </Routes>
  );
}
