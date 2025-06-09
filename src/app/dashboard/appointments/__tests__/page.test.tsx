
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import AppointmentsPage from '../page';
import { useAuth } from '@/contexts/AuthContext';
import * as appointmentActions from '@/app/actions/appointmentActions';
import type { AppointmentClient } from '@/types/firestore';
import type { User } from 'firebase/auth';
import { format, addDays } from 'date-fns'; // Added addDays for testing date changes
import { es } from 'date-fns/locale';
import React from 'react';

// Mock useAuth
jest.mock('@/contexts/AuthContext');
const mockUseAuth = useAuth as jest.Mock;

// Mock appointmentActions
jest.mock('@/app/actions/appointmentActions');
const mockGetAppointmentsByDayAction = appointmentActions.getAppointmentsByDayAction as jest.Mock;

// Mock Next.js Link component
jest.mock('next/link', () => {
  return ({ children, href }: { children: React.ReactNode, href: string }) => {
    return <a href={href}>{children}</a>;
  };
});
// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/dashboard/appointments',
}));

// Mock ShadCN Calendar to simplify testing date selection
jest.mock('@/components/ui/calendar', () => ({
  Calendar: ({ selected, onSelect, disabled }: { selected: Date | undefined, onSelect: (date: Date | undefined) => void, disabled: (date: Date) => boolean }) => (
    <input
      type="date"
      data-testid="mock-calendar"
      value={selected ? format(selected, 'yyyy-MM-dd') : ''}
      onChange={(e) => {
        const newDate = e.target.value ? new Date(e.target.value + 'T00:00:00') : undefined; // Ensure date is parsed as local
        if (newDate && !disabled(newDate)) {
            onSelect(newDate);
        } else if (!newDate) {
            onSelect(undefined);
        }
      }}
    />
  ),
}));


describe('AppointmentsPage', () => {
  const mockUser = { uid: 'test-user-appt-123' } as User;
  const today = new Date();
  const todayFormatted = format(today, 'yyyy-MM-dd');
  const tomorrow = addDays(today,1);
  const tomorrowFormatted = format(tomorrow, 'yyyy-MM-dd');


  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({ user: mockUser, loading: false });
    // Default mock for action to avoid console errors if not specifically set by a test
    // Simulates an initial load for today's date
    mockGetAppointmentsByDayAction.mockImplementation(async (dateString) => {
      if (dateString === todayFormatted) {
        return { success: true, appointments: [] }; // Default to no appointments for today
      }
      return { success: true, appointments: [] }; // Default for other dates
    });
  });

  it('renders loading state when fetching appointments after date change', async () => {
    render(<AppointmentsPage />);
    // Wait for initial load to complete (if any for default date)
    await waitFor(() => expect(mockGetAppointmentsByDayAction).toHaveBeenCalledWith(todayFormatted, mockUser.uid));
    
    mockGetAppointmentsByDayAction.mockImplementation(() => new Promise(() => {})); // Make it pending for next call
    
    const calendarInput = screen.getByTestId('mock-calendar');
    fireEvent.change(calendarInput, {target: {value: tomorrowFormatted}}); // Change to tomorrow

    await waitFor(() => {
        expect(screen.getByText(/Cargando citas.../i)).toBeInTheDocument();
    });
  });

  it('renders error state if fetching appointments fails', async () => {
    mockGetAppointmentsByDayAction.mockResolvedValue({ success: false, error: 'Failed to fetch appointments' });
    render(<AppointmentsPage />);
    
    const calendarInput = screen.getByTestId('mock-calendar');
    // Change date to trigger fetch (useEffect depends on selectedDate)
    fireEvent.change(calendarInput, {target: {value: tomorrowFormatted}});

    await waitFor(() => {
      expect(screen.getByText(/Failed to fetch appointments/i)).toBeInTheDocument();
    });
  });

  it('renders "no appointments" message if list is empty for the selected day', async () => {
    mockGetAppointmentsByDayAction.mockResolvedValue({ success: true, appointments: [] });
    render(<AppointmentsPage />);

    const calendarInput = screen.getByTestId('mock-calendar');
    fireEvent.change(calendarInput, {target: {value: tomorrowFormatted}}); // Trigger fetch for a different day

    await waitFor(() => {
      // Ensure the action was called for the new date
      expect(mockGetAppointmentsByDayAction).toHaveBeenCalledWith(tomorrowFormatted, mockUser.uid);
      expect(screen.getByText(/No hay citas programadas para este día./i)).toBeInTheDocument();
    });
  });

  it('renders appointments list for the selected day', async () => {
    const selectedDateForTest = tomorrow;
    const selectedDateFormatted = tomorrowFormatted;

    const mockAppointments: AppointmentClient[] = [
      { id: 'apt1', patientName: 'John Doe', service: 'Checkup', startDateTime: `${selectedDateFormatted}T10:00:00.000Z`, endDateTime: `${selectedDateFormatted}T10:30:00.000Z`, status: 'scheduled', clinicId: 'c1', patientId: 'p1', createdBy: 'u1', createdAt: '', updatedAt: '' },
      { id: 'apt2', patientName: 'Jane Roe', service: 'Cleaning', startDateTime: `${selectedDateFormatted}T11:00:00.000Z`, endDateTime: `${selectedDateFormatted}T11:45:00.000Z`, status: 'confirmed', clinicId: 'c1', patientId: 'p2', createdBy: 'u1', createdAt: '', updatedAt: '' },
    ];
    mockGetAppointmentsByDayAction.mockResolvedValue({ success: true, appointments: mockAppointments });
    
    render(<AppointmentsPage />);

    const calendarInput = screen.getByTestId('mock-calendar');
    fireEvent.change(calendarInput, {target: {value: selectedDateFormatted}});

    await waitFor(() => {
      expect(screen.getByText('John Doe')).toBeInTheDocument();
      expect(screen.getByText('Checkup')).toBeInTheDocument();
      // Assuming formatTime in component is `format(new Date(isoString), 'HH:mm', { locale: es })`
      // new Date('2024-08-01T10:00:00.000Z') will be converted to local time. For testing, use consistent formatting.
      // Let's simulate what formatTime would output based on the Z at the end (UTC)
      // If local timezone is UTC+0 for testing env:
      expect(screen.getByText('10:00 - 10:30')).toBeInTheDocument(); 
      expect(screen.getByText('Jane Roe')).toBeInTheDocument();
      expect(screen.getByText('Cleaning')).toBeInTheDocument();
      expect(screen.getByText('11:00 - 11:45')).toBeInTheDocument();
    });
    
    const expectedDateTitle = format(selectedDateForTest, 'PPP', { locale: es });
    expect(screen.getByText(new RegExp(`Citas para ${expectedDateTitle.replace('.', '\\.')}`, 'i'))).toBeInTheDocument(); // Escape dot if PPP includes it
  });

  it('shows unauthenticated message if user is not available from useAuth', async () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    render(<AppointmentsPage />);
    await waitFor(() => {
        expect(screen.getByText(/Usuario no autenticado. No se pueden cargar citas./i)).toBeInTheDocument();
    });
    expect(mockGetAppointmentsByDayAction).not.toHaveBeenCalled();
  });

  it('calls getAppointmentsByDayAction with the default date (today) on initial load', async () => {
    render(<AppointmentsPage />);
    await waitFor(() => {
      expect(mockGetAppointmentsByDayAction).toHaveBeenCalledWith(todayFormatted, mockUser.uid);
    });
  });
});

    