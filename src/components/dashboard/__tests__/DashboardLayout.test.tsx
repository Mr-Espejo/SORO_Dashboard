
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DashboardLayout } from '../DashboardLayout'; // Adjust path as necessary
import { useAuth } from '@/contexts/AuthContext'; // Adjust path
import { SidebarProvider } from '@/components/ui/sidebar'; // Adjust path
import type { User } from 'firebase/auth';
import type { ReactNode } from 'react';

// Mock useAuth hook
const mockLogout = jest.fn();
const mockRouterPush = jest.fn();
let mockAuthUser: User | null = null;
let mockAuthLoading = false;

jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: mockAuthUser,
    loading: mockAuthLoading,
    logout: mockLogout,
    signInWithGoogle: jest.fn(),
  }),
}));

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockRouterPush,
  }),
  usePathname: () => '/dashboard', // Mock current path
}));

// Mock useIsMobile (assuming it's used by Sidebar or its children)
jest.mock('@/hooks/use-mobile', () => ({
  useIsMobile: jest.fn(() => false), // Default to not mobile
}));


const MockChildren = () => <div data-testid="mock-children">Dashboard Content</div>;

const renderWithProviders = (ui: ReactNode) => {
  return render(
    <SidebarProvider defaultOpen={false}> {/* Control open state for simpler tests */}
      {ui}
    </SidebarProvider>
  );
};

describe('DashboardLayout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthUser = null;
    mockAuthLoading = false;
    (jest.requireMock('@/hooks/use-mobile').useIsMobile as jest.Mock).mockReturnValue(false); // Reset mobile state
  });

  it('shows loader when auth is loading', () => {
    mockAuthLoading = true;
    renderWithProviders(<DashboardLayout><MockChildren /></DashboardLayout>);
    expect(screen.getByRole('progressbar', {hidden: true})).toBeInTheDocument(); // Assuming Loader2 has this role
    expect(screen.queryByTestId('mock-children')).not.toBeInTheDocument();
  });

  it('redirects to /login if user is not authenticated and not loading', async () => {
    mockAuthUser = null;
    mockAuthLoading = false;
    renderWithProviders(<DashboardLayout><MockChildren /></DashboardLayout>);
    
    // Redirection happens in useEffect
    await waitFor(() => {
      expect(mockRouterPush).toHaveBeenCalledWith('/login');
    });
    expect(screen.queryByTestId('mock-children')).not.toBeInTheDocument();
  });

  it('renders children, user info, and logout button if user is authenticated', () => {
    mockAuthUser = { 
      uid: 'test-user-id', 
      email: 'test@example.com', 
      displayName: 'Test User',
      photoURL: 'http://placehold.co/40x40.png' 
    } as User;
    mockAuthLoading = false;

    renderWithProviders(<DashboardLayout><MockChildren /></DashboardLayout>);

    expect(screen.getByTestId('mock-children')).toBeInTheDocument();
    expect(screen.getByText('Test User')).toBeInTheDocument();
    expect(screen.getByText('test@example.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cerrar sesión/i })).toBeInTheDocument();
    const avatarImage = screen.getByAltText('User Avatar') as HTMLImageElement;
    expect(avatarImage.src).toContain('http://placehold.co/40x40.png');
  });
  
  it('displays fallback avatar if user has no photoURL', () => {
    mockAuthUser = { 
      uid: 'test-user-id', 
      email: 'test@example.com', 
      displayName: 'Test User',
      photoURL: null // No photo URL
    } as User;
    mockAuthLoading = false;

    renderWithProviders(<DashboardLayout><MockChildren /></DashboardLayout>);
    
    // Check for AvatarFallback content. ShadCN uses the first two letters of display name or email.
    expect(screen.getByText('TE')).toBeInTheDocument(); // From "Test User"
  });


  it('calls logout when logout button is clicked', () => {
    mockAuthUser = { uid: 'test-user-id', email: 'test@example.com', displayName: 'Test User' } as User;
    mockAuthLoading = false;

    renderWithProviders(<DashboardLayout><MockChildren /></DashboardLayout>);
    
    const logoutButton = screen.getByRole('button', { name: /cerrar sesión/i });
    fireEvent.click(logoutButton);
    
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  it('renders correctly on mobile (sidebar trigger visible)', () => {
    (jest.requireMock('@/hooks/use-mobile').useIsMobile as jest.Mock).mockReturnValue(true);
    mockAuthUser = { uid: 'test-user-id' } as User; // Simplified user for this test
    mockAuthLoading = false;

    renderWithProviders(<DashboardLayout><MockChildren /></DashboardLayout>);

    // On mobile, the main sidebar might be hidden by Sheet, but the trigger in the header should be there
    // The trigger is <SidebarTrigger className="md:hidden mr-2" />
    // It contains a PanelLeft icon. We can look for the button that toggles the sidebar.
    // Since SidebarTrigger is a button with "Toggle Sidebar" sr-only text
    const sidebarTriggerButton = screen.getByRole('button', { name: 'Toggle Sidebar' });
    expect(sidebarTriggerButton).toBeInTheDocument();
    // The class "md:hidden" means it's visible on mobile.
    // We might need a more robust way to check visibility if styles are complex.
    // For now, its presence when isMobile is true is a good indicator.
  });

  it('displays the correct page title based on navigation', () => {
    mockAuthUser = { uid: 'test-user-id' } as User;
    mockAuthLoading = false;
    (usePathname as jest.Mock).mockReturnValue('/dashboard/appointments');

    renderWithProviders(<DashboardLayout><MockChildren /></DashboardLayout>);
    expect(screen.getByRole('heading', { name: 'Citas' })).toBeInTheDocument();

    (usePathname as jest.Mock).mockReturnValue('/dashboard/settings');
    renderWithProviders(<DashboardLayout><MockChildren /></DashboardLayout>); // Re-render or update props
    // Need to re-render to pick up new pathname or have a way to update it
    // For simplicity in this test, we'll assume a re-render by calling it again.
    // In a real scenario with routing, the component would re-render.
    // Let's clear screen before re-rendering for this specific check.
    const { rerender } = renderWithProviders(<DashboardLayout><MockChildren /></DashboardLayout>);
    (usePathname as jest.Mock).mockReturnValue('/dashboard/settings');
    rerender(
        <SidebarProvider defaultOpen={false}>
            <DashboardLayout><MockChildren /></DashboardLayout>
        </SidebarProvider>
    );
    expect(screen.getByRole('heading', { name: 'Configuración' })).toBeInTheDocument();
  });

});

    