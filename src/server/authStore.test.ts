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

test('configured admin account logs in as admin and cannot be hijacked via registerEmail', async () => {
  const store = makeStore();
  assert.equal(await store.hasAdmin(), true);

  await assert.rejects(
    () =>
      store.registerEmail({
        name: 'Fake Admin',
        email: 'razkaps0809@gmail.com',
        password: 'AnotherPassword!123',
      }),
    (err: unknown) => err instanceof AuthStoreError && err.status === 409
  );

  await assert.rejects(
    () =>
      store.loginEmail({
        email: 'razkaps0809@gmail.com',
        password: 'WrongPassword',
      }),
    (err: unknown) => err instanceof AuthStoreError && err.status === 401
  );

  const adminLogin = await store.loginEmail({
    email: 'razkaps0809@gmail.com',
    password: 'Razka311',
  });
  assert.equal(adminLogin.user.role, 'admin');
  assert.equal(adminLogin.user.email, 'razkaps0809@gmail.com');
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

test('change email and reset password revoke old sessions and block admin hijacks', async () => {
  const store = makeStore();
  const reg = await store.registerEmail({
    name: 'Email User',
    email: 'user1@starfty.test',
    password: 'InitialPassword123',
  });

  await assert.rejects(
    () =>
      store.resetPassword({
        userId: reg.user.id,
        currentPassword: 'WrongCurrentPassword',
        newPassword: 'NewPassword123',
      }),
    (err: unknown) => err instanceof AuthStoreError && err.status === 401
  );

  const resetRes = await store.resetPassword({
    userId: reg.user.id,
    currentPassword: 'InitialPassword123',
    newPassword: 'NewPassword123',
  });
  assert.ok(resetRes.sessionToken);
  assert.equal((await store.getSession(reg.token)).user, null);
  assert.equal((await store.getSession(resetRes.sessionToken)).user?.id, reg.user.id);

  await assert.rejects(
    () =>
      store.changeEmail(reg.user.id, {
        newEmail: 'razkaps0809@gmail.com',
        currentPassword: 'NewPassword123',
      }),
    (err: unknown) => err instanceof AuthStoreError && err.status === 403
  );

  const afterEmail = await store.changeEmail(reg.user.id, {
    newEmail: 'user1-new@starfty.test',
    currentPassword: 'NewPassword123',
  });
  assert.equal(afterEmail.user.email, 'user1-new@starfty.test');
  assert.equal((await store.getSession(resetRes.sessionToken)).user, null);
  assert.equal((await store.getSession(afterEmail.sessionToken)).user?.id, reg.user.id);

  await assert.rejects(
    () => store.loginGoogle({ email: 'razkaps0809@gmail.com', name: 'Attacker' }),
    (err: unknown) => err instanceof AuthStoreError && err.status === 401
  );
  await assert.rejects(
    () => store.loginGoogle({ email: 'user1-new@starfty.test', name: 'Attacker' }),
    (err: unknown) => err instanceof AuthStoreError && err.status === 401
  );

  const relogin = await store.loginEmail({
    email: 'user1-new@starfty.test',
    password: 'NewPassword123',
  });
  assert.equal(relogin.user.id, reg.user.id);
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
