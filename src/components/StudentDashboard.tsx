import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, getDocs, setDoc, doc, serverTimestamp, Timestamp, orderBy } from 'firebase/firestore';
import { UserProfile, Session, AttendanceRecord } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { QrCode, CheckCircle2, XCircle, Loader2, MapPin, History, BarChart3, Clock } from 'lucide-react';
import { calculateDistance } from '../utils/helpers';
import { cn } from '../utils/cn';
import QRScanner from './QRScanner';
import { format } from 'date-fns';

interface StudentDashboardProps {
  profile: UserProfile;
}

export default function StudentDashboard({ profile }: StudentDashboardProps) {
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceRecord[]>([]);
  const [totalSessions, setTotalSessions] = useState(0);

  useEffect(() => {
    if (!db) return;
    // Fetch total sessions held for ERP
    const sessionsQuery = query(collection(db, 'sessions'), where('subject', '==', 'ERP - Enterprise Resource Planning'));
    getDocs(sessionsQuery).then(snap => setTotalSessions(snap.size));

    // Fetch student's attendance history
    const q = query(
      collection(db, 'attendance'),
      where('studentId', '==', profile.uid),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setAttendanceHistory(snapshot.docs.map(doc => doc.data() as AttendanceRecord));
    }, (err: any) => {
      console.error("Attendance history error:", err);
      if (err.code === 'failed-precondition' && err.message.includes('index')) {
        const indexUrl = err.message.match(/https:\/\/console\.firebase\.google\.com[^\s]*/)?.[0];
        setStatus({ 
          type: 'error', 
          message: (
            <span>
              This view requires a database index. Please{' '}
              <a href={indexUrl} target="_blank" rel="noopener noreferrer" className="underline font-bold">
                click here to create it
              </a>.
            </span>
          ) as any
        });
      }
    });

    return () => unsubscribe();
  }, [profile.uid]);

  const handleScan = async (sessionId: string) => {
    if (!db) return;
    setScanning(false);
    setLoading(true);
    setStatus(null);

    try {
      // 1. Fetch session details from Firestore (SERVER-SIDE VALIDATION)
      const q = query(collection(db, 'sessions'), where('sessionId', '==', sessionId));
      const sessionSnap = await getDocs(q);

      if (sessionSnap.empty) {
        throw new Error('Invalid QR Code. Session not found.');
      }

      const session = { id: sessionSnap.docs[0].id, ...sessionSnap.docs[0].data() } as Session;

      // 2. CRITICAL: Check if session is closed
      if (session.status === 'closed') {
        throw new Error('Session has been closed by the teacher. Attendance cannot be marked.');
      }

      // 3. Check if session has expired based on expiry time
      const now = Timestamp.now();
      if (now.toMillis() > session.expiresAt.toMillis()) {
        throw new Error('Session expired. Attendance cannot be marked.');
      }

      // 4. Additional safety check: if closedAt timestamp exists and is in the past
      if (session.closedAt && now.toMillis() > session.closedAt.toMillis()) {
        throw new Error('Session has been closed by the teacher. Attendance cannot be marked.');
      }

      // 5. Check Duplicate (improved check)
      const compositeId = `${profile.uid}_${sessionId}`;
      const existingAttendanceDoc = await getDocs(
        query(
          collection(db, 'attendance'),
          where('attendanceCompositeId', '==', compositeId)
        )
      );
      
      if (!existingAttendanceDoc.empty) {
        setLoading(false);
        setStatus({ type: 'error', message: 'Attendance already marked for this session.' });
        return;
      }

      // 6. Check Location
      navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;
        const distance = calculateDistance(
          latitude,
          longitude,
          session.teacherLatitude,
          session.teacherLongitude
        );

        if (distance > 100) {
          setLoading(false);
          setStatus({ type: 'error', message: `You are not in the classroom range (${Math.round(distance)}m away).` });
          return;
        }

        // 7. Save Attendance using composite ID (prevents duplicates)
        const compositeId = `${profile.uid}_${sessionId}`;
        await setDoc(doc(db, 'attendance', compositeId), {
          attendanceCompositeId: compositeId,
          attendanceId: Math.random().toString(36).substring(2, 15),
          studentId: profile.uid,
          studentName: profile.name,
          sessionId: session.sessionId,
          topic: session.topic,
          date: session.date,
          timestamp: serverTimestamp(),
          status: 'Present'
        });

        setLoading(false);
        setStatus({ type: 'success', message: 'Attendance Marked Successfully!' });
      }, (err) => {
        setLoading(false);
        setStatus({ type: 'error', message: 'Location access required to mark attendance.' });
      });

    } catch (err: any) {
      setLoading(false);
      setStatus({ type: 'error', message: err.message || 'Something went wrong.' });
    }
  };

  const attendancePercentage = totalSessions > 0
    ? {
        // Count unique sessions (dedup by sessionId in case old duplicates exist)
        attended: new Set(attendanceHistory.map(a => a.sessionId)).size,
        total: totalSessions
      }
    : { attended: 0, total: 1 };
  
  const attendancePercent = totalSessions > 0
    ? ((attendancePercentage.attended / attendancePercentage.total) * 100).toFixed(1)
    : '0.0';

  return (
    <div className="space-y-8">
      {/* Header & Stats */}
      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-white p-8 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center gap-8">
          <div className="relative">
            <svg className="w-32 h-32 transform -rotate-90">
              <circle
                cx="64"
                cy="64"
                r="58"
                stroke="currentColor"
                strokeWidth="10"
                fill="transparent"
                className="text-slate-100"
              />
              <circle
                cx="64"
                cy="64"
                r="58"
                stroke="currentColor"
                strokeWidth="10"
                fill="transparent"
                strokeDasharray={364.4}
                strokeDashoffset={364.4 - (364.4 * parseFloat(attendancePercent)) / 100}
                className="text-blue-600 transition-all duration-1000 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center flex-col">
              <span className="text-2xl font-black text-slate-900">{attendancePercent}%</span>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Overall</span>
            </div>
          </div>
          <div className="text-center sm:text-left space-y-2">
            <h2 className="text-2xl font-bold text-slate-900">Welcome back, {profile.name}!</h2>
            {profile.rollNumber && (
              <p className="text-sm text-slate-500 font-semibold">Roll No. {profile.rollNumber} • {profile.name}</p>
            )}
            <p className="text-slate-500 max-w-md">
              You have attended <span className="font-bold text-blue-600">{attendancePercentage.attended}</span> out of <span className="font-bold text-slate-900">{totalSessions}</span> sessions for ERP.
            </p>
            <div className="pt-2">
              <span className={cn(
                "px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider",
                parseFloat(attendancePercent) >= 75 ? "bg-emerald-50 text-emerald-600" : "bg-orange-50 text-orange-600"
              )}>
                {parseFloat(attendancePercent) >= 75 ? 'On Track' : 'Low Attendance'}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-blue-600 p-8 rounded-3xl shadow-xl shadow-blue-200 flex flex-col items-center justify-center text-center text-white space-y-4">
          <div className="bg-white/20 p-4 rounded-2xl backdrop-blur-sm">
            <QrCode className="w-10 h-10" />
          </div>
          <div>
            <h3 className="text-xl font-bold">Mark Attendance</h3>
            <p className="text-blue-100 text-sm mt-1">Scan the QR code shown by your teacher</p>
          </div>
          <button
            onClick={() => setScanning(true)}
            className="w-full bg-white text-blue-600 font-bold py-3 rounded-xl hover:bg-blue-50 transition-all shadow-lg"
          >
            Scan QR Code
          </button>
        </div>
      </div>

      {/* Status Message */}
      <AnimatePresence>
        {status && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={cn(
              "p-4 rounded-2xl flex items-center gap-3 border shadow-sm",
              status.type === 'success' ? "bg-emerald-50 border-emerald-100 text-emerald-700" : "bg-red-50 border-red-100 text-red-700"
            )}
          >
            {status.type === 'success' ? <CheckCircle2 className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
            <p className="font-bold">{status.message}</p>
            <button onClick={() => setStatus(null)} className="ml-auto text-slate-400 hover:text-slate-600">
              <XCircle className="w-5 h-5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 z-[110] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white p-8 rounded-3xl shadow-2xl flex flex-col items-center gap-4">
            <Loader2 className="w-10 h-10 animate-spin text-blue-600" />
            <p className="font-bold text-slate-900">Verifying Attendance...</p>
            <p className="text-xs text-slate-500">Checking location and session validity</p>
          </div>
        </div>
      )}

      {/* Attendance History */}
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <History className="w-6 h-6 text-blue-600" />
          <h3 className="text-xl font-bold text-slate-900">Your Attendance History</h3>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs font-bold uppercase tracking-widest">
                <tr>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Topic Covered</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendanceHistory.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-slate-400 text-sm">No attendance records found.</td>
                  </tr>
                ) : (
                  attendanceHistory.map((record, i) => (
                    <tr key={i} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 font-bold text-slate-900">
                        {format(new Date(record.date), 'dd MMM yyyy')}
                      </td>
                      <td className="px-6 py-4 text-slate-600 font-medium">{record.topic}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-600 text-xs font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          Present
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-400 text-sm">
                        {record.timestamp?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Scanner Modal */}
      <AnimatePresence>
        {scanning && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden relative"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-bold text-lg">Scan QR Code</h3>
                <button onClick={() => setScanning(false)} className="text-slate-400 hover:text-slate-600">
                  <XCircle className="w-6 h-6" />
                </button>
              </div>
              <div className="p-6">
                <QRScanner onScanSuccess={handleScan} />
                <div className="mt-6 p-4 bg-blue-50 rounded-2xl flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-blue-700 leading-relaxed">
                    Keep the QR code within the frame. Your location will be verified automatically.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
