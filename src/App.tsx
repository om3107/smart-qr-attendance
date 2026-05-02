import { useState, useEffect } from 'react';
import { auth, db, isFirebaseConfigured } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { UserProfile } from './types';
import Login from './components/Login';
import TeacherDashboard from './components/TeacherDashboard';
import StudentDashboard from './components/StudentDashboard';
import { Loader2, AlertTriangle, ExternalLink } from 'lucide-react';
import { initializeRollNumbers } from './utils/initializeRollNumbers';
import { cleanupDuplicateAttendance } from './utils/cleanupDuplicates';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        try {
          // Initialize roll numbers on first load
          if (db) {
            await initializeRollNumbers(db);
            // Clean up any duplicate attendance records
            await cleanupDuplicateAttendance(db);
          }
          
          const docRef = doc(db!, 'users', firebaseUser.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setProfile(docSnap.data() as UserProfile);
          } else {
            // User exists in Auth but not in Firestore
            setProfile(null);
          }
        } catch (err: any) {
          console.error("Firestore error:", err);
          if (err.message?.includes('offline') || err.code === 'unavailable') {
            const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
            setProfile({ 
              uid: 'error', 
              name: 'Database Error', 
              email: '', 
              role: 'Student',
              error: `Firestore is unreachable. Please ensure you have created a "Firestore Database" in your Firebase Console for project "${projectId}".`
            } as any);
          }
        }
      } else {
        setUser(null);
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full bg-white p-8 rounded-3xl shadow-xl border border-slate-200 text-center">
          <div className="inline-flex items-center justify-center p-4 bg-amber-50 rounded-2xl mb-6">
            <AlertTriangle className="w-10 h-10 text-amber-500" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-4">Firebase Setup Required</h1>
          <p className="text-slate-600 mb-8 leading-relaxed">
            To use the Smart QR Attendance system, you need to configure your Firebase project credentials in the <strong>Secrets</strong> panel.
          </p>
          
          <div className="space-y-4 text-left mb-8">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Required Secrets</p>
              <ul className="text-sm text-slate-600 space-y-1 font-mono">
                <li>VITE_FIREBASE_API_KEY</li>
                <li>VITE_FIREBASE_AUTH_DOMAIN</li>
                <li>VITE_FIREBASE_PROJECT_ID</li>
                <li>VITE_FIREBASE_APP_ID</li>
              </ul>
            </div>
          </div>

          <a 
            href="https://console.firebase.google.com/" 
            target="_blank" 
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-blue-600 font-bold hover:underline"
          >
            Go to Firebase Console <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (profile?.uid === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full bg-white p-8 rounded-3xl shadow-xl border border-slate-200 text-center">
          <div className="inline-flex items-center justify-center p-4 bg-red-50 rounded-2xl mb-6">
            <AlertTriangle className="w-10 h-10 text-red-500" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-4">Database Connection Failed</h1>
          <p className="text-slate-600 mb-8 leading-relaxed">
            {(profile as any).error}
          </p>
          <a 
            href={`https://console.firebase.google.com/project/${import.meta.env.VITE_FIREBASE_PROJECT_ID}/firestore`} 
            target="_blank" 
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-blue-600 font-bold hover:underline"
          >
            Go to Firestore Console <ExternalLink className="w-4 h-4" />
          </a>
          <button 
            onClick={() => window.location.reload()}
            className="mt-6 w-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-3 rounded-xl transition-all"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return <Login />;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-white border-b border-slate-200 px-4 py-3 flex justify-between items-center sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="bg-blue-600 p-1.5 rounded-lg">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
            </svg>
          </div>
          <h1 className="font-bold text-slate-900 text-lg tracking-tight">Smart QR Attendance</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold text-slate-900">{profile.name}</p>
            <p className="text-xs text-slate-500">{profile.role} • {profile.subject || 'Student'}</p>
          </div>
          <button
            onClick={() => auth?.signOut()}
            className="text-sm font-medium text-slate-600 hover:text-red-600 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
        {profile.role === 'Teacher' ? (
          <TeacherDashboard profile={profile} />
        ) : (
          <StudentDashboard profile={profile} />
        )}
      </main>
    </div>
  );
}
