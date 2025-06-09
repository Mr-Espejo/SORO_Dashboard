
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import PatientsPage from '../page';
import { useAuth } from '@/contexts/AuthContext';
import * as patientActions from '@/app/actions/patientActions';
import type { PatientClient } from '@/types/firestore';
import type { User } from 'firebase/auth';
import React from 'react';

// Mock useAuth
jest.mock('@/contexts/AuthContext');
const mockUseAuth = useAuth as jest.Mock;

// Mock patientActions
jest.mock('@/app/actions/patientActions');
const mockGetPatientsAction = patientActions.getPatientsAction as jest.Mock;

// Mock Next.js Link component for testing
jest.mock('next/link', () => {
  return ({ children, href }: { children: React.ReactNode, href: string }) => {
    return <a href={href}>{children}</a>;
  };
});
// Mock Next.js navigation (if any navigation is triggered, e.g., Link to /new)
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/dashboard/patients',
  // Link is already mocked above if needed via jest.mock('next/link')
}));


describe('PatientsPage', () => {
  const mockUser = { uid: 'test-user-123' } as User;

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({ user: mockUser, loading: false });
     // Default mock for action to avoid console errors if not specifically set by a test
    mockGetPatientsAction.mockResolvedValue({ success: true, patients: [] });
  });

  it('renders loading state initially', async () => {
    // Override default mock for this specific test
    mockGetPatientsAction.mockImplementation(() => new Promise(() => {})); // Simulate pending promise
    render(<PatientsPage />);
    expect(screen.getByText(/Cargando pacientes.../i)).toBeInTheDocument();
    expect(screen.getByRole('progressbar',{hidden: true})).toBeInTheDocument(); // Loader2
  });

  it('renders error state if fetching patients fails', async () => {
    mockGetPatientsAction.mockResolvedValue({ success: false, error: 'Failed to fetch patients' });
    render(<PatientsPage />);
    await waitFor(() => {
      expect(screen.getByText(/Failed to fetch patients/i)).toBeInTheDocument();
    });
  });

  it('renders "no patients" message if list is empty', async () => {
    mockGetPatientsAction.mockResolvedValue({ success: true, patients: [] });
    render(<PatientsPage />);
    await waitFor(() => {
      // Check for the specific message when search term is empty
      expect(screen.getByText(/No se encontraron pacientes. Añada su primer paciente para comenzar./i)).toBeInTheDocument();
    });
  });

  it('renders "no patients" message with search term if list is empty after filtering', async () => {
    mockGetPatientsAction.mockResolvedValue({ success: true, patients: [] });
    render(<PatientsPage />);
    
    const searchInput = screen.getByPlaceholderText(/Buscar pacientes.../i);
    fireEvent.change(searchInput, { target: { value: 'NonExistent' } });

    await waitFor(() => {
      expect(screen.getByText(/No se encontraron pacientes que coincidan con "NonExistent"./i)).toBeInTheDocument();
    });
  });

  it('renders patients list if data is fetched successfully', async () => {
    const mockPatients: PatientClient[] = [
      { id: 'p1', firstName: 'Alice', lastName: 'Smith', dateOfBirth: '1990-01-01', contact: { email: 'alice@email.com', phone: '111' }, clinicId: 'c1', createdBy: 'u1', createdAt: '2023-01-01T00:00:00Z', updatedAt: '2023-01-01T00:00:00Z' },
      { id: 'p2', firstName: 'Bob', lastName: 'Johnson', dateOfBirth: '1985-05-15', contact: { email: 'bob@email.com', phone: '222' }, clinicId: 'c1', createdBy: 'u1', createdAt: '2023-01-01T00:00:00Z', updatedAt: '2023-01-01T00:00:00Z' },
    ];
    mockGetPatientsAction.mockResolvedValue({ success: true, patients: mockPatients });
    render(<PatientsPage />);

    await waitFor(() => {
      expect(screen.getByText('Alice Smith')).toBeInTheDocument();
      expect(screen.getByText('1990-01-01')).toBeInTheDocument();
      expect(screen.getByText('alice@email.com')).toBeInTheDocument();
      expect(screen.getByText('111')).toBeInTheDocument();
      expect(screen.getByText('Bob Johnson')).toBeInTheDocument();
      expect(screen.getByText('1985-05-15')).toBeInTheDocument();
      expect(screen.getByText('bob@email.com')).toBeInTheDocument();
      expect(screen.getByText('222')).toBeInTheDocument();
    });
  });

  it('filters patients based on search term', async () => {
    const mockPatients: PatientClient[] = [
      { id: 'p1', firstName: 'Alice', lastName: 'Smith', dateOfBirth: '1990-01-01', contact: { email: 'alice@email.com' }, clinicId: 'c1', createdBy: 'u1', createdAt: '', updatedAt: '' },
      { id: 'p2', firstName: 'Bob', lastName: 'Johnson', dateOfBirth: '1985-05-15', contact: { email: 'bob@email.com' }, clinicId: 'c1', createdBy: 'u1', createdAt: '', updatedAt: '' },
    ];
    mockGetPatientsAction.mockResolvedValue({ success: true, patients: mockPatients });
    render(<PatientsPage />);

    await waitFor(() => expect(screen.getByText('Alice Smith')).toBeInTheDocument());

    const searchInput = screen.getByPlaceholderText(/Buscar pacientes.../i);
    fireEvent.change(searchInput, { target: { value: 'Alice' } });

    expect(screen.getByText('Alice Smith')).toBeInTheDocument();
    expect(screen.queryByText('Bob Johnson')).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'bob@email.com' } });
    expect(screen.queryByText('Alice Smith')).not.toBeInTheDocument();
    expect(screen.getByText('Bob Johnson')).toBeInTheDocument();
  });
  
  it('shows unauthenticated message if user is not available from useAuth', async () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    // No need to mock getPatientsAction here as it shouldn't be called if user is null
    render(<PatientsPage />);
    await waitFor(() => {
        expect(screen.getByText(/Usuario no autenticado. No se pueden cargar pacientes./i)).toBeInTheDocument();
    });
    // Ensure no network call is made
    expect(mockGetPatientsAction).not.toHaveBeenCalled();
  });

  it('disables search input when loading or error', async () => {
    mockGetPatientsAction.mockImplementation(() => new Promise(() => {})); // Loading
    render(<PatientsPage />);
    let searchInput = screen.getByPlaceholderText(/Buscar pacientes.../i);
    expect(searchInput).toBeDisabled();

    mockGetPatientsAction.mockResolvedValue({ success: false, error: 'Fetch error' }); // Error
    render(<PatientsPage />); // Re-render or use rerender from RTL
    await waitFor(() => {
        searchInput = screen.getByPlaceholderText(/Buscar pacientes.../i);
        expect(searchInput).toBeDisabled();
    });
  });
});

    