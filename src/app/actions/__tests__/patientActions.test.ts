
import { createPatientAction, getPatientsAction } from '../patientActions';
import * as firestoreService from '@/services/firestoreService';
import type { UserProfile, Patient, PatientCreateInput, PatientClient } from '@/types/firestore';
import { Timestamp } from 'firebase/firestore';

jest.mock('@/services/firestoreService');

const mockGetUserProfile = firestoreService.getUserProfile as jest.Mock;
const mockCreatePatientService = firestoreService.createPatient as jest.Mock;
const mockGetPatientsByClinicService = firestoreService.getPatientsByClinic as jest.Mock;

describe('patientActions', () => {
  const callingUserId = 'test-user-id';
  const clinicId = 'test-clinic-id';
  const mockUserProfile: UserProfile = {
    id: callingUserId,
    email: 'test@example.com',
    role: 'admin',
    clinicId: clinicId,
    createdAt: Timestamp.now(), 
    updatedAt: Timestamp.now(), 
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createPatientAction', () => {
    const validInput: PatientCreateInput = {
      firstName: 'John',
      lastName: 'Doe',
      dateOfBirth: '1990-01-01',
      contact: { email: 'john@example.com', phone: '1234567890' },
    };

    it('should return error if callingUserId is not provided', async () => {
      const result = await createPatientAction(validInput, '');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Usuario no autenticado.');
    });

    it('should return validation error for invalid input', async () => {
      const invalidInput = { ...validInput, firstName: '' };
      // @ts-ignore // Deliberately passing invalid input for testing
      const result = await createPatientAction(invalidInput, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Datos del paciente inválidos.');
      // Zod errorDetails has path (array) and message
      expect(result.errorDetails).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: ['firstName'], message: 'El nombre es requerido.' }),
        ])
      );
    });
    
    it('should return validation error for invalid dateOfBirth format', async () => {
      const invalidInput = { ...validInput, dateOfBirth: '01-01-1990' }; // DD-MM-YYYY instead of YYYY-MM-DD
      const result = await createPatientAction(invalidInput as PatientCreateInput, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Datos del paciente inválidos.');
      expect(result.errorDetails).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: ['dateOfBirth'], message: 'La fecha de nacimiento debe estar en formato YYYY-MM-DD.' }),
        ])
      );
    });


    it('should return error if user profile or clinicId is not found', async () => {
      mockGetUserProfile.mockResolvedValueOnce(null);
      const result = await createPatientAction(validInput, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Perfil de usuario o ID de clínica no encontrado.');
    });

    it('should successfully create patient if data is valid', async () => {
      mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
      const mockCreatedPatientServiceResponse: Patient = { // Service returns Patient with Timestamps
        id: 'new-patient-id',
        ...validInput,
        dateOfBirth: Timestamp.fromDate(new Date(validInput.dateOfBirth + "T00:00:00Z")), // Ensure Z for UTC
        clinicId: clinicId,
        createdBy: callingUserId,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      };
      mockCreatePatientService.mockResolvedValueOnce(mockCreatedPatientServiceResponse);

      const result = await createPatientAction(validInput, callingUserId);

      expect(result.success).toBe(true);
      expect(result.patientId).toBe('new-patient-id');
      expect(result.message).toBe('Paciente creado exitosamente.');
      expect(mockGetUserProfile).toHaveBeenCalledWith(callingUserId);
      expect(mockCreatePatientService).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: validInput.firstName,
          lastName: validInput.lastName,
          dateOfBirth: expect.any(Timestamp), // Service expects Timestamp
          clinicId: clinicId,
          createdBy: callingUserId,
        })
      );
    });

    it('should return error if createPatientService throws an error', async () => {
      mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
      const firestoreError = new Error('Firestore create failed');
      mockCreatePatientService.mockRejectedValueOnce(firestoreError);

      const result = await createPatientAction(validInput, callingUserId);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Firestore create failed');
    });
  });

  describe('getPatientsAction', () => {
    it('should return error if callingUserId is not provided', async () => {
      const result = await getPatientsAction('');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Usuario no autenticado.');
    });

    it('should return error if user profile or clinicId is not found', async () => {
      mockGetUserProfile.mockResolvedValueOnce(null);
      const result = await getPatientsAction(callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Perfil de usuario o ID de clínica no encontrado.');
    });

    it('should successfully get patients and convert them to PatientClient format', async () => {
      mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
      const now = Timestamp.now();
      const dobTimestamp = Timestamp.fromDate(new Date('1990-01-01T00:00:00Z'));
      const mockPatientsFromService: Patient[] = [
        { id: 'p1', firstName: 'Alice', lastName: 'Smith', clinicId, createdBy: callingUserId, dateOfBirth: dobTimestamp, createdAt: now, updatedAt: now, contact: {email: 'alice@test.com'} },
        { id: 'p2', firstName: 'Bob', lastName: 'Johnson', clinicId, createdBy: callingUserId, dateOfBirth: Timestamp.fromDate(new Date('1985-02-15T00:00:00Z')), createdAt: now, updatedAt: now },
      ];
      mockGetPatientsByClinicService.mockResolvedValueOnce(mockPatientsFromService);

      const result = await getPatientsAction(callingUserId);

      expect(result.success).toBe(true);
      expect(result.patients).toBeDefined();
      expect(result.patients?.length).toBe(2);
      
      const aliceClient = result.patients?.find(p => p.id === 'p1');
      expect(aliceClient).toBeDefined();
      expect(aliceClient?.firstName).toBe('Alice');
      expect(aliceClient?.dateOfBirth).toBe('1990-01-01'); // Correctly stringified YYYY-MM-DD
      expect(typeof aliceClient?.createdAt).toBe('string'); // ISO string
      expect(typeof aliceClient?.updatedAt).toBe('string'); // ISO string
      expect(aliceClient?.contact?.email).toBe('alice@test.com');

      const bobClient = result.patients?.find(p => p.id === 'p2');
      expect(bobClient?.dateOfBirth).toBe('1985-02-15');


      expect(mockGetUserProfile).toHaveBeenCalledWith(callingUserId);
      expect(mockGetPatientsByClinicService).toHaveBeenCalledWith(clinicId);
    });

    it('should return error if getPatientsByClinicService throws an error', async () => {
      mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
      const firestoreError = new Error('Firestore get failed');
      mockGetPatientsByClinicService.mockRejectedValueOnce(firestoreError);

      const result = await getPatientsAction(callingUserId);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Firestore get failed');
    });
  });
});


declare module 'zod' {
  interface ZodError {
    issues: ZodIssue[]; 
  }
   interface ZodIssue { 
    path: (string | number)[];
    message: string;
    code: string;
    [key: string]: any; 
  }
}

    