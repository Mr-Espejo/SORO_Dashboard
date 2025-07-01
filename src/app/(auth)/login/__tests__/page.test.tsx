
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LoginPage from '../page';
import type { ReactNode } from 'react';

// Mock useAuth hook
const mockSignInWithGoogle = jest.fn();
const mockRouterPush = jest.fn();
let mockAuthUser: any = null;
let mockAuthLoading = false;

jest.mock('@/contexts/AuthContext', () => ({
  ...jest.requireActual('@/contexts/AuthContext'),
  useAuth: () => ({
    user: mockAuthUser,
    loading: mockAuthLoading,
    signInWithGoogle: mockSignInWithGoogle,
    logout: jest.fn(),
  }),
}));

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockRouterPush,
  }),
  usePathname: () => '/login',
}));

// Mock useToast
const mockToast = jest.fn();
jest.mock('@/hooks/use-toast', () => ({
  useToast: () => ({
    toast: mockToast,
  }),
}));

const renderWithAuthProvider = (ui: ReactNode) => {
  return render(<>{ui}</>); 
};

describe('LoginPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthUser = null;
    mockAuthLoading = false;
  });

  it('renders Google sign-in button', () => {
    renderWithAuthProvider(<LoginPage />);
    expect(screen.getByRole('button', { name: /continuar con google/i })).toBeInTheDocument();
    expect(screen.getByText(/Usa tu cuenta de Google para acceder/i)).toBeInTheDocument();
  });

  it('calls signInWithGoogle when Google button is clicked', () => {
    renderWithAuthProvider(<LoginPage />);
    const googleButton = screen.getByRole('button', { name: /continuar con google/i });
    fireEvent.click(googleButton);
    expect(mockSignInWithGoogle).toHaveBeenCalledTimes(1);
  });

  it('disables button and shows loader when auth is loading', async () => {
    mockAuthLoading = true;
    renderWithAuthProvider(<LoginPage />);
    
    // In the loading state, the main component returns a full-page loader,
    // but if the card *were* to render, the button would be disabled.
    // This test now checks for the full-page loader instead.
    expect(screen.getByRole('progressbar', { hidden: true })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /continuar con google/i })).not.toBeInTheDocument();
  });


  it('redirects to /dashboard if user is already authenticated', async () => {
    mockAuthUser = { uid: '123', email: 'test@example.com' };
    mockAuthLoading = false;
    
    renderWithAuthProvider(<LoginPage />);
    
    await waitFor(() => {
      expect(mockRouterPush).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('shows a full page loader if auth is loading and user is not yet defined', () => {
    mockAuthUser = null;
    mockAuthLoading = true;
    renderWithAuthProvider(<LoginPage />);
    expect(screen.getByRole('progressbar', { hidden: true })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /continuar con google/i })).not.toBeInTheDocument();
  });
});
