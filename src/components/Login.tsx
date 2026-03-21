import { useState } from 'react';
import * as React from 'react';
import { auth, db } from '../firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { motion } from 'motion/react';
import { LogIn, Loader2, Database } from 'lucide-react';
import { cn } from '../utils/cn';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [seeding, setSeeding] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) {
      setError('Firebase is not properly configured.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      if (err.code === 'auth/configuration-not-found') {
        const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
        const consoleUrl = `https://console.firebase.google.com/project/${projectId}/authentication/providers`;
        setError(
          <span>
            Email/Password auth is not enabled. Please{' '}
            <a href={consoleUrl} target="_blank" rel="noopener noreferrer" className="underline font-bold">
              enable it here
            </a>{' '}
            in your Firebase Console.
          </span>
        );
      } else {
        setError(err.message || 'Failed to login. Please check your credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  const seedData = async () => {
    if (!auth || !db) {
      setError('Firebase is not properly configured.');
      return;
    }
    setSeeding(true);
    setError('');
    try {
      const accounts = [
        { name: 'Sampada Messy', email: 'sampada@qrattendance.com', password: 'teacher123', role: 'Teacher', subject: 'ERP - Enterprise Resource Planning' },
        { name: 'Onkar U', email: 'onkar@qrattendance.com', password: 'student123', role: 'Student' },
        { name: 'Bivek Kumar', email: 'bivek@qrattendance.com', password: 'student123', role: 'Student' },
        { name: 'Suryansh Singh', email: 'suryansh@qrattendance.com', password: 'student123', role: 'Student' },
        { name: 'Kritagya Gupta', email: 'kritagya@qrattendance.com', password: 'student123', role: 'Student' },
      ];

      for (const acc of accounts) {
        try {
          const userCredential = await createUserWithEmailAndPassword(auth, acc.email, acc.password);
          await setDoc(doc(db, 'users', userCredential.user.uid), {
            uid: userCredential.user.uid,
            name: acc.name,
            email: acc.email,
            role: acc.role,
            subject: acc.subject || null,
          });
        } catch (e: any) {
          if (e.code === 'auth/email-already-in-use') {
            console.log(`${acc.email} already exists`);
          } else {
            throw e;
          }
        }
      }
      alert('Demo accounts created successfully! You can now login.');
    } catch (err: any) {
      if (err.message?.includes('offline') || err.code === 'unavailable') {
        setError('Cannot reach Firestore. Please ensure you have created a "Firestore Database" in your Firebase Console.');
      } else {
        setError('Error seeding data: ' + err.message);
      }
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-200 mb-4">
            <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Smart QR Attendance</h1>
          <p className="text-slate-500 mt-2 font-medium">Powered by QR Technology</p>
        </div>

        <div className="bg-white p-8 rounded-3xl shadow-xl shadow-slate-200 border border-slate-100">
          <form onSubmit={handleLogin} className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                placeholder="name@qrattendance.com"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                placeholder="••••••••"
              />
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 text-red-600 text-sm font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
              Sign In
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-100">
            <p className="text-center text-xs text-slate-400 mb-4 uppercase tracking-widest font-bold">Developer Tools</p>
            <button
              onClick={seedData}
              disabled={seeding}
              className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
              Setup Demo Accounts
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
