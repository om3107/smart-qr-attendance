import { Firestore, collection, getDocs, query, where, doc, updateDoc } from 'firebase/firestore';

const ROLL_NUMBERS = {
  'Bivek Kumar': 1,
  'Kritagya Gupta': 2,
  'Suryansh Singh': 3,
  'Onkar U': 4,
};

export async function initializeRollNumbers(db: Firestore) {
  try {
    // Get all student users
    const studentsQuery = query(collection(db, 'users'), where('role', '==', 'Student'));
    const studentsSnap = await getDocs(studentsQuery);

    for (const studentDoc of studentsSnap.docs) {
      const studentData = studentDoc.data();
      const studentName = studentData.name;
      const rollNumber = ROLL_NUMBERS[studentName as keyof typeof ROLL_NUMBERS];

      // Only update if student is in the list and doesn't already have a roll number
      if (rollNumber && !studentData.rollNumber) {
        await updateDoc(doc(db, 'users', studentDoc.id), {
          rollNumber: rollNumber
        });
        console.log(`Updated ${studentName} with roll number ${rollNumber}`);
      }
    }
  } catch (error) {
    console.error('Error initializing roll numbers:', error);
  }
}
