import type { APIRequestContext } from '@playwright/test';
import type { Me, Schemas } from '../../src/lib/api/types';
import { landingFor } from '../../src/lib/routes';
import { authFile } from '../support/accounts';
import { TestApi } from '../support/api';
import { checkPage } from '../support/checks';
import { expect, test } from '../support/fixtures';

async function createConfirmedArrival(
  api: TestApi,
  traveler: APIRequestContext,
  hotelId: string,
  dates: { today: string; tomorrow: string; weekEnd: string },
) {
  const room = await api.createRoom(hotelId, {
    name: `dashboard-${crypto.randomUUID()}`,
    type: 'Double',
    beds: 1,
    maxOccupancy: 2,
    pricePerNightMinor: 10000,
  });
  await api.setAvailability(hotelId, room._id, [
    { fromDate: dates.today, toDate: dates.weekEnd },
  ]);
  const travelerApi = new TestApi(traveler);
  const hold = await travelerApi.holdHotel({
    hotelId,
    checkInDate: dates.today,
    checkOutDate: dates.tomorrow,
    rooms: [{ roomId: room._id, adults: 1, childAges: [] }],
  });
  const accepted = await traveler.post(
    `/api/bookings/hotel/${hold.reservationId}/accept-policies`,
    { data: { accepted: true } },
  );
  expect(accepted.status(), await accepted.text()).toBe(200);
  const paymentResponse = await traveler.post('/api/payments', {
    data: { bookingType: 'hotel', bookingId: hold.reservationId },
  });
  expect(paymentResponse.status(), await paymentResponse.text()).toBe(201);
  const payment: Schemas['PaymentSessionResponseDto'] =
    await paymentResponse.json();
  expect(payment.clientSecret).toMatch(/^pi_fake_[1-9]\d*_secret$/);
  const intentId = payment.clientSecret.replace(/_secret$/, '');
  await travelerApi.paymentOutcome(intentId, 'succeeded');
  let reference = '';
  await expect
    .poll(async () => {
      const response = await traveler.get(
        `/api/hotel-bookings/${hold.reservationId}`,
      );
      expect(response.status()).toBe(200);
      const reservation: Schemas['HotelReservationDetailResponseDto'] =
        await response.json();
      reference = reservation.reference ?? '';
      return reservation.status;
    })
    .toBe('confirmed');
  return reference;
}

test.describe('hotel moderator dashboard', () => {
  test.use({ role: 'hotel_moderator' });

  test('lands on the dashboard, shows confirmed check-ins and paginates without losing criteria', async ({
    page,
    request,
    api,
    playwright,
  }) => {
    test.setTimeout(60_000);
    const meResponse = await request.get('/api/auth/me');
    expect(meResponse.status()).toBe(200);
    const me: Me = await meResponse.json();
    if (!me.moderatorOf) throw new Error('Expected an assigned hotel');
    const hotelId = me.moderatorOf.providerId;
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86_400_000)
      .toISOString()
      .slice(0, 10);
    const weekEnd = new Date(Date.now() + 6 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const traveler = await playwright.request.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile('user'),
    });
    let reference = '';
    let guestName: string;
    try {
      const guestResponse = await traveler.get('/api/auth/me');
      expect(guestResponse.status()).toBe(200);
      guestName = ((await guestResponse.json()) as Me).name;
      reference = await createConfirmedArrival(api, traveler, hotelId, {
        today,
        tomorrow,
        weekEnd,
      });
    } finally {
      await traveler.dispose();
    }

    await page.goto(landingFor(me.role));
    await expect(
      page.getByRole('heading', { name: 'Hotel dashboard', exact: true }),
    ).toBeVisible();
    const arrivals = page.getByRole('table', {
      name: "Today's check-ins",
      exact: true,
    });
    expect(reference).toMatch(/^HR[A-Z0-9]{6}$/);
    const arrival = arrivals.getByRole('row').filter({ hasText: reference });
    await expect(arrival).toContainText(guestName);
    await expect(arrival).toContainText('Confirmed');
    const availability = page.getByRole('table', {
      name: 'Daily room availability',
    });
    await expect(availability.getByRole('row')).toHaveCount(8);
    await expect(
      page.getByText('Most recent check-in dates first.'),
    ).toBeVisible();

    const hotelResponse = await request.get(`/api/hotels/${hotelId}`);
    expect(hotelResponse.status()).toBe(200);
    const hotel: Schemas['HotelProfileResponseDto'] =
      await hotelResponse.json();
    await expect(
      page.getByRole('link', { name: 'Add photos', exact: true }),
    ).toHaveCount(hotel.photos.length === 0 ? 1 : 0);
    await expect(
      page.getByRole('link', { name: 'Review policies', exact: true }),
    ).toHaveCount(hotel.cancellationPolicy.tiers.length === 0 ? 1 : 0);

    await page.setViewportSize({ width: 375, height: 900 });
    await page.getByRole('button', { name: 'Open hotel menu' }).click();
    const menu = page.getByRole('navigation', { name: 'Hotel management' });
    await expect(
      menu.getByRole('link', { name: 'Dashboard', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(
      menu.getByRole('link', { name: 'Hotel profile' }),
    ).toHaveAttribute('href', '/moderator/hotel/profile');
    await page.getByRole('button', { name: 'Close hotel menu' }).click();
    await expect(menu).toBeHidden();

    const total = page
      .locator('dt')
      .filter({ hasText: /^Today's check-ins$/ })
      .locator('..')
      .locator('dd');
    const initialTotal = Number(await total.innerText());
    const moreTravelers = await playwright.request.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile('user'),
    });
    try {
      for (let index = 0; index < 10; index++) {
        await createConfirmedArrival(api, moreTravelers, hotelId, {
          today,
          tomorrow,
          weekEnd,
        });
      }
    } finally {
      await moreTravelers.dispose();
    }

    await page.goto('/moderator/hotel?departuresPage=1&tag=one&tag=two');
    await expect(total).toHaveText(String(initialTotal + 10));
    await expect(arrivals.getByRole('row')).toHaveCount(11);
    await checkPage(page);
    const pagination = page.getByRole('navigation', {
      name: "Today's check-ins pagination",
    });
    await pagination.getByRole('link', { name: 'Next' }).click();
    await expect(page).toHaveURL(
      '/moderator/hotel?departuresPage=1&tag=one&tag=two&arrivalsPage=2',
    );
    await expect(arrivals.getByRole('row')).toHaveCount(
      1 + Math.min(10, initialTotal),
    );
    await expect(total).toHaveText(String(initialTotal + 10));
    await pagination.getByRole('link', { name: 'Previous' }).click();
    await expect(page).toHaveURL(
      '/moderator/hotel?departuresPage=1&tag=one&tag=two&arrivalsPage=1',
    );
    await expect(arrivals.getByRole('row')).toHaveCount(11);
  });
});

test('guests must log in and other roles cannot open the hotel dashboard', async ({
  playwright,
  request,
  page,
}) => {
  const guest = await request.get('/moderator/hotel', { maxRedirects: 0 });
  expect(guest.status()).toBe(307);
  const login = new URL(guest.headers().location, guest.url());
  expect(login.pathname).toBe('/login');
  expect(login.searchParams.get('next')).toBe('/moderator/hotel');

  for (const role of ['user', 'admin', 'airline_moderator'] as const) {
    const context = await playwright.request.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile(role),
    });
    try {
      const response = await context.get('/moderator/hotel', {
        maxRedirects: 0,
      });
      expect(response.status()).toBe(307);
      expect(
        new URL(response.headers().location, response.url()).pathname,
      ).toBe('/no-access');
      expect(await response.text()).not.toContain('Latest reservations');
    } finally {
      await context.dispose();
    }
  }
  // Login and no-access screens are supplied by their own page tickets.
  await page.goto('/');
});
