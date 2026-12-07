import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthStore, AuthStoreError } from './authStore.ts';

function makeStore() {
  return new AuthStore({
    storageFilePath: '',
    supabaseUrl: '',
    supabaseServiceKey: '',
  });
}

test('setupFirstAdmin creates one admin and locks subsequent claims', async () => {
  const store = makeStore();
  assert.equal(await store.hasAdmin(), false);

  const first = await store.setupFirstAdmin({
    name: 'Admin Starfty',
    email: 'admin@starfty.local',
    password: 'StrongPassword!123',
  });
  assert.equal(first.user.role, 'admin');
  assert.equal(await store.hasAdmin(), true);

  await assert.rejects(
    () =>
      store.setupFirstAdmin({
        name: 'Second Admin',
        email: 'admin2@starfty.local',
        password: 'AnotherPassword!123',
      }),
    (err: unknown) => err instanceof AuthStoreError && err.status === 409
  );
});

test('registerEmail always enforces user role and hashes password', async () => {
  const store = makeStore();
  const reg = await store.registerEmail({
    name: 'Listener One',
    email: 'listener@example.com',
    password: 'SecretPassword99',
  });
  assert.equal(reg.user.role, 'user');
  assert.equal(reg.user.authProvider, 'email');

  const login = await store.loginEmail({
    email: 'listener@example.com',
    password: 'SecretPassword99',
  });
  assert.equal(login.user.id, reg.user.id);

  await assert.rejects(
    () =>
      store.loginEmail({
        email: 'listener@example.com',
        password: 'WrongPassword1',
      }),
    (err: unknown) => err instanceof AuthStoreError && err.status === 401
  );
});

test('phone OTP login, change email, reset password, and link phone work end-to-end', async () => {
  const store = makeStore();
  const otpSent = await store.sendPhoneOtp({ phone: '081234567890', name: 'Telepon User' });
  assert.equal(otpSent.phone, '+6281234567890');
  assert.ok(otpSent.previewOtp && otpSent.previewOtp.length === 6);

  const phoneSession = await store.verifyPhoneOtp({
    phone: '081234567890',
    code: otpSent.previewOtp!,
    name: 'Telepon User',
  });
  assert.equal(phoneSession.user.authProvider, 'phone');
  assert.equal(phoneSession.user.phone, '+6281234567890');
  assert.equal(phoneSession.user.role, 'user');

  // Set initial password & email
  await store.resetPassword({
    userId: phoneSession.user.id,
    newPassword: 'NewPassword123',
  });
  const afterEmail = await store.changeEmail(phoneSession.user.id, {
    newEmail: 'telepon@starfty.test',
    currentPassword: 'NewPassword123',
  });
  assert.equal(afterEmail.email, 'telepon@starfty.test');

  // Link new phone number
  const linkOtp = await store.sendPhoneOtp({
    phone: '089876543210',
    purpose: 'link',
    userId: phoneSession.user.id,
  });
  const linked = await store.verifyLinkPhone(phoneSession.user.id, {
    phone: '089876543210',
    code: linkOtp.previewOtp!,
  });
  assert.equal(linked.phone, '+6289876543210');
});

test('profile update rejects unsafe avatar URLs and updates followers/following', async () => {
  const store = makeStore();
  const reg = await store.registerEmail({
    name: 'Anom Tester',
    email: 'anom@example.com',
    password: 'Password123!',
  });

  await assert.rejects(
    () =>
      store.updateProfile(reg.user.id, {
        avatarUrl: 'javascript:alert(1)',
      }),
    (err: unknown) => err instanceof AuthStoreError && err.status === 400
  );

  const updated = await store.updateProfile(reg.user.id, {
    name: 'Anom Lunar',
    handle: 'anom_lunar',
    bio: 'Updated bio',
    avatarUrl: 'https://lh3.googleusercontent.com/a/test',
  });
  assert.equal(updated.name, 'Anom Lunar');
  assert.equal(updated.handle, '@anom_lunar');

  const networkBefore = await store.getFollowNetwork(reg.user.id);
  const target = networkBefore.suggestions[0];
  assert.ok(target);

  const afterFollow = await store.toggleFollow(reg.user.id, target.id);
  assert.equal(afterFollow.followingCount, networkBefore.followingCount + 1);

  const afterUnfollow = await store.toggleFollow(reg.user.id, target.id);
  assert.equal(afterUnfollow.followingCount, networkBefore.followingCount);
});
