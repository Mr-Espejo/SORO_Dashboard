
import { syncUserProfile } from '../userActions';
import * as firestoreService from '@/services/firestoreService';
import type { UserProfile, AuthUserSyncData, UserProfileClient } from '@/types/firestore';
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

    // This should now be UserProfileClient for comparison with the action's return type
    const existingUserProfileClient: UserProfileClient = {
      id: 'test-uid',
      email: 'test@example.com',
      displayName: 'Test User',
      photoURL: 'https://example.com/photo.jpg',
      clinicId: 'test-uid', 
      role: 'admin',
      createdAt: new Date().toISOString(), // Use ISO string
      updatedAt: new Date().toISOString(), // Use ISO string
    };
    
    // This is the UserProfile as it would come from Firestore (with Timestamps)
    // for mocking getUserProfile
    const firestoreUserProfile: UserProfile = {
        id: 'test-uid',
        email: 'test@example.com',
        displayName: 'Test User',
        photoURL: 'https://example.com/photo.jpg',
        clinicId: 'test-uid',
        role: 'admin',
        createdAt: Timestamp.fromDate(new Date(existingUserProfileClient.createdAt)),
        updatedAt: Timestamp.fromDate(new Date(existingUserProfileClient.updatedAt)),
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
      // getUserProfile returns UserProfile (with Timestamps)
      mockGetUserProfile.mockResolvedValueOnce(firestoreUserProfile);

      const result = await syncUserProfile(authUserData);

      expect(result.success).toBe(true);
      // result.profile is UserProfileClient (with ISO strings)
      // So, we compare it with existingUserProfileClient
      expect(result.profile).toEqual(existingUserProfileClient);
      expect(result.isNewUser).toBe(false);
      expect(mockGetUserProfile).toHaveBeenCalledWith(authUserData.uid);
      expect(mockCreateUserProfile).not.toHaveBeenCalled();
    });

    it('should create and return a new profile if user profile does not exist', async () => {
      mockGetUserProfile.mockResolvedValueOnce(null); // No profile exists
      
      // createUserProfile is mocked to return a UserProfile (with Timestamps)
      const newlyCreatedFirestoreProfile: UserProfile = {
        id: authUserData.uid,
        email: authUserData.email!,
        displayName: authUserData.displayName,
        photoURL: authUserData.photoURL,
        clinicId: authUserData.uid, 
        role: 'admin',
        createdAt: Timestamp.now(), 
        updatedAt: Timestamp.now(), 
      };
      mockCreateUserProfile.mockResolvedValueOnce(newlyCreatedFirestoreProfile);


      const result = await syncUserProfile(authUserData);

      expect(result.success).toBe(true);
      expect(result.isNewUser).toBe(true);
      expect(result.profile).toBeDefined();
      expect(result.profile?.id).toBe(authUserData.uid);
      expect(result.profile?.email).toBe(authUserData.email);
      expect(result.profile?.clinicId).toBe(authUserData.uid);
      expect(result.profile?.role).toBe('admin');
      // Check that the returned profile has string dates
      expect(typeof result.profile?.createdAt).toBe('string');
      expect(typeof result.profile?.updatedAt).toBe('string');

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
