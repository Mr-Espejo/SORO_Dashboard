
import { saveKnowledgeBaseAction } from '../knowledgeBaseActions';
import * as firestoreService from '@/services/firestoreService';
import type { UserProfile } from '@/types/firestore';

jest.mock('@/services/firestoreService', () => ({
  getUserProfile: jest.fn(),
  saveKnowledgeBase: jest.fn(),
}));

const mockGetUserProfile = firestoreService.getUserProfile as jest.Mock;
const mockSaveKnowledgeBase = firestoreService.saveKnowledgeBase as jest.Mock;

describe('knowledgeBaseActions', () => {
  describe('saveKnowledgeBaseAction', () => {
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
          expect.objectContaining({ message: 'La base de conocimientos debe tener al menos 10 caracteres.' }),
        ])
      );
    });

    it('should return error if user profile or clinicId is not found', async () => {
      mockGetUserProfile.mockResolvedValueOnce(null);
      const result = await saveKnowledgeBaseAction({ content: 'Valid knowledge base content.' }, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Perfil de usuario o ID de clínica no encontrado.');
    });
    
    it('should return error if user profile has no clinicId', async () => {
      mockGetUserProfile.mockResolvedValueOnce({ ...mockUserProfile, clinicId: undefined as any }); // clinicId as undefined
      const result = await saveKnowledgeBaseAction({ content: 'Valid knowledge base content.' }, callingUserId);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Perfil de usuario o ID de clínica no encontrado.');
    });

    it('should successfully save knowledge base if data is valid and user profile exists', async () => {
      mockGetUserProfile.mockResolvedValueOnce(mockUserProfile);
      mockSaveKnowledgeBase.mockResolvedValueOnce(undefined); // saveKnowledgeBaseService returns void

      const content = 'This is a valid and sufficiently long knowledge base content.';
      const result = await saveKnowledgeBaseAction({ content }, callingUserId);

      expect(result.success).toBe(true);
      expect(result.message).toBe('Base de conocimientos guardada exitosamente.');
      expect(mockGetUserProfile).toHaveBeenCalledWith(callingUserId);
      expect(mockSaveKnowledgeBase).toHaveBeenCalledWith(clinicId, content, callingUserId);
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
