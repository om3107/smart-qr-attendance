import {
  Firestore,
  collection,
  getDocs,
  query,
  where,
  deleteDoc,
  doc,
  setDoc,
  serverTimestamp
} from 'firebase/firestore';

/**
 * Cleans up duplicate attendance records by:
 * 1. Finding all duplicate entries (same student + same session)
 * 2. Keeping the earliest timestamp entry
 * 3. Deleting all other duplicates
 * 4. Creating unified records with composite IDs
 */
export async function cleanupDuplicateAttendance(db: Firestore) {
  try {
    console.log('Starting duplicate attendance cleanup...');

    const attendanceRef = collection(db, 'attendance');
    const allAttendance = await getDocs(attendanceRef);
    
    const attendanceMap: {
      [key: string]: Array<{
        docId: string;
        data: any;
        timestamp: number;
      }>;
    } = {};

    // Group attendance by studentId_sessionId
    allAttendance.docs.forEach(doc => {
      const data = doc.data();
      const key = `${data.studentId}_${data.sessionId}`;
      
      if (!attendanceMap[key]) {
        attendanceMap[key] = [];
      }

      const timestamp = data.timestamp?.toMillis?.() || Date.now();
      attendanceMap[key].push({
        docId: doc.id,
        data,
        timestamp
      });
    });

    let duplicatesFound = 0;
    let duplicatesDeleted = 0;

    // For each group with duplicates, keep the earliest and delete the rest
    for (const [compositeKey, records] of Object.entries(attendanceMap)) {
      if (records.length > 1) {
        duplicatesFound += records.length;

        // Sort by timestamp, keep the first (earliest)
        records.sort((a, b) => a.timestamp - b.timestamp);
        const keepRecord = records[0];

        // Ensure the kept record has the composite ID structure
        const [studentId, sessionId] = compositeKey.split('_');

        // Update the kept record with composite ID (or create new one)
        await setDoc(
          doc(db, 'attendance', compositeKey),
          {
            ...keepRecord.data,
            attendanceCompositeId: compositeKey,
            studentId,
            sessionId: keepRecord.data.sessionId,
            timestamp: keepRecord.data.timestamp || serverTimestamp()
          },
          { merge: true }
        );

        // Delete all other duplicate records
        for (let i = 1; i < records.length; i++) {
          await deleteDoc(doc(db, 'attendance', records[i].docId));
          duplicatesDeleted++;
          console.log(
            `Deleted duplicate: Student ${keepRecord.data.studentName}, Session ${keepRecord.data.sessionId}`
          );
        }
      }
    }

    console.log(`Cleanup complete: Found ${duplicatesFound} total duplicate entries, deleted ${duplicatesDeleted} duplicates`);
    return {
      duplicatesFound,
      duplicatesDeleted,
      success: true
    };
  } catch (error) {
    console.error('Error during duplicate cleanup:', error);
    return {
      duplicatesFound: 0,
      duplicatesDeleted: 0,
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}
