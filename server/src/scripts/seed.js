import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase, getRepos } from '../config/db.js';
import { env } from '../config/env.js';
import { DEMO_ORG_NAME, DEMO_ORG_DESCRIPTION, populateDemoWorkspace } from '../services/demoData.js';

async function seed() {
  if (!env.mongodbUri) {
    console.error(
      'MONGODB_URI is required to run the persistent seed script. Set MONGODB_URI in your .env file first.'
    );
    process.exit(1);
  }

  const demoEmail = process.env.DEMO_USER_EMAIL || 'demo@dependency-radar.local';
  const demoPassword = process.env.DEMO_USER_PASSWORD;

  if (!demoPassword || demoPassword.length < 8) {
    console.error(
      'Set DEMO_USER_PASSWORD (at least 8 characters) in your environment before running the seed script.'
    );
    process.exit(1);
  }

  await connectDatabase();
  const repos = getRepos();

  let user = await repos.users.findOne({ email: demoEmail.toLowerCase() });
  let organization;

  if (!user) {
    organization = await repos.organizations.create({
      name: DEMO_ORG_NAME,
      description: DEMO_ORG_DESCRIPTION,
      isDemo: true,
    });
    const passwordHash = await bcrypt.hash(demoPassword, 10);
    user = await repos.users.create({
      name: 'Demo Architect',
      email: demoEmail.toLowerCase(),
      passwordHash,
      organizationId: organization._id,
      role: 'owner',
    });
  } else {
    organization = await repos.organizations.findById(user.organizationId);
  }

  const result = await populateDemoWorkspace(organization._id, user._id, user.name);
  console.log(
    `Seed complete for "${organization.name}" (${demoEmail}). Components: ${result.componentsCount}, Dependencies: ${result.dependenciesCount}.`
  );
  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
