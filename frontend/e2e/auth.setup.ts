import { mkdir } from 'node:fs/promises';
import { expect, test as setup } from '@playwright/test';
import { accounts, authFile } from './support/accounts';
import { ROLES } from '../src/lib/routes';

setup('log in with this project role', async ({ request }, testInfo) => {
  const role = ROLES.find((value) => value === testInfo.project.metadata.role);
  if (!role) throw new Error('Auth setup project requires a valid role');
  const response = await request.post('/api/auth/login', {
    data: accounts[role],
  });
  expect(response.status(), await response.text()).toBe(200);
  const me = await request.get('/api/auth/me');
  expect(me.status()).toBe(200);
  expect(await me.json()).toMatchObject({ role });
  await mkdir('e2e/.auth', { recursive: true });
  await request.storageState({ path: authFile(role) });
});
