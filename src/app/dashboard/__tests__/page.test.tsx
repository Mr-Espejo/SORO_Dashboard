
import { render, screen, waitFor } from '@testing-library/react';
import DashboardPage from '../page';
import { useAuth } from '@/contexts/AuthContext';
import * as patientActions from '@/app/actions/patientActions';
import * as appointmentActions from '@/app/actions/appointmentActions';
import type { User } from 'firebase/auth';
import React from 'react';

// Mock useAuth
jest.mock('@/contexts/AuthContext');
const mockUseAuth = useAuth as jest.Mock;

// Mock actions
jest.mock('@/app/actions/patientActions');
const mockGetPatientsAction = patientActions.getPatientsAction as jest.Mock;
jest.mock('@/app/actions/appointmentActions');
const mockGetUpcomingAppointmentsCountAction = appointmentActions.getUpcomingAppointmentsCountAction as jest.Mock;

// Mock Next.js Link component
jest.mock('next/link', () => {
  return ({ children, href }: { children: React.ReactNode, href: string }) => {
    return <a href={href}>{children}</a>;
  };
});
// Mock Next.js navigation
jest.mock('next/navigation', () => ({
    useRouter: () => ({ push: jest.fn() }),
    usePathname: () => '/dashboard',
}));


describe('DashboardPage', () => {
  const mockUser = { uid: 'test-dashboard-user-123' } as User;

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({ user: mockUser, loading: false });
    // Default successful mocks
    mockGetPatientsAction.mockResolvedValue({ success: true, patients: [{id: '1', firstName: 'P', lastName: '1', dateOfBirth: '2000-01-01', clinicId: 'c1', createdBy: 'u1', createdAt: '', updatedAt: ''}, {id: '2', firstName: 'P', lastName: '2', dateOfBirth: '2000-01-01', clinicId: 'c1', createdBy: 'u1', createdAt: '', updatedAt: ''}] }); // 2 patients
    mockGetUpcomingAppointmentsCountAction.mockResolvedValue({ success: true, count: 5 });
  });

  it('renders loading state for stats if actions are slow', async () => {
    mockGetPatientsAction.mockImplementation(() => new Promise(() => {})); // Pending
    mockGetUpcomingAppointmentsCountAction.mockImplementation(() => new Promise(() => {})); // Pending
    render(<DashboardPage />);
    
    // Check for loaders (Loader2 component has role 'progressbar')
    // The DashboardPage has 4 stat cards, 2 fetch data, 2 are placeholders.
    // We expect at least 2 loaders for the fetching stats.
    await waitFor(() => {
        const loaders = screen.getAllByRole('progressbar', {hidden: true});
        expect(loaders.length).toBeGreaterThanOrEqual(2); 
    });
  });

  it('renders error alert if fetching patient count fails', async () => {
    mockGetPatientsAction.mockResolvedValue({ success: false, error: 'Patient fetch error' });
    // Upcoming appointments still succeeds
    mockGetUpcomingAppointmentsCountAction.mockResolvedValue({ success: true, count: 5 }); 
    render(<DashboardPage />);

    await waitFor(() => {
      expect(screen.getByText(/Error al Cargar Datos del Panel/i)).toBeInTheDocument();
      expect(screen.getByText(/Pacientes: Patient fetch error/i)).toBeInTheDocument();
    });
     // Check that appointments count still loads (e.g., 5)
    expect(screen.getByText('5')).toBeInTheDocument(); 
  });

  it('renders error alert if fetching appointments count fails', async () => {
     // Patients succeed
    mockGetPatientsAction.mockResolvedValue({ success: true, patients: [{id:'1', firstName: 'P', lastName: '1', dateOfBirth: '2000-01-01', clinicId: 'c1', createdBy: 'u1', createdAt: '', updatedAt: ''}] });
    mockGetUpcomingAppointmentsCountAction.mockResolvedValue({ success: false, error: 'Appointment count error' });
    render(<DashboardPage />);

    await waitFor(() => {
      expect(screen.getByText(/Error al Cargar Datos del Panel/i)).toBeInTheDocument();
      expect(screen.getByText(/Citas: Appointment count error/i)).toBeInTheDocument();
    });
    // Check that patient count still loads
    expect(screen.getByText('1')).toBeInTheDocument(); 
  });
  

  it('renders patient and appointment counts successfully', async () => {
    const mockPatientsData = [{id:'1', firstName: 'P', lastName: '1', dateOfBirth: '2000-01-01', clinicId: 'c1', createdBy: 'u1', createdAt: '', updatedAt: ''}, {id:'2', firstName: 'P', lastName: '2', dateOfBirth: '2000-01-01', clinicId: 'c1', createdBy: 'u1', createdAt: '', updatedAt: ''}, {id:'3', firstName: 'P', lastName: '3', dateOfBirth: '2000-01-01', clinicId: 'c1', createdBy: 'u1', createdAt: '', updatedAt: ''}]; // 3 patients
    const mockAppointmentCount = 7;
    mockGetPatientsAction.mockResolvedValue({ success: true, patients: mockPatientsData });
    mockGetUpcomingAppointmentsCountAction.mockResolvedValue({ success: true, count: mockAppointmentCount });
    render(<DashboardPage />);

    await waitFor(() => {
      expect(screen.getByText('Citas Próximas')).toBeInTheDocument();
      expect(screen.getByText(mockAppointmentCount.toString())).toBeInTheDocument();
      expect(screen.getByText('Pacientes Activos')).toBeInTheDocument();
      expect(screen.getByText(mockPatientsData.length.toString())).toBeInTheDocument();
    });
    // Ensure placeholder stats are also rendered
    expect(screen.getByText('Mensajes Nuevos (Bot)')).toBeInTheDocument();
    expect(screen.getAllByText('0').length).toBeGreaterThanOrEqual(2); // For the two placeholder stats

    expect(screen.queryByText(/Error al Cargar Datos del Panel/i)).not.toBeInTheDocument();
  });

  it('shows unauthenticated message and defaults stats to 0 or error if user is not available', async () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    render(<DashboardPage />);
    await waitFor(() => {
        expect(screen.getByText(/Usuario no autenticado./i)).toBeInTheDocument();
    });
    // Stats should reflect that actions weren't called or returned default/error.
    // The component sets patientCount and upcomingAppointmentsCount to 0 in the error case.
    // And the placeholder stats are also 0.
    const statElements = screen.getAllByText('0'); // Check for "0" in general
    expect(statElements.length).toBeGreaterThanOrEqual(4); // For all 4 stat cards (2 placeholders, 2 fetched)
    expect(mockGetPatientsAction).not.toHaveBeenCalled();
    expect(mockGetUpcomingAppointmentsCountAction).not.toHaveBeenCalled();
  });

  it('defaults stats to 0 and shows error if actions fail to return data', async () => {
    mockGetPatientsAction.mockResolvedValue({ success: false, error: 'Patient error, no patients list' });
    mockGetUpcomingAppointmentsCountAction.mockResolvedValue({ success: false, error: 'Appointment error, no count' });
    render(<DashboardPage />);

    await waitFor(() => {
        expect(screen.getByText(/Error al Cargar Datos del Panel/i)).toBeInTheDocument();
        expect(screen.getByText(/Pacientes: Patient error, no patients list/i)).toBeInTheDocument();
        expect(screen.getByText(/Citas: Appointment error, no count/i)).toBeInTheDocument();
        
        // The page component sets state to 0 for counts on error
        const patientStatValue = screen.getByText('Pacientes Activos').parentElement?.nextElementSibling?.querySelector('.text-3xl');
        expect(patientStatValue?.textContent).toBe('0');

        const appointmentStatValue = screen.getByText('Citas Próximas').parentElement?.nextElementSibling?.querySelector('.text-3xl');
        expect(appointmentStatValue?.textContent).toBe('0');
    });
  });
});

    