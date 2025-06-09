
import { createFaqAction, type FaqCreateInput } from '../faqActions';
import * as firestoreService from '@/services/firestoreService';
import type { UserProfile, FAQ } from '@/types/firestore';
import { Timestamp } from 'firebase/firestore';

jest.mock('@/services/firestoreService');

const mockGetUserProfile = firestoreService.getUserProfile as jest.Mock;
const mockCreateFaqService = firestoreService.createFaq as jest.Mock;

describe('faqActions', () => {
  const callingUserId = 'test-user-id';
  const clinicId = 'test-clinic-id'; // This should match userProfile.clinicId
  const mockUserProfile: UserProfile = {
    id: callingUserId,
    email: 'test@example.com',
    role: 'admin',
    clinicId: clinicId, // For admin, clinicId can be their own UID or a shared one
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createFaqAction', () => {
    const validInput: FaqCreateInput = {
      question: 'What are your hours?',
      answer: 'We are open M-F 9am-5pm.',
    };

    it('should return error if callingUserId is not provided', async () => {
      const result = await createFaqAction(validInput, '');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Usuario no autenticado.');
    });

    it('should return validation error for invalid input (empty question)', async () => {
      const invalidInput = { ...validInput, question: '' };
      const result = await createFaqAction(invalidInput, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Datos de FAQ inválidos.');
      expect(result.errorDetails).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: ['question'], message: 'La pregunta es requerida.' }),
        ])
      );
    });
    
    it('should return validation error for invalid input (empty answer)', async () => {
        const invalidInput = { ...validInput, answer: '' };
        const result = await createFaqAction(invalidInput, callingUserId);
        expect(result.success).toBe(false);
        expect(result.error).toBe('Datos de FAQ inválidos.');
        expect(result.errorDetails).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ path: ['answer'], message: 'La respuesta es requerida.' }),
          ])
        );
      });

    it('should return error if user profile or clinicId is not found', async () => {
      mockGetUserProfile.mockResolvedValueOnce(null);
      const result = await createFaqAction(validInput, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Perfil de usuario o ID de clínica no encontrado.');
    });
    
    it('should return error if user profile is found but clinicId is missing (should not happen with current UserProfile type)', async () => {
        mockGetUserProfile.mockResolvedValueOnce({ ...mockUserProfile, clinicId: undefined as any });
        const result = await createFaqAction(validInput, callingUserId);
        expect(result.success).toBe(false);
        expect(result.error).toBe('Perfil de usuario o ID de clínica no encontrado.');
    });

    it('should successfully create FAQ if data is valid', async () => {
      mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
      const mockCreatedFaq: FAQ = {
        id: 'new-faq-id',
        question: validInput.question,
        answer: validInput.answer,
        clinicId: clinicId,
        createdBy: callingUserId,
        isActive: true,
        category: "General",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      };
      mockCreateFaqService.mockResolvedValueOnce(mockCreatedFaq);

      const result = await createFaqAction(validInput, callingUserId);

      expect(result.success).toBe(true);
      expect(result.faqId).toBe('new-faq-id');
      expect(result.message).toBe('Pregunta Frecuente guardada exitosamente.');
      expect(mockGetUserProfile).toHaveBeenCalledWith(callingUserId);
      expect(mockCreateFaqService).toHaveBeenCalledWith(
        expect.objectContaining({
          question: validInput.question,
          answer: validInput.answer,
          clinicId: clinicId,
          createdBy: callingUserId,
          isActive: true,
          category: "General",
        })
      );
    });

    it('should return error if createFaqService throws an error', async () => {
        mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
        const firestoreError = new Error('Firestore create FAQ failed');
        mockCreateFaqService.mockRejectedValueOnce(firestoreError);
  
        const result = await createFaqAction(validInput, callingUserId);
  
        expect(result.success).toBe(false);
        expect(result.error).toBe('Firestore create FAQ failed');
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
