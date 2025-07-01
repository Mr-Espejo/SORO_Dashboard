
import React from 'react';

import { renderHook, act, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '../AuthContext';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { useRouter, usePathname } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import type { ReactNode } from 'react';
import * as userActions from '@/app/actions/userActions'; // Import userActions

// Mock Firebase Auth
jest.mock('firebase/auth', () => ({
  getAuth: jest.fn(),
  GoogleAuthProvider: jest.fn(),
  onAuthStateChanged: jest.fn(),
  signInWithPopup: jest.fn(),
  signOut: jest.fn(),
}));

// Mock Next.js navigation
const mockRouterPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(() => ({
    push: mockRouterPush,
  })),
  usePathname: jest.fn(() => '/'), // Default pathname
}));

// Mock useToast
const mockToast = jest.fn();
jest.mock('@/hooks/use-toast', () => ({
  useToast: jest.fn(() => ({
    toast: mockToast,
  })),
}));

// Mock Firebase config
jest.mock('@/lib/firebase', () => ({
  auth: {}, // Mocked auth object, not really used by tests directly but by AuthContext
  googleProvider: {},
}));

// Mock userActions specifically for syncUserProfile
jest.mock('@/app/actions/userActions', () => ({
  syncUserProfile: jest.fn(),
}));
const mockSyncUserProfile = userActions.syncUserProfile as jest.Mock;


const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>;

describe('AuthContext', () => {
  let mockOnAuthStateChangedCallback: ((user: User | null) => void) | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
    // Capture the onAuthStateChanged callback
    (onAuthStateChanged as jest.Mock).mockImplementation((auth, callback) => {
      mockOnAuthStateChangedCallback = callback;
      return jest.fn(); // Return a mock unsubscribe function
    });
    (usePathname as jest.Mock).mockReturnValue('/'); // Reset pathname

    // Default successful mock for syncUserProfile
    mockSyncUserProfile.mockResolvedValue({ 
        success: true, 
        profile: { 
            id: 'test-uid', 
            email: 'test@example.com', 
            clinicId: 'test-uid', 
            role: 'admin', 
            createdAt: new Date().toISOString(), 
            updatedAt: new Date().toISOString() 
        },
        isNewUser: false 
    });
  });

  test('initial state should be loading and no user', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.user).toBeNull();
    expect(result.current.loading).toBe(true);
  });

  test('sets user and stops loading when onAuthStateChanged provides a user', async () => {
    const mockUser = { uid: '123', email: 'test@example.com', displayName: 'Test User' } as User;
    const { result } = renderHook(() => useAuth(), { wrapper });

    act(() => {
      if (mockOnAuthStateChangedCallback) {
        mockOnAuthStateChangedCallback(mockUser);
      }
    });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toEqual(mockUser);
  });

  test('redirects to dashboard if user logs in and is on login page', async () => {
    (usePathname as jest.Mock).mockReturnValue('/login');
    const mockUser = { uid: '123' } as User;
    renderHook(() => useAuth(), { wrapper });

    act(() => {
      if (mockOnAuthStateChangedCallback) {
        mockOnAuthStateChangedCallback(mockUser);
      }
    });

    await waitFor(() => expect(mockRouterPush).toHaveBeenCalledWith('/dashboard'));
  });

  test('redirects to login if user logs out and is on dashboard page', async () => {
    (usePathname as jest.Mock).mockReturnValue('/dashboard/settings');
     // First, simulate user being logged in
     const mockUser = { uid: '123' } as User;
     const { result } = renderHook(() => useAuth(), { wrapper });
     act(() => {
       if (mockOnAuthStateChangedCallback) {
         mockOnAuthStateChangedCallback(mockUser);
       }
     });
     await waitFor(() => expect(result.current.user).not.toBeNull());


    act(() => {
      if (mockOnAuthStateChangedCallback) {
        mockOnAuthStateChangedCallback(null);
      }
    });
    
    await waitFor(() => expect(mockRouterPush).toHaveBeenCalledWith('/login'));
  });


  describe('signInWithGoogle', () => {
    test('successful sign-in updates user (via onAuthStateChanged) and shows toast', async () => {
      const mockUser = { uid: 'google-user', email: 'google@example.com', displayName: 'Google User' } as User;
      (signInWithPopup as jest.Mock).mockResolvedValue({ user: mockUser });
      
      mockSyncUserProfile.mockResolvedValueOnce({ // Specific mock for this test
        success: true,
        profile: { id: mockUser.uid, email: mockUser.email!, clinicId: mockUser.uid, role: 'admin', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
        isNewUser: false,
      });
      
      const { result } = renderHook(() => useAuth(), { wrapper });

      await act(async () => {
        await result.current.signInWithGoogle();
      });
      
      // Simulate onAuthStateChanged being triggered by signInWithPopup
      act(() => {
        if (mockOnAuthStateChangedCallback) {
          mockOnAuthStateChangedCallback(mockUser);
        }
      });

      await waitFor(() => expect(result.current.user).toEqual(mockUser));
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Inicio de Sesión Exitoso" }));
      expect(result.current.loading).toBe(false); // loading should be false after auth state changes
    });

    test('failed sign-in shows error toast and stops loading', async () => {
      const error = new Error('Google Sign-In Failed');
      (signInWithPopup as jest.Mock).mockRejectedValue(error);
      const { result } = renderHook(() => useAuth(), { wrapper });

      await act(async () => {
        await result.current.signInWithGoogle();
      });

      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Error de Inicio de Sesión", variant: "destructive" }));
      expect(result.current.user).toBeNull();
      expect(result.current.loading).toBe(false);
    });

    test('critical profile sync failure on sign-in logs out user and shows error', async () => {
      const mockUser = { uid: 'google-user', email: 'google@example.com', displayName: 'Google User' } as User;
      (signInWithPopup as jest.Mock).mockResolvedValue({ user: mockUser });
      
      // Simulate syncUserProfile failing critically
      mockSyncUserProfile.mockResolvedValueOnce({ 
        success: false, 
        error: 'Critical sync error' 
      });

      const { result } = renderHook(() => useAuth(), { wrapper });

      await act(async () => {
        await result.current.signInWithGoogle();
      });

      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ 
        title: "Error Crítico de Perfil", 
        variant: "destructive" 
      }));
      expect(signOut).toHaveBeenCalled(); // Expect forced logout
      // onAuthStateChanged should then clear the user and set loading to false
       act(() => {
        if (mockOnAuthStateChangedCallback) {
          mockOnAuthStateChangedCallback(null); // Simulate auth state change after signOut
        }
      });
      await waitFor(() => {
        expect(result.current.user).toBeNull();
        expect(result.current.loading).toBe(false);
      });
    });
  });

  describe('logout', () => {
    test('successful logout clears user, shows toast, and redirects', async () => {
      // Simulate initial logged-in state
      const initialUser = { uid: 'testuser' } as User;
      act(() => {
        if (mockOnAuthStateChangedCallback) {
          mockOnAuthStateChangedCallback(initialUser);
        }
      });

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.user).toEqual(initialUser));

      (signOut as jest.Mock).mockResolvedValue(undefined);

      await act(async () => {
        await result.current.logout();
      });

      // Simulate onAuthStateChanged being triggered by signOut
      act(() => {
        if (mockOnAuthStateChangedCallback) {
          mockOnAuthStateChangedCallback(null);
        }
      });

      await waitFor(() => expect(result.current.user).toBeNull());
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Sesión Cerrada" }));
      expect(mockRouterPush).toHaveBeenCalledWith('/login');
      expect(result.current.loading).toBe(false);
    });

    test('failed logout shows error toast and stops loading', async () => {
       // Simulate initial logged-in state
       const initialUser = { uid: 'testuser' } as User;
       act(() => {
         if (mockOnAuthStateChangedCallback) {
           mockOnAuthStateChangedCallback(initialUser);
         }
       });
      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.user).toEqual(initialUser));


      const error = new Error('Logout Failed');
      (signOut as jest.Mock).mockRejectedValue(error);

      await act(async () => {
        await result.current.logout();
      });

      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Error al Cerrar Sesión", variant: "destructive" }));
      expect(result.current.user).toEqual(initialUser); // User should still be there if logout fails
      expect(result.current.loading).toBe(false);
    });
  });
});
