export type UserRole = 'Teacher' | 'Student';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  subject?: string;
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
