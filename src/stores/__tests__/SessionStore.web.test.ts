/**
 * @jest-environment node
 */
// SessionStore over the browser vault (encrypted IndexedDB + password), with in-memory IDB.
import { createEncryptedStore, createMemoryRawStore } from '@/core/security/web/encryptedStore';
import { SessionKeyring, VaultLockedError } from '@/core/security/web/keyring';
import { WebPasswordManager } from '@/core/security/web/webPassword';
import { Vault } from '@/core/security/vault';
import { storage } from '@/core/storage/mmkv';

import { SessionStore } from '../SessionStore';
import { WalletStore } from '../WalletStore';

const PHRASE = 'test test test test test test test test test test test junk';
const ADDRESS = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
const PASSWORD = 'correct horse battery';

const raw = createMemoryRawStore();

function page() {
  const keyring = new SessionKeyring();
  const vault = new Vault(createEncryptedStore(raw, keyring));
  const pinManager = new WebPasswordManager(raw, keyring, { iterations: 1_000 });
  const wallet = new WalletStore();
  const session = new SessionStore({ vault, pinManager, wallet, onLock: () => keyring.clear() });
  return { keyring, vault, pinManager, wallet, session };
}

beforeEach(async () => {
  storage.clearAll();
  for (const key of Object.keys(raw.dump())) await raw.delete(key);
});

it('creating a wallet leaves it unlocked; lock() drops the key', async () => {
  const p = page();
  await p.session.bootstrap();
  await p.session.createWallet(PHRASE, PASSWORD);
  p.session.finishOnboarding();
  expect(p.keyring.unlocked).toBe(true);

  p.session.lock();
  expect(p.session.status).toBe('locked');
  expect(p.keyring.unlocked).toBe(false);
  await expect(p.vault.revealMnemonic()).rejects.toBeInstanceOf(VaultLockedError);
});

it('boots to the lock screen without the key, and unlock restores a lost address', async () => {
  await page().session.createWallet(PHRASE, PASSWORD);
  storage.clearAll(); // site data partially cleared: localStorage gone, IndexedDB kept

  const p = page();
  await p.session.bootstrap();
  expect(p.session.status).toBe('locked');
  expect(p.wallet.address).toBeNull();

  await expect(p.pinManager.verify(PASSWORD)).resolves.toEqual({ status: 'ok' });
  await p.session.unlock();
  expect(p.session.status).toBe('unlocked');
  expect(p.wallet.address).toBe(ADDRESS);
});

it('"Forgot password" deletes the wallet while locked', async () => {
  await page().session.createWallet(PHRASE, PASSWORD);
  const p = page();
  await p.session.bootstrap();
  await p.session.resetWallet();
  expect(p.session.status).toBe('onboarding');
  expect(raw.dump()).toEqual({});
});
