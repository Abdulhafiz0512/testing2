import express, { Express } from 'express';
import { Server } from 'http';
import addTranscriptServerRoutes from './server/transcriptServer';
import { initialize } from './server/transcriptManager';
import { setBaseURL } from './client/remoteService';
import * as client from './client/client';

describe('Transcript Manager Integration Tests', () => {
  let app: Express;
  let server: Server;
  let baseURL: string;

  // Set up Express server before each test
  beforeEach(async () => {
    // Initialize the database
    initialize();
    
    // Create Express app
    app = express();
    addTranscriptServerRoutes(app);
    
    // Start server on random available port
    server = app.listen(0);
    const port = (server.address() as any)?.port;
    baseURL = `http://localhost:${port}`;
    
    // Configure client to use the test server
    setBaseURL(baseURL);
  });

  // Clean up after each test
  afterEach(async () => {
    if (server) {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });

  describe('POST /transcripts', () => {
    it('returns 201 and an ID for valid name', async () => {
      // client.addStudent('Aziza') returns { studentID: number } with ID > 0
      const result = await client.addStudent('Aziza');
      
      expect(result).toHaveProperty('studentID');
      expect(result.studentID).toBeGreaterThan(0);
      
      // Follow up with client.getStudentIDs('Aziza') contains the ID
      const studentIDs = await client.getStudentIDs('Aziza');
      expect(studentIDs).toContain(result.studentID);
    });

    it('returns 400 when name missing or empty', async () => {
      // Calling client.addStudent('') should surface the server's 400 error
      await expect(client.addStudent('')).rejects.toThrow(/No student name specified/);
      
      // Test with null/undefined name (simulated by not providing name in request body)
      // This would require testing the raw HTTP request, but we can test empty string
      await expect(client.addStudent('')).rejects.toThrow(/No student name specified/);
    });
  });

  describe('GET /transcripts/:id', () => {
    it('returns 200 with body for valid ID and 404 for missing', async () => {
      // Create a student first
      const addResult = await client.addStudent('Test Student');
      const studentID = addResult.studentID;
      
      // Fetch by ID - should return 200 with transcript
      const transcript = await client.getTranscript(studentID);
      expect(transcript).toBeDefined();
      expect(transcript.student.studentID).toBe(studentID);
      expect(transcript.student.studentName).toBe('Test Student');
      expect(transcript.grades).toEqual([]);
      
      // Request a definitely-missing ID - should return 404
      await expect(client.getTranscript(9999)).rejects.toThrow(/No student with id = 9999/);
    });
  });

  describe('GET /studentids?name=...', () => {
    it('returns all IDs for the name', async () => {
      // Create two students with the same name
      const result1 = await client.addStudent('Common Name');
      const result2 = await client.addStudent('Common Name');
      
      // Assert both IDs are present
      const studentIDs = await client.getStudentIDs('Common Name');
      expect(studentIDs).toContain(result1.studentID);
      expect(studentIDs).toContain(result2.studentID);
      expect(studentIDs).toHaveLength(2);
      
      // Test with non-existent name
      const emptyIDs = await client.getStudentIDs('NonExistent');
      expect(emptyIDs).toEqual([]);
    });
  });

  describe('DELETE /transcripts/:id', () => {
    it('returns 204 and actually deletes', async () => {
      // Create a student
      const addResult = await client.addStudent('To Be Deleted');
      const studentID = addResult.studentID;
      
      // Verify student exists
      const studentIDs = await client.getStudentIDs('To Be Deleted');
      expect(studentIDs).toContain(studentID);
      
      // Delete the student
      await client.deleteStudent(studentID);
      
      // Ensure not listed in getStudentIDs
      const studentIDsAfterDelete = await client.getStudentIDs('To Be Deleted');
      expect(studentIDsAfterDelete).not.toContain(studentID);
      
      // GET by ID fails
      await expect(client.getTranscript(studentID)).rejects.toThrow(/No student with id =/);
    });

    it('returns 404 for non-existent student', async () => {
      await expect(client.deleteStudent(9999)).rejects.toThrow(/no student with ID = 9999/);
    });
  });

  describe('POST /transcripts/:studentID/:course', () => {
    it('returns 201; duplicate or bad grade returns 400', async () => {
      // Create a student
      const addResult = await client.addStudent('Grade Test Student');
      const studentID = addResult.studentID;
      
      // Add one grade succeeds
      await client.addGrade(studentID, 'CS101', 85);
      
      // Verify grade was added
      const grade = await client.getGrade(studentID, 'CS101');
      expect(grade).toEqual({ studentID, course: 'CS101', grade: 85 });
      
      // Adding same course again should produce 400
      await expect(client.addGrade(studentID, 'CS101', 90))
        .rejects.toThrow(/already has a grade in course CS101/);
      
      // Adding invalid grade should produce 400
      await expect(client.addGrade(studentID, 'CS102', null as any))
        .rejects.toThrow(/Invalid grade/);
      
      // Adding empty grade should produce 400
      await expect(client.addGrade(studentID, 'CS103', '' as any))
        .rejects.toThrow(/Invalid grade/);
    });

    it('returns 400 for non-existent student', async () => {
      await expect(client.addGrade(9999, 'CS101', 85))
        .rejects.toThrow(/no student with ID = 9999/);
    });
  });

  describe('GET /transcripts/:studentID/:course', () => {
    it('returns the grade object { studentID, course, grade }', async () => {
      // Create a student and add a grade
      const addResult = await client.addStudent('Grade Object Test');
      const studentID = addResult.studentID;
      
      await client.addGrade(studentID, 'CS201', 92);
      
      // Get the grade and assert correct shape and values
      const gradeResult = await client.getGrade(studentID, 'CS201');
      
      expect(gradeResult).toEqual({
        studentID: studentID,
        course: 'CS201',
        grade: 92
      });
    });

    it('returns 400 for missing student', async () => {
      await expect(client.getGrade(9999, 'CS101'))
        .rejects.toThrow(/no student with ID = 9999/);
    });

    it('returns 400 for missing course', async () => {
      // Create a student
      const addResult = await client.addStudent('Missing Course Test');
      const studentID = addResult.studentID;
      
      // Try to get grade for non-existent course
      await expect(client.getGrade(studentID, 'CS999'))
        .rejects.toThrow(/no grade for student/);
    });
  });

  describe('GET /transcripts', () => {
    it('returns list of all transcripts', async () => {
      // Create some students
      const result1 = await client.addStudent('Student One');
      const result2 = await client.addStudent('Student Two');
      
      // Get all transcripts
      const allTranscripts = await client.getAllTranscripts();
      
      expect(allTranscripts).toBeDefined();
      expect(Array.isArray(allTranscripts)).toBe(true);
      
      // Should include our students plus the default ones from initialize()
      const studentNames = allTranscripts.map(t => t.student.studentName);
      expect(studentNames).toContain('Student One');
      expect(studentNames).toContain('Student Two');
      expect(studentNames).toContain('Sardor'); // From initialize()
    });
  });

  describe('Error handling and edge cases', () => {
    it('handles malformed requests gracefully', async () => {
      // Test with invalid student ID format
      await expect(client.getTranscript(NaN)).rejects.toThrow();
      
      // Test with very large student ID
      await expect(client.getTranscript(Number.MAX_SAFE_INTEGER)).rejects.toThrow();
    });

    it('maintains data consistency across operations', async () => {
      // Create student
      const addResult = await client.addStudent('Consistency Test');
      const studentID = addResult.studentID;
      
      // Add multiple grades
      await client.addGrade(studentID, 'CS101', 80);
      await client.addGrade(studentID, 'CS102', 85);
      await client.addGrade(studentID, 'CS103', 90);
      
      // Verify all grades are present
      const transcript = await client.getTranscript(studentID);
      expect(transcript.grades).toHaveLength(3);
      
      // Verify individual grades
      expect(await client.getGrade(studentID, 'CS101')).toEqual({ studentID, course: 'CS101', grade: 80 });
      expect(await client.getGrade(studentID, 'CS102')).toEqual({ studentID, course: 'CS102', grade: 85 });
      expect(await client.getGrade(studentID, 'CS103')).toEqual({ studentID, course: 'CS103', grade: 90 });
    });
  });
});