
import "dotenv/config";
import { PrismaClient, PlayerRole } from "@prisma/client";

const prisma = new PrismaClient();

const players = [
  // INDIA
  { name: "Rohit Sharma", team: "India", role: PlayerRole.BATTER, battingOrder: 1 },
  { name: "Shubman Gill", team: "India", role: PlayerRole.BATTER, battingOrder: 2 },
  { name: "Virat Kohli", team: "India", role: PlayerRole.BATTER, battingOrder: 3 },
  { name: "Suryakumar Yadav", team: "India", role: PlayerRole.BATTER, battingOrder: 4 },
  { name: "Rishabh Pant", team: "India", role: PlayerRole.WICKET_KEEPER, battingOrder: 5 },
  { name: "Hardik Pandya", team: "India", role: PlayerRole.ALL_ROUNDER, battingOrder: 6 },
  { name: "Ravindra Jadeja", team: "India", role: PlayerRole.ALL_ROUNDER, battingOrder: 7 },
  { name: "Axar Patel", team: "India", role: PlayerRole.ALL_ROUNDER, battingOrder: 8 },
  { name: "Jasprit Bumrah", team: "India", role: PlayerRole.BOWLER, battingOrder: 9 },
  { name: "Kuldeep Yadav", team: "India", role: PlayerRole.BOWLER, battingOrder: 10 },
  { name: "Arshdeep Singh", team: "India", role: PlayerRole.BOWLER, battingOrder: 11 },

  // AUSTRALIA
  { name: "Travis Head", team: "Australia", role: PlayerRole.BATTER, battingOrder: 1 },
  { name: "Mitchell Marsh", team: "Australia", role: PlayerRole.ALL_ROUNDER, battingOrder: 2 },
  { name: "Steve Smith", team: "Australia", role: PlayerRole.BATTER, battingOrder: 3 },
  { name: "Glenn Maxwell", team: "Australia", role: PlayerRole.ALL_ROUNDER, battingOrder: 4 },
  { name: "Josh Inglis", team: "Australia", role: PlayerRole.WICKET_KEEPER, battingOrder: 5 },
  { name: "Marcus Stoinis", team: "Australia", role: PlayerRole.ALL_ROUNDER, battingOrder: 6 },
  { name: "Tim David", team: "Australia", role: PlayerRole.BATTER, battingOrder: 7 },
  { name: "Pat Cummins", team: "Australia", role: PlayerRole.BOWLER, battingOrder: 8 },
  { name: "Mitchell Starc", team: "Australia", role: PlayerRole.BOWLER, battingOrder: 9 },
  { name: "Adam Zampa", team: "Australia", role: PlayerRole.BOWLER, battingOrder: 10 },
  { name: "Josh Hazlewood", team: "Australia", role: PlayerRole.BOWLER, battingOrder: 11 }
];

async function main() {
  await prisma.match.upsert({
    where: { id: "demo" },
    update: {},
    create: {
      id: "demo",
      name: "Krikbuzz Live Demo Match",
      status: "LIVE"
    }
  });

  console.log('Seeded match "demo".');

  for (const player of players) {
    await prisma.player.upsert({
      where: {
        matchId_name: {
          matchId: "demo",
          name: player.name
        }
      },
      update: {
        team: player.team,
        role: player.role,
        battingOrder: player.battingOrder,
        isActive: true
      },
      create: {
        matchId: "demo",
        ...player
      }
    });
  }

  console.log(`Seeded ${players.length} demo players.`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
