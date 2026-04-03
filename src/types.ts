export type UserRole = 'Teacher' | 'Student';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  subject?: string;
  rollNumber?: number;
}

export interface Session {
  id: string;
  sessionId: string;
  subject: string;
  topic: string;
  date: string;
  startTime: string;
  createdBy: string;
  teacherLatitude: number;
  teacherLongitude: number;
  createdAt: any; // Timestamp
  expiresAt: any; // Timestamp
  status: 'active' | 'closed'; // 'active' or 'closed'
  closedAt?: any; // Timestamp when session was closed
}

export interface AttendanceRecord {
  attendanceId: string;
  studentId: string;
  studentName: string;
  sessionId: string;
  topic: string;
  date: string;
  timestamp: any; // Timestamp
  status: 'Present' | 'Absent';
}
