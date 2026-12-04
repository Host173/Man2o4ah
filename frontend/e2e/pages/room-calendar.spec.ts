import type { APIRequestContext } from '@playwright/test';
import type { Me, Paginated, Schemas } from '../../src/lib/api/types';
import { authFile } from '../support/accounts';
import { TestApi } from '../support/api';
import { checkPage } from '../support/checks';
import { expect, test } from '../support/fixtures';

const DAY_MS = 86_400_000;
const day = (offset: number) =>
  new Date(Date.now() + offset * DAY_MS).toISOString().slice(0, 10);
const dayLabel = new Intl.DateTimeFormat('en', {
  dateStyle: 'full',
  timeZone: 'UTC',
});

/** A traveler books and pays for one night; returns the reservation reference. */
async function confirmedNight(
  traveler: APIRequestContext,
  api: TestApi,
  hotelId: string,
  roomId: string,
  night: string,
) {
  const travelerApi = new TestApi(traveler);
  const hold = await travelerApi.holdHotel({
    hotelId,
    checkInDate: night,
    checkOutDate: new Date(Date.parse(night) + DAY_MS)
      .toISOString()
      .slice(0, 10),
    rooms: [{ roomId, adults: 1, childAges: [] }],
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
  await api.paymentOutcome(
    payment.clientSecret.replace(/_secret$/, ''),
    'succeeded',
  );
  let reference = '';
  await expect
    .poll(async () => {
      const response = await traveler.get(
        `/api/hotel-bookings/${hold.reservationId}`,
      );
      const reservation: Schemas['HotelReservationDetailResponseDto'] =
        await response.json();
      reference = reservation.reference ?? '';
      return reservation.status;
    })
    .toBe('confirmed');
  return reference;
}

async function findRoomPage(
  request: APIRequestContext,
  hotelId: string,
  roomId: string,
  range: { from: string; to: string },
): Promise<number> {
  for (let page = 1; ; page++) {
    const response = await request.get(
      `/api/hotels/${hotelId}/availability?${new URLSearchParams({ ...range, page: String(page) })}`,
    );
    const rooms: Paginated<Schemas['ModeratorRoomStatusDto']> =
      await response.json();
    if (rooms.items.some((room) => room._id === roomId)) return page;
    if (page >= rooms.totalPages) throw new Error('Room not listed');
  }
}

test.describe('room calendar', () => {
  test.use({ role: 'hotel_moderator' });

  test('shows booked, available and blocked nights and changes the range', async ({
    page,
    request,
    api,
    playwright,
  }) => {
    test.setTimeout(60_000);
    const me: Me = await (await request.get('/api/auth/me')).json();
    if (!me.moderatorOf) throw new Error('Expected an assigned hotel');
    const hotelId = me.moderatorOf.providerId;

    const room = await api.createRoom(hotelId, {
      name: `calendar-${crypto.randomUUID()}`,
      type: 'Double',
      beds: 1,
      maxOccupancy: 2,
      pricePerNightMinor: 10000,
    });
    // Open for 3 nights; the 2 nights after that are outside availability (Blocked).
    await api.setAvailability(hotelId, room._id, [
      { fromDate: day(0), toDate: day(2) },
    ]);
    const traveler = await playwright.request.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile('user'),
    });
    let reference: string;
    try {
      reference = await confirmedNight(
        traveler,
        api,
        hotelId,
        room._id,
        // Tomorrow, not today: the dashboard test counts today's check-ins in the same hotel.
        day(1),
      );
    } finally {
      await traveler.dispose();
    }

    // Rooms are listed oldest first, so find the page that holds the new room.
    const range = { from: day(0), to: day(4) };
    const roomPage = await findRoomPage(request, hotelId, room._id, range);

    await page.goto(
      `/moderator/hotel/calendar?${new URLSearchParams({ ...range, page: String(roomPage) })}`,
    );
    await expect(
      page.getByRole('heading', { name: 'Room calendar', exact: true }),
    ).toBeVisible();
    const table = page.getByRole('table', { name: 'Room calendar' });
    await expect(table.getByRole('columnheader')).toHaveCount(6);
    const cells = table
      .getByRole('row')
      .filter({ hasText: room.name })
      .getByRole('cell');
    // Cell 0 is the room name; cells 1 to 5 are the nights from today.
    await expect(cells.nth(1)).toContainText('Available');
    await expect(cells.nth(2)).toContainText('Booked');
    await expect(cells.nth(2)).toContainText(reference);
    await expect(cells.nth(4)).toContainText('Blocked');
    await expect(cells.nth(4)).toContainText('Not open for booking');
    await checkPage(page);

    // Range change: pick tomorrow to the day after; the URL holds the new range.
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.getByRole('button', { name: /Nights to show/ }).click();
    const calendar = page.getByRole('dialog', {
      name: 'Nights to show calendar',
    });
    await calendar
      .getByRole('button', { name: dayLabel.format(new Date(day(1))) })
      .click();
    if (day(2).slice(0, 7) !== day(1).slice(0, 7)) {
      await calendar.getByRole('button', { name: 'Next month' }).click();
    }
    await calendar
      .getByRole('button', { name: dayLabel.format(new Date(day(2))) })
      .click();
    await expect(page).toHaveURL(
      `/moderator/hotel/calendar?from=${day(1)}&to=${day(2)}`,
    );
    await expect(table.getByRole('columnheader')).toHaveCount(3);
  });

  test('wraps a long room name at 375px and keeps the first night in view', async ({
    page,
    request,
    api,
  }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    const me: Me = await (await request.get('/api/auth/me')).json();
    if (!me.moderatorOf) throw new Error('Expected an assigned hotel');
    const hotelId = me.moderatorOf.providerId;
    const room = await api.createRoom(hotelId, {
      name: `${crypto.randomUUID().replaceAll('-', '')}${'w'.repeat(80)}`,
      type: 'Double',
      beds: 1,
      maxOccupancy: 2,
      pricePerNightMinor: 10000,
    });
    const range = { from: day(0), to: day(0) };
    await api.setAvailability(hotelId, room._id, [
      { fromDate: range.from, toDate: range.to },
    ]);
    const roomPage = await findRoomPage(request, hotelId, room._id, range);
    await page.goto(
      `/moderator/hotel/calendar?${new URLSearchParams({ ...range, page: String(roomPage) })}`,
    );
    await page.evaluate(() => document.fonts.ready);
    const table = page.getByRole('table', { name: 'Room calendar' });
    const row = table.getByRole('row').filter({ hasText: room.name });
    const name = row.getByText(room.name, { exact: true });
    const layout = await name.evaluate((element) => ({
      height: element.getBoundingClientRect().height,
      lineHeight: Number.parseFloat(getComputedStyle(element).lineHeight),
      contentWidth: element.scrollWidth,
      visibleWidth: element.clientWidth,
    }));
    expect(layout.height).toBeGreaterThan(layout.lineHeight);
    expect(layout.contentWidth).toBeLessThanOrEqual(layout.visibleWidth);
    const firstNight = row.getByRole('cell').nth(1);
    await expect(firstNight).toContainText('Available');
    const nightBox = await firstNight.boundingBox();
    const regionBox = await page
      .getByRole('region', { name: 'Room calendar' })
      .boundingBox();
    if (!nightBox || !regionBox) throw new Error('Calendar is not visible');
    expect(nightBox.x).toBeLessThan(regionBox.x + regionBox.width);
  });
});

test('guests must log in to open the room calendar', async ({
  request,
  page,
}) => {
  const guest = await request.get('/moderator/hotel/calendar', {
    maxRedirects: 0,
  });
  expect(guest.status()).toBe(307);
  const login = new URL(guest.headers().location, guest.url());
  expect(login.pathname).toBe('/login');
  expect(login.searchParams.get('next')).toBe('/moderator/hotel/calendar');
  // Login is supplied by its own page ticket.
  await page.goto('/');
});
