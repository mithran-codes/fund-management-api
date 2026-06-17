import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  // Clean existing data
  await prisma.investment.deleteMany();
  await prisma.investor.deleteMany();
  await prisma.fund.deleteMany();

  // Funds
  const fund1 = await prisma.fund.create({
    data: {
      name: 'Atlas Growth Fund I',
      vintage_year: 2024,
      target_size_usd: 250_000_000.0,
      status: 'Fundraising',
    },
  });

  const fund2 = await prisma.fund.create({
    data: {
      name: 'Northwind Ventures II',
      vintage_year: 2023,
      target_size_usd: 150_000_000.0,
      status: 'Investing',
    },
  });

  // Investors
  const investor1 = await prisma.investor.create({
    data: {
      name: 'Goldman Sachs Asset Management',
      investor_type: 'Institution',
      email: 'investments@gsam.com',
    },
  });

  const investor2 = await prisma.investor.create({
    data: {
      name: 'John Smith',
      investor_type: 'Individual',
      email: 'john.smith@example.com',
    },
  });

  const investor3 = await prisma.investor.create({
    data: {
      name: 'Walton Family Office',
      investor_type: 'Family_Office',
      email: 'investments@waltonfamily.com',
    },
  });

  // Investments
  await prisma.investment.createMany({
    data: [
      {
        investor_id: investor1.id,
        fund_id: fund1.id,
        amount_usd: 50_000_000.0,
        investment_date: new Date('2024-03-15'),
      },
      {
        investor_id: investor2.id,
        fund_id: fund1.id,
        amount_usd: 10_000_000.0,
        investment_date: new Date('2024-04-01'),
      },
      {
        investor_id: investor3.id,
        fund_id: fund2.id,
        amount_usd: 25_000_000.0,
        investment_date: new Date('2023-06-20'),
      },
      {
        investor_id: investor1.id,
        fund_id: fund2.id,
        amount_usd: 40_000_000.0,
        investment_date: new Date('2023-07-10'),
      },
    ],
  });

  // eslint-disable-next-line no-console
  console.log('Seed data loaded successfully');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
