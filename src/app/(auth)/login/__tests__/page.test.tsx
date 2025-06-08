
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LoginPage from '../page';
import { AuthProvider, useAuth } from '@/contexts/AuthContext'; // Adjust path as necessary
import type { ReactNode } from 'react';

// Mock useAuth hook
const mockSignInWithGoogle = jest.fn();
const mockRouterPush = jest.fn();
let mockAuthUser: any = null;
let mockAuthLoading = false;

jest.mock('@/contexts/AuthContext', () => ({
  ...jest.requireActual('@/contexts/AuthContext'), // Import and retain default exports
  useAuth: () => ({
    user: mockAuthUser,
    loading: mockAuthLoading,
    signInWithGoogle: mockSignInWithGoogle,
    logout: jest.fn(), // Mock logout as well if needed by other components
  }),
}));


// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockRouterPush,
  }),
  usePathname: () => '/login', // Mock current path
}));

// Mock useToast
const mockToast = jest.fn();
jest.mock('@/hooks/use-toast', () => ({
  useToast: () => ({
    toast: mockToast,
  }),
}));

const renderWithAuthProvider = (ui: ReactNode) => {
  // We don't need the actual AuthProvider here since useAuth is mocked
  // but if LoginPage itself used context directly, this would be how
  return render(<>{ui}</>); 
};


describe('LoginPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthUser = null;
    mockAuthLoading = false;
  });

  it('renders login form elements and Google sign-in button', () => {
    renderWithAuthProvider(<LoginPage />);
    expect(screen.getByLabelText(/dirección de correo electrónico/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/contraseña/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /iniciar sesión/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continuar con google/i })).toBeInTheDocument();
    expect(screen.getByText(/¿no tienes una cuenta?/i)).toBeInTheDocument();
  });

  it('calls signInWithGoogle when Google button is clicked', () => {
    renderWithAuthProvider(<LoginPage />);
    const googleButton = screen.getByRole('button', { name: /continuar con google/i });
    fireEvent.click(googleButton);
    expect(mockSignInWithGoogle).toHaveBeenCalledTimes(1);
  });

  it('disables buttons and shows loader on Google button when auth is loading (for Google)', async () => {
    mockAuthLoading = true; // Simulate loading specifically for Google Sign In
    
    renderWithAuthProvider(<LoginPage />);
    
    const googleButton = screen.getByRole('button', { name: /continuar con google/i });
    // Check if loader is present in Google button, and button is disabled
    // The loader is identified by its animate-spin class
    expect(googleButton.querySelector('.animate-spin')).toBeInTheDocument();
    expect(googleButton).toBeDisabled();

    // The regular sign-in button should also be disabled if the form is submitting,
    // but here we're testing the Google button loading state.
    // Let's assume form submitting state for regular login is independent.
    // For this test, the main login button might not be disabled just because Google is loading.
    // We'll simulate form submission for that one.
    
    // Let's reset loading to false for next tests
    mockAuthLoading = false; 
  });


  it('redirects to /dashboard if user is already authenticated', async () => {
    mockAuthUser = { uid: '123', email: 'test@example.com' };
    mockAuthLoading = false;
    
    renderWithAuthProvider(<LoginPage />);
    
    // The redirection happens in a useEffect, so we need to wait for it.
    // The component itself might render a loader before redirection.
    await waitFor(() => {
      expect(mockRouterPush).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('shows a loader if user is authenticated but auth is still loading', () => {
    mockAuthUser = { uid: '123', email: 'test@example.com' };
    mockAuthLoading = true;
    renderWithAuthProvider(<LoginPage />);
    expect(screen.getByRole('progressbar', {hidden: true})).toBeInTheDocument(); // Assuming Loader2 has role progressbar or similar
  });


  it('submits email/password form (currently alerts)', () => {
    window.alert = jest.fn(); // Mock window.alert
    renderWithAuthProvider(<LoginPage />);
    
    fireEvent.change(screen.getByLabelText(/dirección de correo electrónico/i), { target: { value: 'test@example.com' } });
    fireEvent.change(screen.getByLabelText(/contraseña/i), { target: { value: 'password123' } });
    
    const loginButton = screen.getByRole('button', { name: /iniciar sesión/i });
    fireEvent.click(loginButton);
    
    expect(window.alert).toHaveBeenCalledWith("El inicio de sesión con correo y contraseña aún no está implementado.");
  });

});

    