
import { syncUserProfile } from '../userActions';
import * as firestoreService from '@/services/firestoreService';
import type { UserProfile, AuthUserSyncData } from '@/types/firestore';
import { Timestamp } from 'firebase/firestore';

jest.mock('@/services/firestoreService');

const mockGetUserProfile = firestoreService.getUserProfile as jest.Mock;
const mockCreateUserProfile = firestoreService.createUserProfile as jest.Mock;

describe('userActions', () => {
  describe('syncUserProfile', () => {
    const authUserData: AuthUserSyncData = {
      uid: 'test-uid',
      email: 'test@example.com',
      displayName: 'Test User',
      photoURL: 'https://example.com/photo.jpg',
    };

    const existingUserProfile: UserProfile = {
      id: 'test-uid',
      email: 'test@example.com',
      displayName: 'Test User',
      photoURL: 'https://example.com/photo.jpg',
      clinicId: 'test-uid', // Asumimos que ya existe y su clinicId es su uid
      role: 'admin',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };

    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should return error for invalid user data (missing uid)', async () => {
      const result = await syncUserProfile({ ...authUserData, uid: '' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('Datos de usuario inválidos.');
    });

    it('should return error if email is null', async () => {
      const result = await syncUserProfile({ ...authUserData, email: null });
      expect(result.success).toBe(false);
      expect(result.error).toBe('El correo electrónico del usuario es requerido para sincronizar el perfil.');
    });

    it('should return existing profile if user profile already exists', async () => {
      mockGetUserProfile.mockResolvedValueOnce(existingUserProfile);

      const result = await syncUserProfile(authUserData);

      expect(result.success).toBe(true);
      expect(result.profile).toEqual(existingUserProfile);
      expect(result.isNewUser).toBe(false);
      expect(mockGetUserProfile).toHaveBeenCalledWith(authUserData.uid);
      expect(mockCreateUserProfile).not.toHaveBeenCalled();
    });

    it('should create and return a new profile if user profile does not exist', async () => {
      mockGetUserProfile.mockResolvedValueOnce(null); // No profile exists
      const newlyCreatedProfile: UserProfile = {
        id: authUserData.uid,
        email: authUserData.email!,
        displayName: authUserData.displayName,
        photoURL: authUserData.photoURL,
        clinicId: authUserData.uid, // New admin user's clinicId is their own UID
        role: 'admin',
        createdAt: expect.any(Timestamp), // Will be set by createUserProfile
        updatedAt: expect.any(Timestamp), // Will be set by createUserProfile
      };
      // Mock createUserProfile para devolver algo consistente con lo que esperamos
      mockCreateUserProfile.mockImplementation(async (uid, data) => ({
        id: uid,
        email: data.email,
        displayName: data.displayName,
        photoURL: data.photoURL,
        clinicId: data.clinicId,
        role: data.role,
        createdAt: Timestamp.now(), // Simular Timestamp real
        updatedAt: Timestamp.now(), // Simular Timestamp real
      }));


      const result = await syncUserProfile(authUserData);

      expect(result.success).toBe(true);
      expect(result.isNewUser).toBe(true);
      expect(result.profile).toBeDefined();
      expect(result.profile?.id).toBe(authUserData.uid);
      expect(result.profile?.email).toBe(authUserData.email);
      expect(result.profile?.clinicId).toBe(authUserData.uid);
      expect(result.profile?.role).toBe('admin');
      expect(mockGetUserProfile).toHaveBeenCalledWith(authUserData.uid);
      expect(mockCreateUserProfile).toHaveBeenCalledWith(authUserData.uid, {
        email: authUserData.email,
        displayName: authUserData.displayName,
        photoURL: authUserData.photoURL,
        clinicId: authUserData.uid,
        role: 'admin',
      });
    });

    it('should return error if getUserProfile throws an error', async () => {
      const firestoreError = new Error('Firestore get failed');
      mockGetUserProfile.mockRejectedValueOnce(firestoreError);

      const result = await syncUserProfile(authUserData);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Firestore get failed');
    });

    it('should return error if createUserProfile throws an error', async () => {
      mockGetUserProfile.mockResolvedValueOnce(null);
      const firestoreError = new Error('Firestore create failed');
      mockCreateUserProfile.mockRejectedValueOnce(firestoreError);

      const result = await syncUserProfile(authUserData);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Firestore create failed');
    });
  });
});
