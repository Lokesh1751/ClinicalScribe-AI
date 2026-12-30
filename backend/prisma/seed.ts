import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { hash, argon2id } from 'argon2';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const name = process.env.PORTAL_NAME;
  const email = process.env.PORTAL_EMAIL?.trim().toLowerCase();
  const password = process.env.PORTAL_PASSWORD;

  if (!name || !email || !password) {
    throw new Error('Missing portal credentials');
  }

  if (password.length < 16) {
    throw new Error('Password must contain at least 16 characters');
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    console.log('Portal user already exists');
    return;
  }

  const passwordHash = await hash(password, {
    type: argon2id,
  });

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
    },
    select: {
      id: true,
      name: true,
      email: true,
    },
  });

}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });