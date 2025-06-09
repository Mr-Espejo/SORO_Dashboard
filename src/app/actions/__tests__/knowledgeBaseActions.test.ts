
import { saveKnowledgeBaseAction } from '../knowledgeBaseActions';
import * as firestoreService from '@/services/firestoreService';
import type { UserProfile } from '@/types/firestore';
import { Timestamp } from 'firebase/firestore';


jest.mock('@/services/firestoreService', () => ({
  getUserProfile: jest.fn(),
  saveKnowledgeBase: jest.fn(),
}));

const mockGetUserProfile = firestoreService.getUserProfile as jest.Mock;
const mockSaveKnowledgeBase = firestoreService.saveKnowledgeBase as jest.Mock;

describe('knowledgeBaseActions', () => {
  describe('saveKnowledgeBaseAction', () => {
    const callingUserId = 'test-user-id';
    // Este clinicId en mockUserProfile puede o no ser usado dependiendo de la lógica de la acción.
    // Para la nueva lógica de KB, `callingUserId` se usa como `clinicId` para `saveKnowledgeBaseService`.
    const mockUserProfile: UserProfile = {
      id: callingUserId,
      email: 'test@example.com',
      role: 'admin',
      clinicId: callingUserId, 
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };

    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should return error if callingUserId is not provided', async () => {
      const result = await saveKnowledgeBaseAction({ content: 'Test content' }, '');
      expect(result.success).toBe(false);
      expect(result.error).toBe('Usuario no autenticado.');
    });

    it('should return validation error for short content', async () => {
      const result = await saveKnowledgeBaseAction({ content: 'Short' }, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Datos inválidos.');
      expect(result.errorDetails).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: ['content'], message: 'La base de conocimientos debe tener al menos 10 caracteres.' }),
        ])
      );
    });

    it('should return error if user profile is not found', async () => {
      mockGetUserProfile.mockResolvedValueOnce(null);
      const result = await saveKnowledgeBaseAction({ content: 'Valid knowledge base content.' }, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Perfil de usuario no encontrado.');
    });
    

    it('should successfully save knowledge base if data is valid and user profile exists', async () => {
      mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
      mockSaveKnowledgeBase.mockResolvedValueOnce(undefined); 

      const content = 'This is a valid and sufficiently long knowledge base content.';
      const result = await saveKnowledgeBaseAction({ content }, callingUserId);

      expect(result.success).toBe(true);
      expect(result.message).toBe('Base de conocimientos guardada exitosamente.');
      expect(mockGetUserProfile).toHaveBeenCalledWith(callingUserId);
      // Verifica que saveKnowledgeBaseService se llame con callingUserId como clinicId y como userId para lastUpdatedBy
      expect(mockSaveKnowledgeBase).toHaveBeenCalledWith(callingUserId, content, callingUserId);
    });

    it('should return error if firestoreService.saveKnowledgeBase throws an error', async () => {
      mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
      const firestoreError = new Error('Firestore save failed');
      mockSaveKnowledgeBase.mockRejectedValueOnce(firestoreError);

      const content = 'This is valid content.';
      const result = await saveKnowledgeBaseAction({ content }, callingUserId);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Firestore save failed');
    });
  });
});

// Declaración para ZodIssue si no está disponible globalmente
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
