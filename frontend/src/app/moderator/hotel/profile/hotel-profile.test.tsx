import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { Schemas } from '@/lib/api/types';

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh }),
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));
vi.mock('@/lib/auth', () => ({ requireRole: vi.fn() }));
vi.mock('@/lib/api/server', () => ({ serverFetch: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ apiFetch: vi.fn() }));

import { ToastProvider } from '@/components/ui/toast';
import { requireRole } from '@/lib/auth';
import { apiFetch } from '@/lib/api/client';
import { ApiError, ErrorCode } from '@/lib/api/errors';
import { serverFetch } from '@/lib/api/server';
import {
  hotelProfilePayload,
  hotelProfileSchema,
  hotelProfileValues,
} from '@/lib/validation/hotel-profile';
import HotelProfilePage from './page';
import { HotelProfileForm } from './hotel-profile-form';

const hotel: Schemas['HotelProfileResponseDto'] = {
  _id: 'hotel',
  name: 'Test Hotel',
  address: 'Test address',
  cityId: 'cairo',
  countryCode: 'EG',
  description: 'Original description',
  photos: [],
  starRating: 3,
  amenities: ['Wi-Fi'],
  checkInTime: '14:00',
  checkOutTime: '12:00',
  cancellationPolicy: { tiers: [] },
  isActive: true,
  ratingSummary: { average: null, count: 0 },
};
const cairo = { _id: 'cairo', name: 'Cairo', countryCode: 'EG' };
const paris = { _id: 'paris', name: 'Paris', countryCode: 'FR' };
const cities = [cairo, paris];

function form(profile = hotel) {
  return (
    <ToastProvider>
      <HotelProfileForm hotel={profile} cities={cities} />
    </ToastProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireRole).mockResolvedValue({
    _id: 'moderator',
    name: 'Moderator',
    email: 'mod@example.com',
    role: 'hotel_moderator',
    status: 'active',
    preferredCurrency: 'USD',
    mustChangePassword: false,
    moderatorOf: { providerType: 'hotel', providerId: 'hotel' },
  });
  vi.mocked(serverFetch).mockImplementation(async (path) => {
    if (path === '/hotels/hotel') return hotel;
    return { items: [cairo], total: 1, totalPages: 1, page: 1, limit: 50 };
  });
});

describe('hotel profile (FE-34)', () => {
  it('loads the assigned hotel and all city pages, with the correct navigation item active', async () => {
    vi.mocked(serverFetch).mockImplementation(async (path) => {
      if (path === '/hotels/hotel') return hotel;
      return {
        items: path.includes('page=2') ? [paris] : [cairo],
        total: 51,
        totalPages: 2,
        page: path.includes('page=2') ? 2 : 1,
        limit: 50,
      };
    });
    const { container } = render(
      <ToastProvider>{await HotelProfilePage()}</ToastProvider>,
    );
    expect(requireRole).toHaveBeenCalledWith('hotel_moderator');
    expect(serverFetch).toHaveBeenCalledWith('/cities?page=2&limit=50');
    expect(
      screen.getByRole('option', { name: 'Paris (FR)' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Hotel profile' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('uses not found for a missing assigned hotel and propagates other backend failures', async () => {
    vi.mocked(serverFetch).mockRejectedValueOnce(
      new ApiError({
        statusCode: 404,
        code: ErrorCode.NotFound,
        message: 'Not found',
      }),
    );
    await expect(HotelProfilePage()).rejects.toThrow('NOT_FOUND');
    const unavailable = new Error('API unavailable');
    vi.mocked(serverFetch).mockRejectedValueOnce(unavailable);
    await expect(HotelProfilePage()).rejects.toBe(unavailable);
  });

  it('saves typed profile fields, derives country from city and shows success', async () => {
    const user = userEvent.setup();
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ...hotel,
      cityId: 'paris',
      countryCode: 'FR',
      description: 'New description',
    });
    render(form());
    await user.clear(screen.getByLabelText('Description'));
    await user.type(screen.getByLabelText('Description'), 'New description');
    await user.selectOptions(screen.getByLabelText('City'), 'paris');
    expect(screen.getByLabelText('Country code')).toHaveValue('FR');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/hotels/hotel', {
        method: 'PATCH',
        json: {
          name: hotel.name,
          address: hotel.address,
          cityId: 'paris',
          description: 'New description',
          starRating: 3,
          amenities: ['Wi-Fi'],
        },
      }),
    );
    expect(await screen.findByText('Hotel profile saved')).toBeInTheDocument();
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('keeps unsaved details when a photo refresh provides new props', async () => {
    const user = userEvent.setup();
    const { rerender } = render(form());
    await user.clear(screen.getByLabelText('Description'));
    await user.type(screen.getByLabelText('Description'), 'Unsaved edits');
    rerender(
      form({
        ...hotel,
        photos: [{ _id: 'photo', key: 'photo.png', url: '/uploads/photo.png' }],
      }),
    );
    expect(screen.getByLabelText('Description')).toHaveValue('Unsaved edits');
    expect(
      screen.getByRole('img', { name: 'Hotel photo 1' }),
    ).toBeInTheDocument();
  });

  it('maps backend validation inline without losing edits, then allows a retry', async () => {
    const user = userEvent.setup();
    vi.mocked(apiFetch)
      .mockRejectedValueOnce(
        new ApiError({
          statusCode: 400,
          code: ErrorCode.ValidationFailed,
          message: 'Check the profile fields',
          details: [
            { field: 'name', message: 'Please choose another hotel name' },
          ],
        }),
      )
      .mockResolvedValueOnce({ ...hotel, description: 'Keep my description' });
    render(form());
    await user.clear(screen.getByLabelText('Description'));
    await user.type(
      screen.getByLabelText('Description'),
      'Keep my description',
    );
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(
      await screen.findByText('Please choose another hotel name'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Hotel name')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByLabelText('Description')).toHaveValue(
      'Keep my description',
    );
    expect(refresh).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Hotel profile saved')).toBeInTheDocument();
  });

  it('prevents an empty name and disables duplicate saves while pending', async () => {
    const user = userEvent.setup();
    let finish!: (hotel: Schemas['HotelProfileResponseDto']) => void;
    vi.mocked(apiFetch).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    render(form());
    await user.clear(screen.getByLabelText('Hotel name'));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(
      await screen.findByText('Enter the hotel name.'),
    ).toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Hotel name'), 'Updated Hotel');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Save changes' }),
      ).toBeDisabled(),
    );
    finish({ ...hotel, name: 'Updated Hotel' });
    expect(await screen.findByText('Hotel profile saved')).toBeInTheDocument();
  });

  it('validates DTO boundaries and never sends country or policy fields', () => {
    const values = hotelProfileValues(hotel);
    expect(
      hotelProfileSchema.safeParse({
        ...values,
        name: 'x'.repeat(150),
        address: 'x'.repeat(300),
        description: 'x'.repeat(5000),
        amenities: 'x'.repeat(50),
      }).success,
    ).toBe(true);
    for (const invalid of [
      { name: 'x'.repeat(151) },
      { address: 'x'.repeat(301) },
      { description: 'x'.repeat(5001) },
      { amenities: 'x'.repeat(51) },
      { amenities: ' Pool \nPool' },
      { starRating: '0' },
      { starRating: '6' },
    ]) {
      expect(
        hotelProfileSchema.safeParse({ ...values, ...invalid }).success,
      ).toBe(false);
    }
    expect(
      hotelProfilePayload({
        ...values,
        amenities: ' Pool \n\nWi-Fi',
        starRating: '',
      }),
    ).toEqual({
      name: hotel.name,
      address: hotel.address,
      cityId: hotel.cityId,
      description: hotel.description,
      amenities: ['Pool', 'Wi-Fi'],
    });
  });
});
