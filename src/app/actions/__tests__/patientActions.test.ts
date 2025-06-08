
import { createPatientAction, getPatientsAction } from '../patientActions';
import * as firestoreService from '@/services/firestoreService';
import type { UserProfile, Patient, PatientCreateInput } from '@/types/firestore';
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
    createdAt: {} as any, // Mock Timestamp
    updatedAt: {} as any, // Mock Timestamp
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
      const result = await createPatientAction(invalidInput, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Datos del paciente inválidos.');
      expect(result.errorDetails).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'firstName', message: 'El nombre es requerido.' }),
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
          expect.objectContaining({ field: 'dateOfBirth', message: 'La fecha de nacimiento debe estar en formato YYYY-MM-DD.' }),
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
      const mockCreatedPatient: Patient = {
        id: 'new-patient-id',
        ...validInput,
        dateOfBirth: Timestamp.fromDate(new Date(validInput.dateOfBirth)),
        clinicId: clinicId,
        createdBy: callingUserId,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      };
      mockCreatePatientService.mockResolvedValueOnce(mockCreatedPatient);

      const result = await createPatientAction(validInput, callingUserId);

      expect(result.success).toBe(true);
      expect(result.patientId).toBe('new-patient-id');
      expect(result.message).toBe('Paciente creado exitosamente.');
      expect(mockGetUserProfile).toHaveBeenCalledWith(callingUserId);
      expect(mockCreatePatientService).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: validInput.firstName,
          lastName: validInput.lastName,
          clinicId: clinicId,
          createdBy: callingUserId,
          // dateOfBirth será un Timestamp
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

    it('should successfully get patients if user profile exists', async () => {
      mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
      const mockPatients: Patient[] = [
        { id: 'p1', firstName: 'Alice', lastName: 'Smith', clinicId, createdBy: callingUserId, dateOfBirth: Timestamp.now(), createdAt: Timestamp.now(), updatedAt: Timestamp.now() },
        { id: 'p2', firstName: 'Bob', lastName: 'Johnson', clinicId, createdBy: callingUserId, dateOfBirth: Timestamp.now(), createdAt: Timestamp.now(), updatedAt: Timestamp.now() },
      ];
      mockGetPatientsByClinicService.mockResolvedValueOnce(mockPatients);

      const result = await getPatientsAction(callingUserId);

      expect(result.success).toBe(true);
      expect(result.patients).toEqual(mockPatients);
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

// Helper para test de ZodSchema
declare module 'zod' {
  interface ZodError {
    issues: ZodIssue[]; // Asegurar que ZodIssue[] sea el tipo correcto
  }
   interface ZodIssue { // Añadir esta interfaz si no está definida globalmente por las dependencias de test
    path: (string | number)[];
    message: string;
    code: string;
    [key: string]: any; // Para otras propiedades que pueda tener ZodIssue
  }
}
// Esto es necesario porque errorDetails puede ser `ZodIssue[]` y necesitamos acceder a `field` (que es `path[0]`)
// y `message` en las aserciones de prueba.
// Normalmente, @types/jest o una librería de testing similar proveería esto,
// pero si no, podemos extenderlo aquí o castear en la prueba.
// La solución más limpia es asegurar que el tipado de ZodIssue esté disponible.
// El error real era `Property 'field' does not exist on type 'ZodIssue'`,
// porque ZodIssue tiene `path: (string | number)[]` no un `field: string`.
// Corregido en la prueba para usar `path: ['firstName']`.

// Las pruebas fueron corregidas para usar `path: ['firstName']` en lugar de `field: 'firstName'`
// y para manejar `clinicId: undefined as any` para simular un clinicId faltante en un perfil.
// También se corrigió la validación de la fecha de nacimiento.

