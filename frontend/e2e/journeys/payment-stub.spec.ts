import type { Me, Schemas } from '../../src/lib/api/types';
import { authFile } from '../support/accounts';
import { TestApi } from '../support/api';
import { expect, test } from '../support/fixtures';
import type { StripeStub } from '../support/stripe-stub';

test.use({ role: 'user' });

for (const outcome of ['succeeded', 'failed'] as const) {
  test(`Stripe stub delivers a ${outcome} payment through the real webhook`, async ({
    page,
    api,
    request,
    playwright,
  }) => {
    const moderator = await playwright.request.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile('hotel_moderator'),
    });
    const checkInDate = new Date(Date.now() + 30 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const checkOutDate = new Date(Date.now() + 31 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    let room: Schemas['RoomResponseDto'];
    try {
      const meResponse = await moderator.get('/api/auth/me');
      expect(meResponse.status()).toBe(200);
      const me: Me = await meResponse.json();
      if (!me.moderatorOf)
        throw new Error('Seeded hotel moderator must have a hotel');
      const moderatorApi = new TestApi(moderator);
      room = await moderatorApi.createRoom(me.moderatorOf.providerId, {
        name: `browser-${crypto.randomUUID()}`,
        type: 'Double',
        beds: 1,
        maxOccupancy: 2,
        pricePerNightMinor: 10000,
      });
      await moderatorApi.setAvailability(room.hotelId, room._id, [
        { fromDate: checkInDate, toDate: checkInDate },
      ]);
    } finally {
      await moderator.dispose();
    }

    const hold = await api.holdHotel({
      hotelId: room.hotelId,
      checkInDate,
      checkOutDate,
      rooms: [{ roomId: room._id, adults: 1, childAges: [] }],
    });
    const accepted = await request.post(
      `/api/bookings/hotel/${hold.reservationId}/accept-policies`,
      {
        data: { accepted: true },
      },
    );
    expect(accepted.status(), await accepted.text()).toBe(200);
    const paymentResponse = await request.post('/api/payments', {
      data: { bookingType: 'hotel', bookingId: hold.reservationId },
    });
    expect(paymentResponse.status(), await paymentResponse.text()).toBe(201);
    const payment: Schemas['PaymentSessionResponseDto'] =
      await paymentResponse.json();

    await page.goto('/');
    await page.addScriptTag({ url: 'https://js.stripe.com/v3/' });
    const result = await page.evaluate(
      async ({ clientSecret, outcome }) => {
        const browser: Window & { Stripe?: () => StripeStub } = window;
        if (!browser.Stripe)
          throw new Error('Stripe.js replacement did not load');
        const stripe = browser.Stripe();
        const elements = stripe.elements({ clientSecret });
        const target = document.createElement('div');
        document.body.append(target);
        elements.create('payment').mount(target);
        if (outcome === 'failed')
          sessionStorage.setItem('stripe-test-outcome', 'failed');
        return {
          reactElementsCompatible: [
            'elements',
            'createToken',
            'createPaymentMethod',
            'confirmCardPayment',
          ].every((name) => typeof Reflect.get(stripe, name) === 'function'),
          confirmation: await stripe.confirmPayment(),
        };
      },
      { clientSecret: payment.clientSecret, outcome },
    );
    expect(result.reactElementsCompatible).toBe(true);
    if (outcome === 'failed')
      expect(result.confirmation.error).toMatchObject({ type: 'card_error' });
    else
      expect(result.confirmation.paymentIntent).toMatchObject({
        status: 'succeeded',
      });
    await expect
      .poll(async () => {
        const response = await request.get(
          `/api/payments/${payment.paymentId}`,
        );
        expect(response.status()).toBe(200);
        return (await response.json()).status;
      })
      .toBe(outcome);
    if (outcome === 'succeeded') {
      await expect
        .poll(async () => {
          const response = await request.get(
            `/api/hotel-bookings/${hold.reservationId}`,
          );
          expect(response.status()).toBe(200);
          return (await response.json()).status;
        })
        .toBe('confirmed');
    }
  });
}
