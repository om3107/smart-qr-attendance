import { useState, useEffect } from 'react';
import * as React from 'react';
import { db } from '../firebase';
import { collection, addDoc, query, where, onSnapshot, orderBy, serverTimestamp, Timestamp, doc, getDocs, updateDoc } from 'firebase/firestore';
import { UserProfile, Session, AttendanceRecord } from '../types';
import { QRCodeSVG } from 'qrcode.react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Clock, Users, History, BarChart3, X, MapPin, CheckCircle2 } from 'lucide-react';
import { formatTime } from '../utils/helpers';
import { cn } from '../utils/cn';
import { format } from 'date-fns';

interface TeacherDashboardProps {
  profile: UserProfile;
}

export default function TeacherDashboard({ profile }: TeacherDashboardProps) {
  const [showForm, setShowForm] = useState(false);
  const [topic, setTopic] = useState('');
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [sessionAttendance, setSessionAttendance] = useState<AttendanceRecord[]>([]);
  const [allSessions, setAllSessions] = useState<Session[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [selectedSessionAttendance, setSelectedSessionAttendance] = useState<AttendanceRecord[]>([]);
  const [studentSummary, setStudentSummary] = useState<any[]>([]);
  const [studentRollNumbers, setStudentRollNumbers] = useState<{ [uid: string]: number }>({});

  // Fetch all sessions created by this teacher
  useEffect(() => {
    if (!db) return;
    
    // Fetch student roll numbers
    const studentsQuery = query(collection(db, 'users'), where('role', '==', 'Student'));
    getDocs(studentsQuery).then(snap => {
      const rollNumbers: { [uid: string]: number } = {};
      snap.docs.forEach(doc => {
        const data = doc.data();
        if (data.rollNumber) {
          rollNumbers[data.uid] = data.rollNumber;
        }
      });
      setStudentRollNumbers(rollNumbers);
    });
    
    const q = query(
      collection(db, 'sessions'),
      where('createdBy', '==', profile.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const sessions = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Session));
      setAllSessions(sessions);
      calculateSummary(sessions);
    }, (err: any) => {
      console.error("Sessions history error:", err);
      if (err.code === 'failed-precondition' && err.message.includes('index')) {
        const indexUrl = err.message.match(/https:\/\/console\.firebase\.google\.com[^\s]*/)?.[0];
        alert(`Missing Index: Please create the required Firestore index using this link: ${indexUrl}`);
      }
    });

    return () => unsubscribe();
  }, [profile.uid]);

  // Real-time attendance for active session
  useEffect(() => {
    if (!activeSession || !db) return;

    const q = query(
      collection(db, 'attendance'),
      where('sessionId', '==', activeSession.sessionId),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const attendanceData = snapshot.docs.map(doc => doc.data() as AttendanceRecord);
      
      // Sort by roll number
      const sorted = [...attendanceData].sort((a, b) => {
        const rollA = studentRollNumbers[a.studentId];
        const rollB = studentRollNumbers[b.studentId];
        
        if (rollA !== undefined && rollB !== undefined) {
          return rollA - rollB;
        }
        if (rollA !== undefined) return -1;
        if (rollB !== undefined) return 1;
        return 0;
      });
      
      setSessionAttendance(sorted);
    });

    return () => unsubscribe();
  }, [activeSession, studentRollNumbers]);

  // Timer for active session
  useEffect(() => {
    if (!activeSession) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const expires = activeSession.expiresAt.toMillis();
      const diff = Math.max(0, Math.floor((expires - now) / 1000));
      setTimeLeft(diff);

      if (diff === 0) {
        clearInterval(interval);
        // Auto-close session in Firestore when timer expires
        closeSessionInFirestore();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeSession]);

  // Fetch attendance for a selected history session
  useEffect(() => {
    if (!selectedSessionId || !db) {
      setSelectedSessionAttendance([]);
      return;
    }

    const q = query(
      collection(db, 'attendance'),
      where('sessionId', '==', selectedSessionId)
    );

    getDocs(q).then(async (snapshot) => {
      const attendanceData = snapshot.docs.map(doc => doc.data() as AttendanceRecord);
      
      // Fetch student roll numbers to sort attendance records
      const studentsQuery = query(collection(db, 'users'), where('role', '==', 'Student'));
      const studentsSnap = await getDocs(studentsQuery);
      const studentRollNumbers: { [uid: string]: number } = {};
      
      studentsSnap.docs.forEach(doc => {
        const studentData = doc.data();
        if (studentData.uid && studentData.rollNumber) {
          studentRollNumbers[studentData.uid] = studentData.rollNumber;
        }
      });
      
      // Sort attendance by roll number
      const sorted = [...attendanceData].sort((a, b) => {
        const rollA = studentRollNumbers[a.studentId];
        const rollB = studentRollNumbers[b.studentId];
        
        if (rollA !== undefined && rollB !== undefined) {
          return rollA - rollB;
        }
        if (rollA !== undefined) return -1;
        if (rollB !== undefined) return 1;
        return 0;
      });
      
      setSelectedSessionAttendance(sorted);
    });
  }, [selectedSessionId]);

  const calculateSummary = async (sessions: Session[]) => {
    if (!db) return;
    const totalSessions = sessions.length;
    if (totalSessions === 0) return;

    const studentsQuery = query(collection(db, 'users'), where('role', '==', 'Student'));
    const studentsSnap = await getDocs(studentsQuery);
    const students = studentsSnap.docs.map(d => d.data());

    const attendanceQuery = query(collection(db, 'attendance'));
    const attendanceSnap = await getDocs(attendanceQuery);
    const allAttendance = attendanceSnap.docs.map(d => d.data() as AttendanceRecord);

    const summary = students.map(student => {
      // Count UNIQUE sessions attended (dedup by sessionId to handle old duplicates)
      const uniqueSessions = new Set(
        allAttendance
          .filter(a => a.studentId === student.uid)
          .map(a => a.sessionId)
      ).size;
      
      return {
        name: student.name,
        rollNumber: student.rollNumber || undefined,
        attended: uniqueSessions,
        total: totalSessions,
        percentage: ((uniqueSessions / totalSessions) * 100).toFixed(1)
      };
    });

    // Sort by roll number (items with roll numbers first in ascending order)
    const sorted = [...summary].sort((a, b) => {
      if (a.rollNumber !== undefined && b.rollNumber !== undefined) {
        return a.rollNumber - b.rollNumber;
      }
      if (a.rollNumber !== undefined) return -1;
      if (b.rollNumber !== undefined) return 1;
      return 0;
    });

    setStudentSummary(sorted);
  };

  const closeSessionInFirestore = async () => {
    if (!activeSession || !db) return;

    try {
      const sessionRef = doc(db, 'sessions', activeSession.id);
      await updateDoc(sessionRef, {
        status: 'closed',
        closedAt: serverTimestamp()
      });
    } catch (err) {
      console.error('Error closing session in Firestore:', err);
    }
  };

  const handleCloseSession = async () => {
    if (!activeSession || !db) return;

    try {
      // Update session status to closed in Firestore
      const sessionRef = doc(db, 'sessions', activeSession.id);
      await updateDoc(sessionRef, {
        status: 'closed',
        closedAt: serverTimestamp()
      });
      // Clear active session from state
      setActiveSession(null);
    } catch (err) {
      console.error('Error closing session:', err);
      alert('Failed to close session. Please try again.');
    }
  };

  const generateQR = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic || !db) return;

    try {
      // Get current location
      navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;
        const sessionId = Math.random().toString(36).substring(2, 15);
        const now = Timestamp.now();
        const expiresAt = Timestamp.fromMillis(now.toMillis() + 15 * 60 * 1000);

        const sessionData = {
          sessionId,
          subject: profile.subject || 'ERP - Enterprise Resource Planning',
          topic,
          date: format(new Date(), 'yyyy-MM-dd'),
          startTime: format(new Date(), 'HH:mm'),
          createdBy: profile.uid,
          teacherLatitude: latitude,
          teacherLongitude: longitude,
          createdAt: now,
          expiresAt: expiresAt,
          status: 'active'
        };

        const docRef = await addDoc(collection(db, 'sessions'), sessionData);
        setActiveSession({ id: docRef.id, ...sessionData });
        setShowForm(false);
        setTopic('');
      }, (err) => {
        alert("Please enable location services to generate QR code.");
      });
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Teacher Dashboard</h2>
          <p className="text-slate-500">Manage your class attendance efficiently</p>
        </div>
        {!activeSession && (
          <button
            onClick={() => setShowForm(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Generate QR Code
          </button>
        )}
      </div>

      {/* Active Session QR Display */}
      <AnimatePresence>
        {activeSession && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white p-6 sm:p-8 rounded-3xl border border-blue-100 shadow-xl shadow-blue-50 grid md:grid-cols-2 gap-8"
          >
            <div className="flex flex-col items-center justify-center space-y-6">
              <div className="text-center">
                <span className="px-3 py-1 bg-blue-50 text-blue-600 text-xs font-bold rounded-full uppercase tracking-wider">Active Session</span>
                <h3 className="text-xl font-bold text-slate-900 mt-2">{activeSession.topic}</h3>
                <p className="text-slate-500 text-sm">{activeSession.subject}</p>
              </div>

              <div className="p-4 bg-white rounded-2xl border-4 border-blue-600 shadow-inner">
                {timeLeft > 0 ? (
                  <QRCodeSVG value={activeSession.sessionId} size={256} level="H" />
                ) : (
                  <div className="w-64 h-64 flex flex-col items-center justify-center bg-slate-50 rounded-lg text-slate-400">
                    <Clock className="w-12 h-12 mb-2" />
                    <p className="font-bold">QR Expired</p>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-4">
                <div className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-xl font-bold",
                  timeLeft > 0 ? "bg-orange-50 text-orange-600" : "bg-red-50 text-red-600"
                )}>
                  <Clock className="w-5 h-5" />
                  <span>{timeLeft > 0 ? `Expires in ${formatTime(timeLeft)}` : 'Expired'}</span>
                </div>
                <button
                  onClick={handleCloseSession}
                  className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors"
                >
                  Close Session
                </button>
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-600" />
                  Live Attendance ({sessionAttendance.length})
                </h4>
              </div>
              <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                {sessionAttendance.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <p className="text-sm">Waiting for students to scan...</p>
                  </div>
                ) : (
                  sessionAttendance.map((record, i) => (
                    <motion.div
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      key={i}
                      className="bg-white p-3 rounded-xl border border-slate-200 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold text-xs">
                          {studentRollNumbers[record.studentId] || record.studentName.charAt(0)}
                        </div>
                        <div className="flex flex-col">
                          {studentRollNumbers[record.studentId] && (
                            <span className="text-xs text-slate-400 font-medium">Roll No. {studentRollNumbers[record.studentId]}</span>
                          )}
                          <span className="font-semibold text-slate-700 text-sm">{record.studentName}</span>
                        </div>
                      </div>
                      <span className="text-xs text-slate-400 font-medium">
                        {record.timestamp?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </motion.div>
                  ))
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Reports Section */}
      <div className="grid lg:grid-cols-3 gap-8">
        {/* Session History */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center gap-2">
            <History className="w-6 h-6 text-blue-600" />
            <h3 className="text-xl font-bold text-slate-900">Session History</h3>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {allSessions.map((session) => (
              <button
                key={session.id}
                onClick={() => setSelectedSessionId(session.sessionId)}
                className={cn(
                  "text-left p-5 rounded-2xl border transition-all group",
                  selectedSessionId === session.sessionId
                    ? "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-200"
                    : "bg-white border-slate-200 text-slate-900 hover:border-blue-300"
                )}
              >
                <div className="flex justify-between items-start mb-3">
                  <span className={cn(
                    "text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full",
                    selectedSessionId === session.sessionId ? "bg-blue-500 text-white" : "bg-slate-100 text-slate-500"
                  )}>
                    {session.date}
                  </span>
                  <span className={cn(
                    "text-[10px] font-bold",
                    selectedSessionId === session.sessionId ? "text-blue-200" : "text-slate-400"
                  )}>
                    {session.startTime}
                  </span>
                </div>
                <h4 className="font-bold mb-1 group-hover:text-blue-600 transition-colors group-data-[selected=true]:text-white">
                  {session.topic}
                </h4>
                <p className={cn(
                  "text-xs",
                  selectedSessionId === session.sessionId ? "text-blue-100" : "text-slate-500"
                )}>
                  {session.subject}
                </p>
              </button>
            ))}
          </div>

          {selectedSessionId && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-3xl border border-slate-200 overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-bold text-slate-900">Attendance for {allSessions.find(s => s.sessionId === selectedSessionId)?.topic}</h4>
                <button onClick={() => setSelectedSessionId(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-500 text-xs font-bold uppercase tracking-wider">
                    <tr>
                      <th className="px-6 py-4">Roll No.</th>
                      <th className="px-6 py-4">Student Name</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedSessionAttendance.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-6 py-12 text-center text-slate-400 text-sm">No attendance records for this session.</td>
                      </tr>
                    ) : (
                      selectedSessionAttendance.map((record, i) => (
                        <tr key={i} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4 font-semibold text-slate-700">{studentRollNumbers[record.studentId] || '-'}</td>
                          <td className="px-6 py-4 font-semibold text-slate-700">{record.studentName}</td>
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-600 text-xs font-bold">
                              <CheckCircle2 className="w-3 h-3" />
                              Present
                            </span>
                          </td>
                          <td className="px-6 py-4 text-slate-500 text-sm">
                            {record.timestamp?.toDate().toLocaleTimeString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </div>

        {/* Overall Summary */}
        <div className="space-y-6">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-blue-600" />
            <h3 className="text-xl font-bold text-slate-900">Overall Summary</h3>
          </div>
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                  <tr>
                    <th className="px-4 py-3">Roll No.</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3 text-center">Attended</th>
                    <th className="px-4 py-3 text-right">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentSummary.map((s, i) => (
                    <tr key={i} className="text-sm">
                      <td className="px-4 py-3 font-semibold text-slate-700">{s.rollNumber || '-'}</td>
                      <td className="px-4 py-3 font-semibold text-slate-700">{s.name}</td>
                      <td className="px-4 py-3 text-center text-slate-500">{s.attended}/{s.total}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={cn(
                          "font-bold",
                          parseFloat(s.percentage) >= 75 ? "text-emerald-600" : "text-orange-600"
                        )}>
                          {s.percentage}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* QR Generation Modal */}
      <AnimatePresence>
        {showForm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-blue-600 text-white">
                <h3 className="font-bold text-lg">New Attendance Session</h3>
                <button onClick={() => setShowForm(false)} className="text-blue-100 hover:text-white">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <form onSubmit={generateQR} className="p-6 space-y-6">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Subject</label>
                  <input
                    type="text"
                    disabled
                    value={profile.subject || 'ERP - Enterprise Resource Planning'}
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Topic Covered</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g., Introduction to Supply Chain"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all font-medium"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Date</label>
                    <input
                      type="text"
                      disabled
                      value={format(new Date(), 'dd MMM yyyy')}
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-sm font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Start Time</label>
                    <input
                      type="text"
                      disabled
                      value={format(new Date(), 'HH:mm')}
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-sm font-medium"
                    />
                  </div>
                </div>

                <div className="p-4 bg-blue-50 rounded-2xl flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-blue-700 leading-relaxed">
                    Your current GPS location will be captured to ensure students are within classroom range.
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl shadow-lg shadow-blue-200 transition-all"
                >
                  Generate QR Code
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
