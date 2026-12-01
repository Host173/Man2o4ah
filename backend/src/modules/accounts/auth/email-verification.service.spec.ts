import { ConfigService } from '@nestjs/config';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { EmailDeliveryService } from '../../notifications/email-delivery.service.js';
import { User } from '../schemas/user.schema.js';
import { EmailVerificationService } from './email-verification.service.js';

describe('Email verification (ACC-02, unit)', () => {
  const exists = vi.fn();
  const updateOne = vi.fn();
  let verification: EmailVerificationService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        EmailVerificationService,
        { provide: getModelToken(User.name), useValue: { exists, updateOne } },
        { provide: getConnectionToken(), useValue: {} },
        { provide: EmailDeliveryService, useValue: {} },
        {
          provide: ConfigService,
          useValue: new ConfigService({
            FRONTEND_URL: 'http://localhost:3000',
            JWT_ACCESS_SECRET: 'unit-test-only-not-a-real-secret',
          }),
        },
      ],
    }).compile();
    verification = moduleRef.get(EmailVerificationService);
  });
  beforeEach(() => {
    exists.mockReset();
    updateOne.mockReset();
  });

  it('rejects malformed tokens before consulting storage', async () => {
    await expect(verification.verify('bad')).rejects.toMatchObject({
      response: { code: 'INVALID_VERIFICATION_LINK' },
    });
    expect(updateOne).not.toHaveBeenCalled();
  });

  it('rejects malformed lookup identities rather than hiding errors as missing', async () => {
    await expect(verification.getLink('bad', 'bad')).rejects.toMatchObject({
      response: { code: 'INVALID_VERIFICATION_LINK' },
    });
    expect(exists).not.toHaveBeenCalled();
  });

  it('returns null for an obsolete request and propagates database failures', async () => {
    const id = '6553a1f0c2b4e8a9d0f1e002';
    const requestId = 'c8a9aa52-181e-4e16-a94d-f855c74b89d8';
    exists
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('database unavailable'));
    await expect(verification.getLink(id, requestId)).resolves.toBeNull();
    await expect(verification.getLink(id, requestId)).rejects.toThrow(
      'database unavailable',
    );
  });
});
