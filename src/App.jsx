import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowDownToLine, ArrowLeft, ArrowRight, BookOpen, CalendarDays, Camera,
  Check, CheckCheck, ChevronDown, CircleHelp, ClipboardCheck, Clock3, Download,
  FileImage, GraduationCap, LayoutDashboard, LockKeyhole, LogOut, Menu, Moon,
  MoreHorizontal, Plus, Search, Settings2, ShieldCheck, Sparkles, Sun, Upload,
  Users, UserRound, UserRoundCog, Video, X,
} from 'lucide-react';

const rosterSeed = [
  ['Aarav Sharma', 'CS-001', 'Computer Science', 96], ['Aditi Verma', 'CS-002', 'Computer Science', 91],
  ['Ananya Iyer', 'CS-003', 'Computer Science', 88], ['Arjun Mehta', 'CS-004', 'Computer Science', 72],
  ['Diya Kapoor', 'CS-005', 'Computer Science', 98], ['Ishaan Rao', 'CS-006', 'Computer Science', 84],
  ['Kabir Nair', 'CS-007', 'Computer Science', 68], ['Kiara Patel', 'CS-008', 'Computer Science', 93],
  ['Mira Desai', 'CS-009', 'Computer Science', 89], ['Neel Joshi', 'CS-010', 'Computer Science', 77],
  ['Nisha Reddy', 'CS-011', 'Computer Science', 95], ['Pranav Shah', 'CS-012', 'Computer Science', 81],
  ['Rhea Menon', 'CS-013', 'Computer Science', 73], ['Rohan Gupta', 'CS-014', 'Computer Science', 90],
  ['Sana Khan', 'CS-015', 'Computer Science', 87], ['Tara Bose', 'CS-016', 'Computer Science', 99],
  ['Vedant Kulkarni', 'CS-017', 'Computer Science', 78], ['Vihaan Malhotra', 'CS-018', 'Computer Science', 86],
  ['Zara Fernandes', 'CS-019', 'Computer Science', 94], ['Yash Agarwal', 'CS-020', 'Computer Science', 69],
];
const teacherSeed = [
  { name: 'Priya Nair', subject: 'Computer Science', classes: 'CS · Year 2' },
  { name: 'Rahul Menon', subject: 'Mathematics', classes: 'CS · Year 2, IT · Year 1' },
  { name: 'Anika Shah', subject: 'Physics', classes: 'CS · Year 2' },
];
const demoTeachers = ['Priya Nair', 'Rahul Menon', 'Anika Shah'];
const icons = { Admin: ShieldCheck, Teacher: UserRoundCog, Student: GraduationCap };
const roleColors = { Admin: 'violet', Teacher: 'teal', Student: 'pink' };
const navByRole = {
  Admin: [['Overview', LayoutDashboard], ['Students', Users], ['Teachers', UserRoundCog]],
  Teacher: [['Overview', LayoutDashboard], ['Start attendance', Camera], ['Manual correction', ClipboardCheck], ['Attendance report', Activity]],
  Student: [['My dashboard', LayoutDashboard]],
};
const today = new Date();
const dateLabel = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const initialAttendance = Object.fromEntries(rosterSeed.map(([name, , , rate], index) => [
  name, { status: index < 14 ? 'Present' : 'Absent', time: index < 14 ? `09:${String(2 + index * 2).padStart(2, '0')} AM` : '', rate },
]));
const initials = (name = '') => name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();
const readLocal = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; }
};

function App() {
  const [role, setRole] = useState(() => localStorage.getItem('facemark-role') || 'Teacher');
  const [activePage, setActivePage] = useState('Overview');
  const [lightMode, setLightMode] = useState(() => localStorage.getItem('facemark-theme') === 'light');
  const [students, setStudents] = useState(() => readLocal('facemark-students', rosterSeed.map(([name, roll, course, rate]) => ({ name, roll, course, rate }))));
  const [teachers, setTeachers] = useState(() => readLocal('facemark-teachers', teacherSeed));
  const [attendance, setAttendance] = useState(() => readLocal('facemark-attendance', initialAttendance));
  const [markedNames, setMarkedNames] = useState(() => Object.keys(readLocal('facemark-attendance', initialAttendance)).filter((name) => readLocal('facemark-attendance', initialAttendance)[name].status === 'Present'));
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  const [showLogin, setShowLogin] = useState(false);
  const [pickedRole, setPickedRole] = useState('Teacher');
  const [studentForm, setStudentForm] = useState(null);
  const [teacherForm, setTeacherForm] = useState(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [scannerRunning, setScannerRunning] = useState(false);
  const [scanIndex, setScanIndex] = useState(0);
  const [photoUrl, setPhotoUrl] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionTarget, setCorrectionTarget] = useState('');
  const [dateRange, setDateRange] = useState('This month');
  const [subjectFilter, setSubjectFilter] = useState('All subjects');
  const [enrollmentFiles, setEnrollmentFiles] = useState([]);
  const [mobileNav, setMobileNav] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const videoRef = useRef(null);
  const mediaRef = useRef(null);
  const markedRef = useRef(markedNames);

  useEffect(() => { localStorage.setItem('facemark-students', JSON.stringify(students)); }, [students]);
  useEffect(() => { localStorage.setItem('facemark-teachers', JSON.stringify(teachers)); }, [teachers]);
  useEffect(() => { localStorage.setItem('facemark-attendance', JSON.stringify(attendance)); }, [attendance]);
  useEffect(() => { localStorage.setItem('facemark-role', role); }, [role]);
  useEffect(() => { localStorage.setItem('facemark-theme', lightMode ? 'light' : 'dark'); }, [lightMode]);
  useEffect(() => { markedRef.current = markedNames; }, [markedNames]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => () => mediaRef.current?.getTracks().forEach((track) => track.stop()), []);
  useEffect(() => {
    if (!cameraOn || !videoRef.current) return undefined;
    let active = true;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((stream) => {
        if (!active) { stream.getTracks().forEach((track) => track.stop()); return; }
        mediaRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => { setCameraOn(false); setToast('Camera unavailable. Try uploading a classroom photo instead.'); });
    return () => { active = false; mediaRef.current?.getTracks().forEach((track) => track.stop()); mediaRef.current = null; };
  }, [cameraOn, activePage]);
  useEffect(() => {
    if (!scannerRunning) return undefined;
    const timer = window.setInterval(() => {
      setScanIndex((index) => {
        const nextStudent = students[index % students.length];
        if (nextStudent && !markedRef.current.includes(nextStudent.name)) {
          markedRef.current = [...markedRef.current, nextStudent.name];
          setMarkedNames(markedRef.current);
          setAttendance((current) => ({ ...current, [nextStudent.name]: { ...current[nextStudent.name], status: 'Present', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) } }));
        }
        return index + 1;
      });
    }, 850);
    return () => window.clearInterval(timer);
  }, [scannerRunning, students]);

  const presentCount = students.filter((student) => attendance[student.name]?.status === 'Present' || attendance[student.name]?.status === 'Late').length;
  const filteredStudents = useMemo(() => students.filter((student) => `${student.name} ${student.roll} ${student.course}`.toLowerCase().includes(query.toLowerCase())), [students, query]);
  const averageRate = Math.round(students.reduce((sum, student) => sum + Number(student.rate || 0), 0) / Math.max(1, students.length));
  const currentUser = role === 'Student' ? students[0]?.name || 'Aarav Sharma' : role === 'Admin' ? 'Alex Morgan' : 'Priya Nair';
  const navItems = navByRole[role];

  function changePage(page) {
    setActivePage(page);
    setMobileNav(false);
    if (page !== 'Start attendance') {
      setScannerRunning(false);
      setCameraOn(false);
    }
  }
  function chooseRole(nextRole) {
    setRole(nextRole);
    setActivePage('Overview');
    setShowLogin(false);
    setToast(`Welcome to your ${nextRole.toLowerCase()} portal`);
  }
  function saveStudent(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const updated = { name: form.get('name').trim(), roll: form.get('roll').trim(), course: form.get('course'), rate: Number(form.get('rate') || 85) };
    if (studentForm?.roll && students.some((item) => item.roll === updated.roll && item.roll !== studentForm.roll)) { setToast('That roll number is already in use'); return; }
    setStudents((current) => studentForm?.roll ? current.map((item) => item.roll === studentForm.roll ? updated : item) : [...current, updated]);
    setStudentForm(null);
    setEnrollmentFiles([]);
    setToast(studentForm?.roll ? 'Student details updated' : 'Student added to your class');
  }
  function deleteStudent(student) {
    if (!window.confirm(`Remove ${student.name} from this class?`)) return;
    setStudents((current) => current.filter((item) => item.roll !== student.roll));
    setToast('Student removed');
  }
  function saveTeacher(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const updated = { name: form.get('name').trim(), subject: form.get('subject').trim(), classes: form.get('classes').trim() };
    setTeachers((current) => teacherForm?.name ? current.map((item) => item.name === teacherForm.name ? updated : item) : [...current, updated]);
    setTeacherForm(null);
    setToast(teacherForm?.name ? 'Teacher details updated' : 'Teacher added');
  }
  function deleteTeacher(teacher) {
    if (!window.confirm(`Remove ${teacher.name} from the faculty?`)) return;
    setTeachers((current) => current.filter((item) => item.name !== teacher.name));
    setToast('Teacher removed');
  }
  function markStudent(name, status) {
    setAttendance((current) => ({ ...current, [name]: { ...current[name], status, time: current[name]?.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), edited: true, reason: correctionReason || 'Corrected by teacher' } }));
    setMarkedNames((current) => current.includes(name) || status === 'Absent' ? current.filter((item) => item !== name) : [...current, name]);
    setCorrectionTarget('');
    setCorrectionReason('');
    setToast('Attendance saved ✓');
  }
  function finishSession() {
    setScannerRunning(false);
    setAttendance((current) => {
      const finalState = { ...current };
      students.forEach((student) => {
        if (!markedRef.current.includes(student.name)) finalState[student.name] = { ...finalState[student.name], status: 'Absent', time: '' };
      });
      return finalState;
    });
    setToast(`Session complete · ${markedRef.current.length} present, ${students.length - markedRef.current.length} absent`);
  }
  function downloadCsv() {
    const rows = [['Name', 'Roll number', 'Course', 'Attendance', 'Status'], ...students.map((student) => [student.name, student.roll, student.course, `${student.rate}%`, attendance[student.name]?.status || 'Absent'])];
    const csv = rows.map((row) => row.map((field) => `"${String(field).replaceAll('"', '""')}"`).join(',')).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'facemark-attendance.csv';
    link.click();
    URL.revokeObjectURL(link.href);
    setToast('Attendance report exported');
  }
  function uploadPhoto(event) {
    const file = event.target.files?.[0];
    if (file) { setPhotoUrl(URL.createObjectURL(file)); setCameraOn(false); }
  }

  if (showLogin) {
    return <LoginScreen pickedRole={pickedRole} setPickedRole={setPickedRole} onContinue={chooseRole} email={loginEmail} setEmail={setLoginEmail} password={loginPassword} setPassword={setLoginPassword} onCancel={() => setShowLogin(false)} />;
  }

  return (
    <div className={`app-shell ${lightMode ? 'light-mode' : ''}`}>
      <div className="aurora aurora-one" /><div className="aurora aurora-two" /><div className="aurora aurora-three" />
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); changePage('Overview'); }}>
          <span className="brand-mark"><ScanMark /></span><span className="brand-name">face<span>mark</span><small>SMART ATTENDANCE</small></span>
        </a>
        <div className="workspace-picker"><div className="workspace-icon">N</div><span><b>Northstar Academy</b><small>Academic workspace</small></span><ChevronDown size={15} /></div>
        <div className="side-label">WORKSPACE</div>
        <nav className="side-nav">
          {navItems.map(([label, Icon]) => <button key={label} className={`nav-link ${activePage === label ? 'active' : ''}`} onClick={() => changePage(label)}><Icon size={18} strokeWidth={1.8} /><span>{label}</span>{label === 'Start attendance' && <i className="nav-live-dot" />}</button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="plan-card"><div className="plan-icon"><Sparkles size={16} /></div><div><b>FaceMark Pro</b><span>Classroom plan</span></div><ArrowRight size={15} /></div>
          <button className="nav-link" onClick={() => setToast('Help center coming soon')}><CircleHelp size={18} /><span>Help & support</span></button>
          <button className="profile-mini" onClick={() => { setPickedRole(role); setShowLogin(true); }}><div className="avatar avatar-violet">{initials(currentUser)}</div><span><b>{currentUser}</b><small>{role} account</small></span><MoreHorizontal size={19} /></button>
        </div>
      </aside>
      {mobileNav && <button className="mobile-backdrop" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" onClick={() => setMobileNav(!mobileNav)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><b>{activePage}</b></div>
          <div className="top-actions">
            <div className="status-pill"><i /> All systems operational</div>
            <button className="icon-button theme-toggle" onClick={() => setLightMode(!lightMode)} aria-label={`Switch to ${lightMode ? 'dark' : 'light'} mode`}>{lightMode ? <Moon size={18} /> : <Sun size={18} />}</button>
            <button className="avatar top-avatar" onClick={() => { setPickedRole(role); setShowLogin(true); }} aria-label="Change role">{initials(currentUser)}</button>
          </div>
        </header>
        <div className="page-content">
          {activePage === 'Overview' && role === 'Teacher' && <TeacherOverview students={students} attendance={attendance} presentCount={presentCount} averageRate={averageRate} changePage={changePage} />}
          {activePage === 'Overview' && role === 'Admin' && <AdminOverview students={students} teachers={teachers} presentCount={presentCount} changePage={changePage} />}
          {activePage === 'Overview' && role === 'Student' && <StudentOverview student={students[0]} attendance={attendance} />}
          {activePage === 'Start attendance' && role === 'Teacher' && <AttendancePage students={students} presentCount={presentCount} attendance={attendance} cameraOn={cameraOn} setCameraOn={setCameraOn} scannerRunning={scannerRunning} setScannerRunning={setScannerRunning} scanIndex={scanIndex} finishSession={finishSession} videoRef={videoRef} photoUrl={photoUrl} uploadPhoto={uploadPhoto} />}
          {activePage === 'Manual correction' && role === 'Teacher' && <CorrectionPage students={students} attendance={attendance} query={query} setQuery={setQuery} correctionTarget={correctionTarget} setCorrectionTarget={setCorrectionTarget} reason={correctionReason} setReason={setCorrectionReason} markStudent={markStudent} />}
          {activePage === 'Attendance report' && role === 'Teacher' && <ReportPage students={students} attendance={attendance} averageRate={averageRate} dateRange={dateRange} setDateRange={setDateRange} subjectFilter={subjectFilter} setSubjectFilter={setSubjectFilter} downloadCsv={downloadCsv} />}
          {activePage === 'Students' && role === 'Admin' && <StudentsPage students={filteredStudents} allStudents={students} query={query} setQuery={setQuery} onAdd={() => setStudentForm({})} onEdit={(student) => setStudentForm(student)} onDelete={deleteStudent} />}
          {activePage === 'Teachers' && role === 'Admin' && <TeachersPage teachers={teachers} onAdd={() => setTeacherForm({})} onEdit={(teacher) => setTeacherForm(teacher)} onDelete={deleteTeacher} />}
        </div>
      </main>
      {toast && <div className="toast"><span><Check size={16} /></span>{toast}</div>}
      {studentForm && <StudentModal student={studentForm} files={enrollmentFiles} setFiles={setEnrollmentFiles} onClose={() => { setStudentForm(null); setEnrollmentFiles([]); }} onSave={saveStudent} />}
      {teacherForm && <TeacherModal teacher={teacherForm} onClose={() => setTeacherForm(null)} onSave={saveTeacher} />}
    </div>
  );
}

function ScanMark() {
  return <svg viewBox="0 0 42 42" fill="none" aria-hidden="true"><path d="M14 5H9a4 4 0 0 0-4 4v5m23-9h5a4 4 0 0 1 4 4v5M5 28v5a4 4 0 0 0 4 4h5m23-9v5a4 4 0 0 1-4 4h-5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /><circle cx="21" cy="17" r="6" stroke="currentColor" strokeWidth="2.6" /><path d="M11 33c1.8-5.2 5.2-7.8 10-7.8s8.2 2.6 10 7.8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>;
}

function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}
function MetricCard({ label, value, note, icon: Icon, tone, trend }) {
  return <article className={`metric-card tone-${tone}`}><div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={18} /></span></div><strong>{value}</strong><div className="metric-note"><span className={trend === 'up' ? 'trend-up' : ''}>{note}</span></div></article>;
}
function Avatar({ name, tone = 'violet', size }) { return <div className={`avatar avatar-${tone} ${size ? `avatar-${size}` : ''}`}>{initials(name)}</div>; }

function TeacherOverview({ students, attendance, presentCount, averageRate, changePage }) {
  return <>
    <PageHeading eyebrow={`THURSDAY · ${dateLabel.toUpperCase()}`} title="Good morning, Priya ✨" description="Here’s what’s happening with your classroom today." action={<button className="button-primary" onClick={() => changePage('Start attendance')}><Camera size={17} /> Start attendance <ArrowRight size={16} /></button>} />
    <div className="metric-grid">
      <MetricCard label="Students in class" value={students.length} note="Year 2 · Computer Science" icon={Users} tone="violet" />
      <MetricCard label="Marked present" value={`${presentCount} / ${students.length}`} note={`${Math.round(presentCount / Math.max(1, students.length) * 100)}% attendance today`} icon={CheckCheck} tone="teal" trend="up" />
      <MetricCard label="Class average" value={`${averageRate}%`} note="+2.4% from last month" icon={Activity} tone="pink" trend="up" />
      <MetricCard label="Classes today" value="04" note="Next class · 10:30 AM" icon={CalendarDays} tone="blue" />
    </div>
    <div className="dashboard-grid">
      <section className="panel trend-panel"><div className="panel-heading"><div><h2>Attendance overview</h2><p>Your class attendance over time</p></div><button className="select-button" onClick={() => changePage('Attendance report')}>Last 7 days <ChevronDown size={14} /></button></div><TrendChart /></section>
      <section className="panel class-panel"><div className="panel-heading"><div><h2>Today’s classes</h2><p>Thursday, November 12</p></div><button className="dots-button" aria-label="More classes"><MoreHorizontal size={20} /></button></div><div className="class-item class-current"><span className="class-accent" /><span className="class-time">09:00 — 10:00</span><b>Computer Science</b><small>Year 2 · Room 204</small><span className="class-tag live">In progress</span></div><div className="class-item"><span className="class-accent accent-pink" /><span className="class-time">10:30 — 11:30</span><b>Data Structures</b><small>Year 2 · Room 204</small><span className="class-tag">Upcoming</span></div><div className="class-item"><span className="class-accent accent-blue" /><span className="class-time">12:00 — 01:00</span><b>Computer Networks</b><small>Year 2 · Lab 3</small><span className="class-tag">Upcoming</span></div></section>
    </div>
    <section className="panel roster-panel"><div className="panel-heading"><div><h2>Class snapshot</h2><p>A quick look at your students’ attendance</p></div><button className="text-button" onClick={() => changePage('Attendance report')}>View report <ArrowRight size={15} /></button></div><div className="roster-list">{students.slice(0, 5).map((student, index) => <div className="roster-row" key={student.roll}><Avatar name={student.name} tone={['violet', 'teal', 'pink', 'blue', 'amber'][index % 5]} /><div className="roster-person"><b>{student.name}</b><small>{student.roll}</small></div><div className="mini-progress"><i style={{ width: `${student.rate}%` }} /></div><span className="rate-value">{student.rate}%</span><StatusBadge status={attendance[student.name]?.status || 'Absent'} /></div>)}</div></section>
    <div className="privacy-note"><LockKeyhole size={15} /><span>Student face data is processed securely and never shared outside your school.</span><button onClick={() => changePage('Start attendance')}>Learn about privacy <ArrowRight size={14} /></button></div>
  </>;
}

function AdminOverview({ students, teachers, presentCount, changePage }) {
  return <>
    <PageHeading eyebrow="ADMINISTRATOR PORTAL" title="Your school at a glance" description="Manage your people and keep every classroom in sync." action={<button className="button-primary" onClick={() => changePage('Students')}><Plus size={17} /> Add a student</button>} />
    <div className="metric-grid"><MetricCard label="Total students" value={students.length} note="Across 4 active classes" icon={Users} tone="violet" /><MetricCard label="Teachers" value={teachers.length} note="3 subjects covered" icon={UserRoundCog} tone="teal" /><MetricCard label="Present today" value={presentCount} note={`${Math.round(presentCount / Math.max(1, students.length) * 100)}% of enrolled students`} icon={CheckCheck} tone="pink" /><MetricCard label="Attendance sessions" value="08" note="Across all classes today" icon={ClipboardCheck} tone="blue" /></div>
    <div className="dashboard-grid admin-grid"><section className="panel"><div className="panel-heading"><div><h2>People</h2><p>Your school community</p></div></div><div className="people-overview"><div className="people-row"><span className="people-icon violet-icon"><Users size={20} /></span><span><b>Students</b><small>Manage enrollment and profiles</small></span><strong>{students.length}</strong><button className="icon-button" onClick={() => changePage('Students')} aria-label="Manage students"><ArrowRight size={17} /></button></div><div className="people-row"><span className="people-icon teal-icon"><UserRoundCog size={20} /></span><span><b>Teachers</b><small>Subjects and assigned classes</small></span><strong>{teachers.length}</strong><button className="icon-button" onClick={() => changePage('Teachers')} aria-label="Manage teachers"><ArrowRight size={17} /></button></div></div></section><section className="panel"><div className="panel-heading"><div><h2>Today’s attendance</h2><p>Computer Science · Year 2</p></div><span className="class-tag live">Live session</span></div><div className="attendance-dial"><div className="dial" style={{ '--dial': `${presentCount / Math.max(students.length, 1) * 100}%` }}><span><b>{Math.round(presentCount / Math.max(students.length, 1) * 100)}%</b><small>present</small></span></div><div className="dial-legend"><span><i className="dot teal-dot" /> Present <b>{presentCount}</b></span><span><i className="dot red-dot" /> Absent <b>{students.length - presentCount}</b></span></div></div></section></div>
    <section className="panel roster-panel"><div className="panel-heading"><div><h2>Recently active students</h2><p>Latest roster activity</p></div><button className="text-button" onClick={() => changePage('Students')}>Manage students <ArrowRight size={15} /></button></div><div className="roster-list">{students.slice(0, 4).map((student, index) => <div className="roster-row" key={student.roll}><Avatar name={student.name} tone={['violet', 'teal', 'pink', 'blue'][index]} /><div className="roster-person"><b>{student.name}</b><small>{student.roll} · Year 2</small></div><span className="roster-spacer" /><StatusBadge status={attendance[student.name]?.status || 'Absent'} /></div>)}</div></section>
  </>;
}

function AttendancePage({ students, presentCount, attendance, cameraOn, setCameraOn, scannerRunning, setScannerRunning, scanIndex, finishSession, videoRef, photoUrl, uploadPhoto }) {
  const overlays = [
    { x: 15, y: 30, name: students[(scanIndex + 1) % students.length]?.name, confidence: '98.4%' },
    { x: 39, y: 19, name: students[(scanIndex + 2) % students.length]?.name, confidence: '96.8%' },
    { x: 61, y: 34, name: students[(scanIndex + 3) % students.length]?.name, confidence: '99.1%' },
    { x: 78, y: 21, name: students[(scanIndex + 4) % students.length]?.name, confidence: '91.7%', unknown: true },
    { x: 29, y: 56, name: students[(scanIndex + 5) % students.length]?.name, confidence: '97.2%' },
    { x: 55, y: 63, name: students[(scanIndex + 6) % students.length]?.name, confidence: '94.6%' },
  ];
  return <>
    <PageHeading eyebrow="LIVE ATTENDANCE · COMPUTER SCIENCE" title="Classroom check-in" description="Start a session and let FaceMark do the headcount for you." action={<div className="session-date"><CalendarDays size={16} /> {dateLabel}</div>} />
    <div className="attendance-layout">
      <section className="panel camera-panel"><div className="camera-toolbar"><div className="camera-title"><span className={scannerRunning ? 'camera-live' : 'camera-idle'} />{scannerRunning ? 'Camera is live' : 'Camera preview'}<span className="camera-resolution">HD · 30 FPS</span></div><button className="dots-button" aria-label="Camera settings"><Settings2 size={17} /></button></div>
        <div className={`camera-stage ${photoUrl ? 'has-photo' : ''}`}>
          {photoUrl ? <img className="camera-photo" src={photoUrl} alt="Uploaded classroom preview" /> : cameraOn ? <video ref={videoRef} className="camera-video" autoPlay muted playsInline /> : <div className="camera-placeholder"><div className="camera-illustration"><div className="camera-lens"><Camera size={30} /></div><span className="face-shape face-shape-one" /><span className="face-shape face-shape-two" /><span className="face-shape face-shape-three" /></div><b>Your classroom, in focus.</b><span>Start your camera or upload a class photo to begin.</span></div>}
          {(scannerRunning || photoUrl) && <><div className="scan-line" />{overlays.map((face, index) => <div key={index} className={`face-box ${face.unknown ? 'face-unknown' : ''}`} style={{ left: `${face.x}%`, top: `${face.y}%` }}><span className="face-name">{face.unknown ? 'Unknown face' : face.name}</span><span className="face-confidence">{face.confidence}</span></div>)}</>}
          {scannerRunning && <div className="scanning-indicator"><i /> SCANNING CLASSROOM</div>}
        </div>
        <div className="camera-controls"><button className={`button-secondary ${cameraOn ? 'control-active' : ''}`} onClick={() => { setCameraOn(!cameraOn); }}><Video size={16} />{cameraOn ? 'Camera on' : 'Use webcam'}</button><label className="button-secondary upload-button"><Upload size={16} /> Upload photo<input type="file" accept="image/*" onChange={uploadPhoto} /></label><span className="local-note"><LockKeyhole size={13} /> Images stay on this device</span></div>
        {scannerRunning && <div className="demo-notice"><Sparkles size={14} /> Preview mode: face matching is simulated with your demo roster.</div>}
      </section>
      <aside className="panel session-panel"><div className="session-panel-heading"><span className="session-orb"><Activity size={19} /></span><div><h2>Session progress</h2><p>CS · Year 2 · Room 204</p></div><span className="session-status"><i /> LIVE</span></div>
        <div className="recognition-counter"><div><strong>{presentCount}<span> / {students.length}</span></strong><p>students recognized</p></div><div className="counter-ring" style={{ '--dial': `${presentCount / Math.max(students.length, 1) * 100}%` }}><Check size={19} /></div></div>
        <div className="session-progress"><span style={{ width: `${presentCount / Math.max(students.length, 1) * 100}%` }} /></div>
        <div className="session-stats"><span><i className="dot teal-dot" /> Present <b>{presentCount}</b></span><span><i className="dot amber-dot" /> Remaining <b>{students.length - presentCount}</b></span></div>
        <div className="recognized-list-heading"><span>RECENTLY RECOGNIZED</span><span>View all <ArrowRight size={12} /></span></div>
        <div className="recognized-list">{students.filter((student) => attendance[student.name]?.status === 'Present').slice(-4).reverse().map((student, index) => <div className="recognized-student" key={student.roll}><Avatar name={student.name} tone={['teal', 'violet', 'pink', 'blue'][index]} size="small" /><span><b>{student.name}</b><small>{student.roll}</small></span><span className="recognized-time"><Check size={12} />{attendance[student.name]?.time || '09:24 AM'}</span></div>)}</div>
        <div className="session-footer"><button className="button-secondary full-width" onClick={() => setCameraOn(false)}><Clock3 size={15} /> Pause session</button><button className="button-primary finish-button" onClick={finishSession}><CheckCheck size={16} /> Finish session</button></div>
      </aside>
    </div>
    <div className="privacy-note"><LockKeyhole size={15} /><span>Face matching is processed on-device. Biometric templates are encrypted and never stored in photos.</span><button>Privacy details <ArrowRight size={14} /></button></div>
  </>;
}

function CorrectionPage({ students, attendance, query, setQuery, correctionTarget, setCorrectionTarget, reason, setReason, markStudent }) {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const list = students.filter((student) => `${student.name} ${student.roll}`.toLowerCase().includes(query.toLowerCase()));
  return <>
    <PageHeading eyebrow="ATTENDANCE MANAGEMENT" title="Manual correction" description="Make a careful adjustment when someone’s status needs a second look." action={<div className="session-date"><CalendarDays size={16} /><input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} /></div>} />
    <section className="panel correction-panel"><div className="correction-toolbar"><div><h2>Computer Science · Year 2</h2><p>{new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p></div><label className="search-field"><Search size={16} /><input placeholder="Search students…" value={query} onChange={(event) => setQuery(event.target.value)} /></label></div>
      <div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>ROLL NO.</th><th>STATUS</th><th>CHECK-IN</th><th>LAST UPDATED</th><th /></tr></thead><tbody>{list.map((student, index) => { const record = attendance[student.name] || { status: 'Absent' }; return <tr key={student.roll}><td><div className="table-person"><Avatar name={student.name} tone={['violet', 'teal', 'pink', 'blue'][index % 4]} size="small" /><div><b>{student.name}</b>{record.edited && <span className="edited-badge">EDITED BY TEACHER</span>}</div></div></td><td className="muted-cell">{student.roll}</td><td><StatusBadge status={record.status} /></td><td className="muted-cell">{record.time || '—'}</td><td className="muted-cell">{record.edited ? 'Just now' : 'Auto-marked'}</td><td><button className="text-button" onClick={() => { setCorrectionTarget(student.name); setReason(record.reason || ''); }}>Edit status</button></td></tr>; })}</tbody></table></div>
      <div className="table-footer"><span>Showing <b>{list.length}</b> of {students.length} students</span><div className="pagination"><button aria-label="Previous page"><ArrowLeft size={15} /></button><button className="page-current">1</button><button aria-label="Next page"><ArrowRight size={15} /></button></div></div>
    </section>
    {correctionTarget && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCorrectionTarget(''); }}><form className="modal-card" onSubmit={(event) => { event.preventDefault(); markStudent(correctionTarget, new FormData(event.currentTarget).get('status')); }}><button type="button" className="modal-close" onClick={() => setCorrectionTarget('')} aria-label="Close"><X size={19} /></button><div className="modal-icon teal-icon"><ClipboardCheck size={22} /></div><div className="eyebrow">ATTENDANCE CORRECTION</div><h2>Update {correctionTarget}’s status</h2><p>Changes are logged with your teacher account.</p><label className="form-label">New status<select name="status" defaultValue={attendance[correctionTarget]?.status || 'Absent'}><option>Present</option><option>Absent</option><option>Late</option></select></label><label className="form-label">Reason note<textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Add context for this correction…" rows={3} /></label><button className="button-primary modal-submit" type="submit"><Check size={16} /> Save correction</button></form></div>}
  </>;
}

function ReportPage({ students, attendance, averageRate, dateRange, setDateRange, subjectFilter, setSubjectFilter, downloadCsv }) {
  const [below75, setBelow75] = useState(true);
  const reportStudents = students.filter((student) => !below75 || student.rate < 75 || student.rate >= 75);
  return <>
    <PageHeading eyebrow="INSIGHTS & REPORTS" title="Attendance report" description="Spot patterns early and help every student stay on track." action={<button className="button-primary" onClick={downloadCsv}><ArrowDownToLine size={17} /> Export CSV</button>} />
    <div className="report-filters"><label><CalendarDays size={15} /><select value={dateRange} onChange={(event) => setDateRange(event.target.value)}><option>This month</option><option>Last 30 days</option><option>This semester</option></select><ChevronDown size={14} /></label><label><BookOpen size={15} /><select value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)}><option>All subjects</option><option>Computer Science</option><option>Mathematics</option><option>Physics</option></select><ChevronDown size={14} /></label><label className="toggle-filter"><input type="checkbox" checked={below75} onChange={(event) => setBelow75(event.target.checked)} /><span className="toggle-track" /><span>Flag below 75%</span></label></div>
    <div className="report-summary-grid"><MetricCard label="Class average" value={`${averageRate}%`} note="+2.4% compared to last month" icon={Activity} tone="violet" trend="up" /><MetricCard label="Students on track" value={students.filter((student) => student.rate >= 75).length} note="Attendance at or above 75%" icon={CheckCheck} tone="teal" /><MetricCard label="Need attention" value={students.filter((student) => student.rate < 75).length} note="Below the 75% threshold" icon={Users} tone="pink" /></div>
    <div className="dashboard-grid report-grid"><section className="panel trend-panel report-chart-panel"><div className="panel-heading"><div><h2>Daily attendance trends</h2><p>Class attendance across the selected period</p></div><span className="chart-legend"><i /> Attendance</span></div><TrendChart /></section><section className="panel average-panel"><div className="panel-heading"><div><h2>Subject average</h2><p>Attendance by subject</p></div></div>{[['Computer Science', 86], ['Mathematics', 91], ['Physics', 78]].map(([name, rate]) => <div className="subject-progress" key={name}><div><span>{name}</span><b>{rate}%</b></div><div><i style={{ width: `${rate}%` }} /></div></div>)}</section></div>
    <section className="panel correction-panel report-table"><div className="panel-heading"><div><h2>Student attendance</h2><p>Per-student attendance for {dateRange.toLowerCase()}</p></div><span className="class-tag">{reportStudents.length} students</span></div><div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>ROLL NO.</th><th>ATTENDANCE</th><th>STATUS</th><th>SESSIONS</th></tr></thead><tbody>{reportStudents.map((student, index) => <tr key={student.roll}><td><div className="table-person"><Avatar name={student.name} tone={['violet', 'teal', 'pink', 'blue'][index % 4]} size="small" /><div><b>{student.name}</b></div></div></td><td className="muted-cell">{student.roll}</td><td><div className={`report-rate ${student.rate < 75 ? 'rate-low' : ''}`}><span>{student.rate}%</span><div><i style={{ width: `${student.rate}%` }} /></div></div></td><td><StatusBadge status={student.rate < 75 ? 'Needs attention' : attendance[student.name]?.status || 'Present'} /></td><td className="muted-cell">{Math.round(student.rate * .22)} / 22</td></tr>)}</tbody></table></div></section>
  </>;
}

function StudentsPage({ students, allStudents, query, setQuery, onAdd, onEdit, onDelete }) {
  return <>
    <PageHeading eyebrow="PEOPLE MANAGEMENT" title="Students" description="Manage your student roster, profiles, and face enrollment." action={<button className="button-primary" onClick={onAdd}><Plus size={17} /> Add student</button>} />
    <div className="mini-metric-row"><span><b>{allStudents.length}</b> enrolled students</span><span><i className="dot teal-dot" /> {allStudents.length} active</span><span><i className="dot violet-dot" /> CS · Year 2</span></div>
    <section className="panel correction-panel"><div className="correction-toolbar"><div><h2>Student roster</h2><p>Computer Science · Year 2</p></div><label className="search-field"><Search size={16} /><input placeholder="Search by name or roll no." value={query} onChange={(event) => setQuery(event.target.value)} /></label></div>
      <div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>ROLL NO.</th><th>CLASS</th><th>FACE ENROLLMENT</th><th>ATTENDANCE</th><th>ACTIONS</th></tr></thead><tbody>{students.map((student, index) => <tr key={student.roll}><td><div className="table-person"><Avatar name={student.name} tone={['violet', 'teal', 'pink', 'blue'][index % 4]} size="small" /><div><b>{student.name}</b><small>Student account</small></div></div></td><td className="muted-cell">{student.roll}</td><td className="muted-cell">{student.course}</td><td><span className="enrollment-tag"><Check size={12} /> Enrolled · 3 photos</span></td><td><span className="table-rate">{student.rate}%</span></td><td><div className="row-actions"><button onClick={() => onEdit(student)}>Edit</button><button className="delete-action" onClick={() => onDelete(student)}>Remove</button></div></td></tr>)}</tbody></table></div>
      {!students.length && <div className="empty-state"><Users size={28} /><h3>No students found</h3><p>Try a different search or add your first student.</p></div>}
      <div className="table-footer"><span>Showing <b>{students.length}</b> of {allStudents.length} students</span><div className="pagination"><button aria-label="Previous page"><ArrowLeft size={15} /></button><button className="page-current">1</button><button aria-label="Next page"><ArrowRight size={15} /></button></div></div>
    </section>
  </>;
}

function TeachersPage({ teachers, onAdd, onEdit, onDelete }) {
  return <>
    <PageHeading eyebrow="PEOPLE MANAGEMENT" title="Teachers" description="Manage teacher profiles, subjects, and assigned classes." action={<button className="button-primary" onClick={onAdd}><Plus size={17} /> Add teacher</button>} />
    <div className="mini-metric-row"><span><b>{teachers.length}</b> faculty members</span><span><i className="dot teal-dot" /> {new Set(teachers.map((teacher) => teacher.subject)).size} subjects covered</span></div>
    <section className="panel correction-panel"><div className="correction-toolbar"><div><h2>Faculty directory</h2><p>Manage your teaching team</p></div><span className="class-tag">{teachers.length} teachers</span></div><div className="teacher-card-grid">{teachers.map((teacher, index) => <article className="teacher-card" key={teacher.name}><div className="teacher-card-top"><Avatar name={teacher.name} tone={['teal', 'violet', 'pink'][index % 3]} /><button className="dots-button" onClick={() => onEdit(teacher)} aria-label={`Edit ${teacher.name}`}><MoreHorizontal size={19} /></button></div><h3>{teacher.name}</h3><span className="subject-tag">{teacher.subject}</span><div className="teacher-classes"><BookOpen size={15} /> {teacher.classes}</div><div className="teacher-card-actions"><button onClick={() => onEdit(teacher)}>Edit profile</button><button className="delete-action" onClick={() => onDelete(teacher)}>Remove</button></div></article>)}<button className="add-teacher-card" onClick={onAdd}><span><Plus size={19} /></span><b>Add a teacher</b><small>Invite a new faculty member</small></button></div></section>
  </>;
}

function StudentOverview({ student, attendance }) {
  const rate = student?.rate || 91;
  const calendarDays = Array.from({ length: 35 }, (_, index) => index < 5 ? '' : index - 4);
  const breakdown = [['Computer Science', 92, 'teal'], ['Mathematics', 86, 'violet'], ['Physics', 95, 'pink']];
  return <>
    <PageHeading eyebrow="STUDENT PORTAL · MY DASHBOARD" title={`Hey, ${student?.name?.split(' ')[0] || 'Aarav'}! 👋`} description="Here’s your attendance journey so far. Keep up the great work!" action={<div className="session-date"><CalendarDays size={16} /> Academic year 2025–26</div>} />
    <div className="student-hero"><div><span className="eyebrow">YOUR ATTENDANCE</span><h2>You’re showing up.<br /><span>That matters.</span></h2><p>You’ve attended almost every class this month. Keep your momentum going!</p><div className="streak-pill"><Sparkles size={15} /> 8-day attendance streak</div></div><div className="attendance-ring" style={{ '--dial': `${rate}%` }}><div><b>{rate}<small>%</small></b><span>overall</span></div><Sparkles className="ring-sparkle" size={17} /></div><div className="hero-decoration decoration-one" /><div className="hero-decoration decoration-two" /></div>
    <div className="student-stats"><MetricCard label="Classes attended" value="42" note="Out of 46 classes" icon={CheckCheck} tone="teal" /><MetricCard label="This month" value="94%" note="You’re doing amazing!" icon={CalendarDays} tone="violet" /><MetricCard label="Classes missed" value="04" note="Try to keep this low" icon={Clock3} tone="pink" /></div>
    <div className="dashboard-grid student-grid"><section className="panel calendar-panel"><div className="panel-heading"><div><h2>November 2026</h2><p>Your attendance calendar</p></div><div className="calendar-arrows"><button aria-label="Previous month"><ArrowLeft size={14} /></button><button aria-label="Next month"><ArrowRight size={14} /></button></div></div><div className="calendar-grid">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span className="calendar-weekday" key={`${day}-${index}`}>{day}</span>)}{calendarDays.map((day, index) => <span key={index} className={`calendar-day ${day && day < 13 ? day % 8 === 0 ? 'day-absent' : day % 5 === 0 ? 'day-late' : 'day-present' : ''} ${day === 12 ? 'today-day' : ''}`}>{day}</span>)}</div><div className="calendar-legend"><span><i className="dot teal-dot" /> Present</span><span><i className="dot red-dot" /> Absent</span><span><i className="dot amber-dot" /> Late</span></div></section><section className="panel subject-panel"><div className="panel-heading"><div><h2>By subject</h2><p>Attendance across your classes</p></div></div>{breakdown.map(([subject, value, tone]) => <div className="subject-progress student-subject" key={subject}><div><span>{subject}</span><b>{value}%</b></div><div><i className={`progress-${tone}`} style={{ width: `${value}%` }} /></div></div>)}<div className="attendance-tip"><span><Sparkles size={16} /></span><p><b>Little reminder</b><br />You need 75% attendance to be eligible for exams. You’re comfortably on track!</p></div></section></div>
    <div className="privacy-note"><LockKeyhole size={15} /><span>Your attendance is private and can only be viewed by you and your teachers.</span></div>
  </>;
}

function TrendChart() {
  const bars = [56, 70, 63, 82, 74, 91, 80, 68, 87, 77, 95, 84];
  return <div className="chart-wrap"><div className="chart-y-labels"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div><div className="chart-main"><div className="chart-grid-lines"><i /><i /><i /><i /><i /></div><div className="chart-bars">{bars.map((height, index) => <span key={index} className={index === 10 ? 'bar-highlight' : ''} style={{ height: `${height}%` }}><i>{height}%</i></span>)}</div><div className="chart-x-labels"><span>Nov 06</span><span>Nov 07</span><span>Nov 08</span><span>Nov 09</span><span>Nov 10</span><span>Nov 11</span><span>Nov 12</span></div></div></div>;
}
function StatusBadge({ status }) {
  const normalized = status === 'Needs attention' ? 'attention' : status.toLowerCase();
  return <span className={`status-badge status-${normalized}`}><i />{status}</span>;
}

function StudentModal({ student, files, setFiles, onClose, onSave }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><form className="modal-card" onSubmit={onSave}><button type="button" className="modal-close" onClick={onClose} aria-label="Close"><X size={19} /></button><div className="modal-icon violet-icon"><GraduationCap size={22} /></div><div className="eyebrow">STUDENT PROFILE</div><h2>{student.roll ? 'Edit student' : 'Add a student'}</h2><p>Student details and secure face enrollment.</p><label className="form-label">Full name<input name="name" defaultValue={student.name} placeholder="e.g. Alex Johnson" required /></label><div className="form-two-col"><label className="form-label">Roll number<input name="roll" defaultValue={student.roll} placeholder="CS-021" required /></label><label className="form-label">Class<select name="course" defaultValue={student.course || 'Computer Science'}><option>Computer Science</option><option>Mathematics</option><option>Physics</option></select></label></div><label className="form-label">Attendance percentage<input name="rate" type="number" min="0" max="100" defaultValue={student.rate || 85} /></label><div className="enrollment-upload"><span className="enrollment-upload-icon"><Camera size={17} /></span><span><b>Face enrollment</b><small>Capture or upload 3–5 clear photos</small></span><label className="button-small">{files.length ? `${files.length} photos` : 'Add photos'}<input type="file" accept="image/*" multiple onChange={(event) => setFiles(Array.from(event.target.files || []).slice(0, 5))} /></label></div>{files.length > 0 && <div className="file-count"><Check size={13} /> {files.length} enrollment photo{files.length > 1 ? 's' : ''} selected</div>}<div className="enrollment-hint"><LockKeyhole size={13} /> Photos are processed locally and are not uploaded in this demo.</div><button className="button-primary modal-submit" type="submit"><Check size={16} /> {student.roll ? 'Save changes' : 'Add student'}</button></form></div>;
}
function TeacherModal({ teacher, onClose, onSave }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><form className="modal-card" onSubmit={onSave}><button type="button" className="modal-close" onClick={onClose} aria-label="Close"><X size={19} /></button><div className="modal-icon teal-icon"><UserRoundCog size={22} /></div><div className="eyebrow">FACULTY PROFILE</div><h2>{teacher.name ? 'Edit teacher' : 'Add a teacher'}</h2><p>Set up a teacher profile and assign classes.</p><label className="form-label">Full name<input name="name" defaultValue={teacher.name} placeholder="e.g. Alex Johnson" required /></label><label className="form-label">Subject<input name="subject" defaultValue={teacher.subject} placeholder="e.g. Computer Science" required /></label><label className="form-label">Assigned classes<input name="classes" defaultValue={teacher.classes} placeholder="e.g. CS · Year 2" required /></label><div className="enrollment-hint"><LockKeyhole size={13} /> Teachers can only access their assigned classes.</div><button className="button-primary modal-submit" type="submit"><Check size={16} /> {teacher.name ? 'Save changes' : 'Add teacher'}</button></form></div>;
}

function LoginScreen({ pickedRole, setPickedRole, onContinue, email, setEmail, password, setPassword, onCancel }) {
  return <div className="login-shell"><div className="aurora aurora-one" /><div className="aurora aurora-two" /><div className="login-top"><a className="brand" href="#" onClick={(event) => event.preventDefault()}><span className="brand-mark"><ScanMark /></span><span className="brand-name">face<span>mark</span><small>SMART ATTENDANCE</small></span></a><button className="text-button" onClick={onCancel}><ArrowLeft size={15} /> Back to dashboard</button></div><div className="login-content"><div className="login-heading"><span className="eyebrow"><Sparkles size={13} /> WELCOME TO FACEMARK</span><h1>Attendance, made <span>effortless.</span></h1><p>Choose your portal to get started with a smarter classroom.</p></div><div className="role-cards">{['Admin', 'Teacher', 'Student'].map((role) => { const Icon = icons[role]; return <button key={role} className={`role-card role-${roleColors[role]} ${pickedRole === role ? 'role-selected' : ''}`} onClick={() => setPickedRole(role)}><span className="role-icon"><Icon size={22} /></span><span className="role-copy"><b>{role}</b><small>{role === 'Admin' ? 'Manage your school' : role === 'Teacher' ? 'Your classes & attendance' : 'Your attendance journey'}</small></span><span className="role-radio"><i /></span></button>; })}</div><form className="login-form" onSubmit={(event) => { event.preventDefault(); onContinue(pickedRole); }}><div className="login-form-heading"><div><b>Sign in as {pickedRole}</b><span>Use any email and password for this demo.</span></div><span className="demo-badge"><i /> DEMO</span></div><label className="form-label">Email address<input type="email" placeholder="you@school.edu" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><label className="form-label">Password<input type="password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label><button className={`button-primary login-submit login-${roleColors[pickedRole]}`} type="submit">Continue to {pickedRole} portal <ArrowRight size={16} /></button></form><div className="login-privacy"><LockKeyhole size={13} /> Your school data is private and secure.</div></div><footer className="login-footer"><span>© 2026 FaceMark</span><span>Made for classrooms everywhere <span className="footer-heart">♥</span></span></footer></div>;
}

export default App;
