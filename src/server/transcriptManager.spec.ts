import {
  initialize,
  addStudent,
  getStudentIDs,
  getTranscript,
  deleteStudent,
  addGrade,
  getGrade,
  getAll,
  StudentID,
  Transcript,
  CourseGrade
} from './transcriptManager';

describe('TranscriptManager Unit Tests', () => {
  // Set up clean state before each test
  beforeEach(() => {
    initialize();
  });

  describe('addStudent()', () => {
    it('returns a numeric ID and stores the student', () => {
      // Given: initialize() is called in beforeEach
      // When: addStudent() is called
      const studentID = addStudent('John Doe');
      
      // Then: ID > 0 and getStudentIDs() includes it; getTranscript() has empty grades by default
      expect(studentID).toBeGreaterThan(0);
      expect(getStudentIDs('John Doe')).toContain(studentID);
      
      const transcript = getTranscript(studentID);
      expect(transcript).toBeDefined();
      expect(transcript?.student.studentName).toBe('John Doe');
      expect(transcript?.grades).toEqual([]);
    });

    it('different students get different IDs, even with same name', () => {
      // Add two students with the same name
      const id1 = addStudent('Jane Smith');
      const id2 = addStudent('Jane Smith');
      
      // Assert IDs differ
      expect(id1).not.toBe(id2);
      expect(id1).toBeGreaterThan(0);
      expect(id2).toBeGreaterThan(0);
      
      // getStudentIDs(name) includes both
      const studentIDs = getStudentIDs('Jane Smith');
      expect(studentIDs).toContain(id1);
      expect(studentIDs).toContain(id2);
      expect(studentIDs).toHaveLength(2);
    });

    it('throws error for null name', () => {
      expect(() => addStudent(null as any)).toThrow("Name can't be null");
    });

    it('throws error for empty name', () => {
      expect(() => addStudent('')).toThrow("Name can't be empty");
    });

    it('adds student with initial grades', () => {
      const initialGrades: CourseGrade[] = [
        { course: 'CS101', grade: 85 },
        { course: 'CS102', grade: 90 }
      ];
      
      const studentID = addStudent('Alice Johnson', initialGrades);
      const transcript = getTranscript(studentID);
      
      expect(transcript?.grades).toEqual(initialGrades);
    });
  });

  describe('getTranscript()', () => {
    it('returns undefined for missing ID', () => {
      // Call getTranscript(9999) after initialize() expect undefined
      const result = getTranscript(9999);
      expect(result).toBeUndefined();
    });

    it('returns correct transcript for existing student', () => {
      const studentID = addStudent('Bob Wilson');
      const transcript = getTranscript(studentID);
      
      expect(transcript).toBeDefined();
      expect(transcript?.student.studentID).toBe(studentID);
      expect(transcript?.student.studentName).toBe('Bob Wilson');
    });
  });

  describe('getStudentIDs()', () => {
    it('returns empty array for non-existent name', () => {
      const result = getStudentIDs('NonExistentStudent');
      expect(result).toEqual([]);
    });

    it('returns all IDs for students with same name', () => {
      const id1 = addStudent('Common Name');
      const id2 = addStudent('Common Name');
      const id3 = addStudent('Different Name');
      
      const commonNameIDs = getStudentIDs('Common Name');
      expect(commonNameIDs).toContain(id1);
      expect(commonNameIDs).toContain(id2);
      expect(commonNameIDs).not.toContain(id3);
      expect(commonNameIDs).toHaveLength(2);
    });
  });

  describe('deleteStudent()', () => {
    it('removes only the requested student and throws for missing', () => {
      // Create two students
      const id1 = addStudent('Student One');
      const id2 = addStudent('Student Two');
      
      // Delete one
      deleteStudent(id1);
      
      // getStudentIDs() shows only the other
      expect(getStudentIDs('Student One')).not.toContain(id1);
      expect(getStudentIDs('Student Two')).toContain(id2);
      
      // getTranscript() returns undefined for deleted student
      expect(getTranscript(id1)).toBeUndefined();
      expect(getTranscript(id2)).toBeDefined();
      
      // Deleting again throws
      expect(() => deleteStudent(id1)).toThrow(`no student with ID = ${id1}`);
    });

    it('throws error for non-existent student ID', () => {
      expect(() => deleteStudent(9999)).toThrow('no student with ID = 9999');
    });
  });

  describe('addGrade()', () => {
    it('happy path and duplicate course rejection', () => {
      // Create one student
      const studentID = addStudent('Test Student');
      
      // addGrade(id, 'CS360', 95) then addGrade(id, 'CS411', 85) succeeds
      addGrade(studentID, 'CS360', 95);
      addGrade(studentID, 'CS411', 85);
      
      // Verify grades were added
      const transcript = getTranscript(studentID);
      expect(transcript?.grades).toHaveLength(2);
      expect(transcript?.grades.find(g => g.course === 'CS360')?.grade).toBe(95);
      expect(transcript?.grades.find(g => g.course === 'CS411')?.grade).toBe(85);
      
      // A second addGrade(id, 'CS360', 90) throws
      expect(() => addGrade(studentID, 'CS360', 90))
        .toThrow(`student ${studentID} already has a grade in course CS360`);
    });

    it('throws error for non-existent student', () => {
      expect(() => addGrade(9999, 'CS101', 85))
        .toThrow('no student with ID = 9999');
    });

    it('adds grade to existing transcript with grades', () => {
      const initialGrades: CourseGrade[] = [
        { course: 'CS101', grade: 80 }
      ];
      const studentID = addStudent('Existing Student', initialGrades);
      
      addGrade(studentID, 'CS102', 90);
      
      const transcript = getTranscript(studentID);
      expect(transcript?.grades).toHaveLength(2);
      expect(transcript?.grades.find(g => g.course === 'CS101')?.grade).toBe(80);
      expect(transcript?.grades.find(g => g.course === 'CS102')?.grade).toBe(90);
    });
  });

  describe('getGrade()', () => {
    it('returns correct numeric grade and errors for missing student/course', () => {
      // Create student with grades
      const studentID = addStudent('Grade Test Student');
      addGrade(studentID, 'CS101', 88);
      addGrade(studentID, 'CS102', 92);
      
      // Happy path returns a number
      expect(getGrade(studentID, 'CS101')).toBe(88);
      expect(getGrade(studentID, 'CS102')).toBe(92);
      
      // Missing course throws
      expect(() => getGrade(studentID, 'CS999'))
        .toThrow(`no grade for student ${studentID} in course CS999`);
      
      // Missing student throws
      expect(() => getGrade(9999, 'CS101'))
        .toThrow('no student with ID = 9999');
    });

    it('throws error for non-existent student', () => {
      expect(() => getGrade(9999, 'CS101'))
        .toThrow('no student with ID = 9999');
    });
  });

  describe('initialize()', () => {
    it('resets the database and adds default students', () => {
      // Add a student first
      const customID = addStudent('Custom Student');
      
      // Reinitialize
      initialize();
      
      // Custom student should be gone
      expect(getTranscript(customID)).toBeUndefined();
      
      // Default students should be present
      const sardorIDs = getStudentIDs('Sardor');
      const jasurIDs = getStudentIDs('Jasur');
      const nigoraIDs = getStudentIDs('Nigora');
      
      expect(sardorIDs).toHaveLength(1);
      expect(jasurIDs).toHaveLength(2); // Two students named Jasur
      expect(nigoraIDs).toHaveLength(1);
      
      // Verify Sardor has the expected grades
      const sardorTranscript = getTranscript(sardorIDs[0]);
      expect(sardorTranscript?.grades).toHaveLength(2);
      expect(sardorTranscript?.grades.find(g => g.course === 'CS360')?.grade).toBe(100);
      expect(sardorTranscript?.grades.find(g => g.course === 'CS411')?.grade).toBe(100);
    });
  });

  describe('getAll()', () => {
    it('returns all transcripts', () => {
      // Add some students
      const id1 = addStudent('Student A');
      const id2 = addStudent('Student B');
      
      const allTranscripts = getAll();
      
      // Should include our 2 students plus 4 default students from initialize()
      expect(allTranscripts).toHaveLength(6);
      expect(allTranscripts.find(t => t.student.studentID === id1)).toBeDefined();
      expect(allTranscripts.find(t => t.student.studentID === id2)).toBeDefined();
    });
  });
});