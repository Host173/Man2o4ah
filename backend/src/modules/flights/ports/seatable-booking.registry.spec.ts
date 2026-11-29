import { FakeSeatableBooking } from '../../../../test/fakes/seatable-booking.fake.js';
import { SeatableBookingRegistry } from './seatable-booking.registry.js';

describe('SeatableBookingRegistry', () => {
  it('returns the registered implementer', () => {
    const registry = new SeatableBookingRegistry();
    const source = new FakeSeatableBooking();
    registry.register(source);
    expect(registry.get()).toBe(source);
  });

  it('refuses a second implementer', () => {
    const registry = new SeatableBookingRegistry();
    registry.register(new FakeSeatableBooking());
    expect(() => registry.register(new FakeSeatableBooking())).toThrow(
      /already registered/,
    );
  });

  it('throws when nothing is registered', () => {
    expect(() => new SeatableBookingRegistry().get()).toThrow(
      /No SeatableBookingSource/,
    );
  });
});
