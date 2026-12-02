import type { Page } from '@playwright/test';

export type StripeStub = ReturnType<typeof stripeFactory>;

export async function installStripeStub(page: Page): Promise<void> {
  await page.route('https://js.stripe.com/**', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `window.Stripe = ${stripeFactory.toString()};`,
    }),
  );
}

function stripeFactory() {
  type Listener = (event: { complete?: boolean; empty?: boolean }) => void;
  type StubElement = ReturnType<typeof element>;

  function element() {
    let node: HTMLElement | null = null;
    const listeners = new Map<string, Set<Listener>>();
    return {
      mount(target: string | HTMLElement) {
        const parent =
          typeof target === 'string' ? document.querySelector(target) : target;
        if (!parent) throw new Error('Stripe stub mount target not found');
        node = document.createElement('p');
        node.textContent = 'Test payment method ready';
        parent.append(node);
        queueMicrotask(() => {
          listeners.get('ready')?.forEach((fn) => fn({}));
          listeners
            .get('change')
            ?.forEach((fn) => fn({ complete: true, empty: false }));
        });
      },
      on(event: string, listener: Listener) {
        if (!listeners.has(event)) listeners.set(event, new Set());
        listeners.get(event)?.add(listener);
        return this;
      },
      off(event: string, listener: Listener) {
        listeners.get(event)?.delete(listener);
        return this;
      },
      update() {},
      unmount() {
        node?.remove();
      },
      destroy() {
        node?.remove();
        listeners.clear();
      },
    };
  }

  let clientSecret: string | undefined;
  function unsupported() {
    throw new Error(
      'Stripe stub supports PaymentElement and confirmPayment only',
    );
  }
  return {
    _registerWrapper() {},
    registerAppInfo() {},
    // React Stripe.js checks these methods before accepting an Elements provider.
    createToken: unsupported,
    createPaymentMethod: unsupported,
    confirmCardPayment: unsupported,
    elements(options: { clientSecret: string }) {
      clientSecret = options.clientSecret;
      const elements = new Map<string, StubElement>();
      return {
        create(type: string) {
          const result = element();
          elements.set(type, result);
          return result;
        },
        getElement(type: string) {
          return elements.get(type) ?? null;
        },
        update() {},
        on() {},
        off() {},
        async submit() {
          return {};
        },
        async fetchUpdates() {
          return {};
        },
      };
    },
    async confirmPayment() {
      if (!clientSecret?.match(/^pi_fake_[1-9]\d*_secret$/)) {
        throw new Error(
          'Stripe stub requires a client secret from FakeStripeGateway',
        );
      }
      const id = clientSecret.replace(/_secret$/, '');
      const failed = sessionStorage.getItem('stripe-test-outcome') === 'failed';
      const response = await fetch(
        `/api/__test/payments/${id}/${failed ? 'failed' : 'succeeded'}`,
        { method: 'POST' },
      );
      if (!response.ok)
        throw new Error(`Test payment webhook returned ${response.status}`);
      return failed
        ? { error: { type: 'card_error', message: 'Test card declined' } }
        : { paymentIntent: { id, status: 'succeeded' } };
    },
  };
}
