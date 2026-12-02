import { authFile } from '../support/accounts';
import { TestApi } from '../support/api';
import { expect, test } from '../support/fixtures';

test.use({ role: 'user' });

test('data helpers create a flight with a cabin, a hold and an itinerary as their roles', async ({
  playwright,
  api,
  page,
}) => {
  const moderator = await playwright.request.newContext({
    baseURL: 'http://localhost:3000',
    storageState: authFile('airline_moderator'),
  });
  const date = new Date(Date.now() + 40 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  let flightId: string;
  let cabinId: string;
  try {
    const airlineApi = new TestApi(moderator);
    const flight = await airlineApi.createFlight({
      flightNumber: 'NL 9982',
      departureAirportId: 'CAI',
      arrivalAirportId: 'DXB',
      departureLocal: `${date}T10:00`,
      arrivalLocal: `${date}T16:00`,
    });
    const withCabin = await airlineApi.addCabin(flight._id, {
      cabinClass: 'economy',
      totalSeats: 10,
      priceMinor: 15000,
      freeBags: 1,
      maxBagWeightKg: 23,
    });
    expect(withCabin.cabins).toHaveLength(1);
    flightId = withCabin._id;
    cabinId = withCabin.cabins[0]._id;
  } finally {
    await moderator.dispose();
  }
  const held = await api.holdFlight({
    tripType: 'one_way',
    segments: [{ flightId, cabinId }],
    passengers: [
      {
        type: 'adult',
        fullName: 'Browser Example',
        dateOfBirth: '1990-01-01',
        documentNumber: 'FE82TEST',
        extraBagCount: 0,
      },
    ],
  });
  expect(held).toMatchObject({ status: 'pending_payment', seatCount: 1 });
  const itinerary = await api.createItinerary({
    title: `Browser itinerary ${crypto.randomUUID()}`,
    countryCodes: ['EG'],
    startDate: date,
  });
  expect(itinerary).toHaveProperty('_id');
  await page.goto('/');
});
