import 'dotenv/config';
import { auth, closeAuthClient } from '../src/services/auth.js';
import { connectDatabase, User } from '../src/models/index.js';
import mongoose from 'mongoose';

const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

try {
  if (!name || !email || !password) throw new Error('Set BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL, and BOOTSTRAP_ADMIN_PASSWORD for this one-time command.');
  if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password)) throw new Error('Admin password must be at least 8 characters and include uppercase and lowercase letters.');
  await connectDatabase();
  if (await User.exists({ role: 'admin' })) throw new Error('An admin already exists; refusing to create another bootstrap admin.');
  if (await User.exists({ email })) throw new Error('That email already has an account. Use the controlled database promotion procedure instead.');
  const result = await auth.api.signUpEmail({ body: { name, email, password } });
  const updated = await User.updateOne({ email }, { $set: { role: 'admin', sellerStatus: 'none' } });
  if (!updated.modifiedCount) throw new Error('Account creation completed but admin promotion failed; inspect the account before retrying.');
  console.log(`Admin account created for ${result.user.email}. The password was not printed.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Admin bootstrap failed.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => undefined);
  await closeAuthClient().catch(() => undefined);
}
