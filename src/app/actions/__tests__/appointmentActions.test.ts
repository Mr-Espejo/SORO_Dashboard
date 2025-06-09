
import { 
  createAppointmentAction, 
  getAppointmentsByDayAction,
  getUpcomingAppointmentsCountAction
} from '../appointmentActions';
import * as firestoreService from '@/services/firestoreService';
import type { UserProfile, Appointment, AppointmentCreateInput, AppointmentClient } from '@/types/firestore';
import { Timestamp } from 'firebase/firestore';

jest.mock('@/services/firestoreService');

const mockGetUserProfile = firestoreService.getUserProfile as jest.Mock;
const mockCreateAppointmentService = firestoreService.createAppointment as jest.Mock;
const mockGetAppointmentsByDateRangeService = firestoreService.getAppointmentsByDateRange as jest.Mock;
const mockGetUpcomingAppointmentsService = firestoreService.getUpcomingAppointments as jest.Mock;


describe('appointmentActions', () => {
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

  describe('createAppointmentAction', () => {
    const validInput: AppointmentCreateInput = {
      patientId: 'patient-123',
      patientName: 'John Doe',
      service: 'Dental Cleaning',
      startDateTime: '2024-08-15T10:00',
      endDateTime: '2024-08-15T11:00',
      notes: 'Prefers morning appointments',
    };

    it('should return error if callingUserId is not provided', async () => {
      const result = await createAppointmentAction(validInput, '');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Usuario no autenticado.');
    });

    it('should return validation error for invalid input', async () => {
      const invalidInput = { ...validInput, service: '' };
      const result = await createAppointmentAction(invalidInput, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Datos de la cita inválidos.');
      expect(result.errorDetails).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: ['service'], message: 'El servicio es requerido.' }),
        ])
      );
    });
    
    it('should return validation error if endDateTime is not after startDateTime', async () => {
      const invalidInput = { ...validInput, endDateTime: '2024-08-15T09:00' };
      const result = await createAppointmentAction(invalidInput, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Datos de la cita inválidos.');
      expect(result.errorDetails).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: ['endDateTime'], message: 'La fecha/hora de fin debe ser posterior a la fecha/hora de inicio.' }),
        ])
      );
    });

    it('should return error if user profile or clinicId is not found', async () => {
      mockGetUserProfile.mockResolvedValueOnce(null);
      const result = await createAppointmentAction(validInput, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Perfil de usuario o ID de clínica no encontrado.');
    });

    it('should successfully create appointment if data is valid', async () => {
      mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
      const mockCreatedAppointment: Appointment = {
        id: 'new-appointment-id',
        clinicId: clinicId,
        patientId: validInput.patientId,
        patientName: validInput.patientName,
        service: validInput.service,
        startDateTime: Timestamp.fromDate(new Date(validInput.startDateTime)),
        endDateTime: Timestamp.fromDate(new Date(validInput.endDateTime)),
        notes: validInput.notes,
        status: 'scheduled',
        createdBy: callingUserId,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      };
      mockCreateAppointmentService.mockResolvedValueOnce(mockCreatedAppointment);

      const result = await createAppointmentAction(validInput, callingUserId);

      expect(result.success).toBe(true);
      expect(result.appointmentId).toBe('new-appointment-id');
      expect(result.message).toBe('Cita creada exitosamente.');
      expect(mockGetUserProfile).toHaveBeenCalledWith(callingUserId);
      expect(mockCreateAppointmentService).toHaveBeenCalledWith(
        expect.objectContaining({
          patientId: validInput.patientId,
          clinicId: clinicId,
          createdBy: callingUserId,
          startDateTime: expect.any(Timestamp),
          endDateTime: expect.any(Timestamp),
        })
      );
    });
  });

  describe('getAppointmentsByDayAction', () => {
    const testDateString = '2024-08-15';

    it('should return error if callingUserId is not provided', async () => {
      const result = await getAppointmentsByDayAction(testDateString, '');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Usuario no autenticado.');
    });
    
    it('should return error for invalid date string format', async () => {
      const result = await getAppointmentsByDayAction("15-08-2024", callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Formato de fecha inválido. Use YYYY-MM-DD.');
    });

    it('should return error if user profile or clinicId is not found', async () => {
      mockGetUserProfile.mockResolvedValueOnce(null);
      const result = await getAppointmentsByDayAction(testDateString, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Perfil de usuario o ID de clínica no encontrado.');
    });

    it('should successfully get appointments and convert them to client format', async () => {
      mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
      const mockAppointments: Appointment[] = [
        { 
          id: 'apt1', 
          clinicId, 
          patientId: 'p1', 
          patientName: 'Alice', 
          service: 'Checkup', 
          startDateTime: Timestamp.fromDate(new Date('2024-08-15T10:00:00Z')),
          endDateTime: Timestamp.fromDate(new Date('2024-08-15T10:30:00Z')),
          status: 'scheduled',
          createdBy: callingUserId, 
          createdAt: Timestamp.now(), 
          updatedAt: Timestamp.now() 
        },
      ];
      mockGetAppointmentsByDateRangeService.mockResolvedValueOnce(mockAppointments);

      const result = await getAppointmentsByDayAction(testDateString, callingUserId);

      expect(result.success).toBe(true);
      expect(result.appointments).toBeDefined();
      expect(result.appointments?.length).toBe(1);
      expect(result.appointments?.[0].id).toBe('apt1');
      expect(typeof result.appointments?.[0].startDateTime).toBe('string'); // ISO string
      expect(mockGetAppointmentsByDateRangeService).toHaveBeenCalledWith(
        clinicId,
        new Date('2024-08-15T00:00:00.000Z'), // Assuming test runner timezone is UTC or similar, adjust if needed
        new Date('2024-08-15T23:59:59.999Z')
      );
    });
  });

  describe('getUpcomingAppointmentsCountAction', () => {
    it('should return error if callingUserId is not provided', async () => {
        const result = await getUpcomingAppointmentsCountAction('');
        expect(result.success).toBe(false);
        expect(result.error).toBe('Usuario no autenticado.');
    });

    it('should return error if user profile or clinicId is not found', async () => {
        mockGetUserProfile.mockResolvedValueOnce(null);
        const result = await getUpcomingAppointmentsCountAction(callingUserId);
        expect(result.success).toBe(false);
        expect(result.error).toBe('Perfil de usuario o ID de clínica no encontrado.');
    });

    it('should successfully get upcoming appointments count', async () => {
        mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
        const mockUpcomingAppointments: Appointment[] = [
            { id: 'apt1' } as Appointment, // Simplified for count
            { id: 'apt2' } as Appointment,
        ];
        mockGetUpcomingAppointmentsService.mockResolvedValueOnce(mockUpcomingAppointments);

        const result = await getUpcomingAppointmentsCountAction(callingUserId);

        expect(result.success).toBe(true);
        expect(result.count).toBe(2);
        expect(mockGetUpcomingAppointmentsService).toHaveBeenCalledWith(clinicId);
    });

    it('should return error if firestoreService.getUpcomingAppointments throws an error', async () => {
        mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
        const firestoreError = new Error('Firestore get upcoming failed');
        mockGetUpcomingAppointmentsService.mockRejectedValueOnce(firestoreError);

        const result = await getUpcomingAppointmentsCountAction(callingUserId);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Firestore get upcoming failed');
    });
  });
});

// Ensure ZodIssue interface (if not provided by test setup)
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
