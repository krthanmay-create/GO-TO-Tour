import express from "express";
import cors from "cors";
import morgan from "morgan";
import { config } from "dotenv";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";
import { nanoid } from "nanoid";

config();

const app = express();
const PORT = process.env.PORT || 5000;
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || "*";

// ---- Basic middleware
app.use(express.json());
app.use(
  cors({
    origin: ALLOW_ORIGIN === "*" ? true : [ALLOW_ORIGIN],
  })
);
app.use(morgan("dev"));

// ---- “Database” (JSON file)
const DATA_DIR = join(process.cwd(), "data");
const DB_FILE = join(DATA_DIR, "trips.json");

function ensureDb() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(DB_FILE)) writeFileSync(DB_FILE, JSON.stringify({ trips: [] }, null, 2));
}
function readDb() {
  ensureDb();
  return JSON.parse(readFileSync(DB_FILE, "utf-8"));
}
function writeDb(data) {
  writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// ---- Helpers
const VEHICLE_RATES = {
  Car: 2000,
  Bike: 800,
  Bus: 5000,
};

function parseISO(dateStr) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) throw new Error("Invalid date format");
  return d;
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

function fmt(d) {
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

// Very simple “AI-like” generator. Replace/expand with a real LLM later if you want.
function generateDailyPlan(destination, dayIndex, vehicle) {
  const ideas = [
    `Old town walking tour and local street food crawl.`,
    `Top landmark visit, sunset point, and photo spots.`,
    `Museum/heritage site + riverside/sea promenade in the evening.`,
    `Nature trail or nearby viewpoint; café hopping.`,
    `Shopping at local markets; try regional specialty for dinner.`,
    `Day trip to a nearby attraction; late-night dessert stop.`,
    `Relaxed morning, optional spa, and scenic drive in the ${vehicle}.`
  ];
  const idea = ideas[(dayIndex - 1) % ideas.length];
  return `Day ${dayIndex} in ${destination}: ${idea}`;
}

// ---- Routes
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, uptime: process.uptime() });
});

/**
 * POST /api/plan
 * body: { destination: string, startDate: "YYYY-MM-DD", vehicle: "Car"|"Bike"|"Bus", days: number }
 * returns: { id, destination, startDate, vehicle, days, daily, costPerDay, totalCost, createdAt }
 */
app.post("/api/plan", (req, res) => {
  try {
    const { destination = "Your Destination", startDate, vehicle, days } = req.body || {};
    if (!startDate || !vehicle || !days) {
      return res.status(400).json({ error: "startDate, vehicle, and days are required." });
    }
    if (!VEHICLE_RATES[vehicle]) {
      return res.status(400).json({ error: "Unsupported vehicle." });
    }
    const start = parseISO(startDate);
    const nDays = Number(days);
    if (!Number.isInteger(nDays) || nDays < 1 || nDays > 30) {
      return res.status(400).json({ error: "days must be an integer between 1 and 30." });
    }

    const costPerDay = VEHICLE_RATES[vehicle];
    const totalCost = costPerDay * nDays;

    const daily = [];
    for (let i = 1; i <= nDays; i++) {
      daily.push({
        day: i,
        date: fmt(addDays(start, i - 1)),
        plan: generateDailyPlan(destination, i, vehicle),
        notes: `Recommended travel mode: ${vehicle}. Keep water, cash, and ID.`,
      });
    }

    const trip = {
      id: nanoid(),
      destination,
      startDate: fmt(start),
      vehicle,
      days: nDays,
      daily,
      costPerDay,
      totalCost,
      createdAt: new Date().toISOString(),
    };

    const db = readDb();
    db.trips.unshift(trip);
    writeDb(db);

    res.status(201).json(trip);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to generate plan." });
  }
});

// List trips
app.get("/api/trips", (_req, res) => {
  const db = readDb();
  res.json(db.trips);
});

// Get single trip
app.get("/api/trips/:id", (req, res) => {
  const db = readDb();
  const found = db.trips.find(t => t.id === req.params.id);
  if (!found) return res.status(404).json({ error: "Not found" });
  res.json(found);
});

// Delete trip
app.delete("/api/trips/:id", (req, res) => {
  const db = readDb();
  const before = db.trips.length;
  db.trips = db.trips.filter(t => t.id !== req.params.id);
  writeDb(db);
  if (db.trips.length === before) return res.status(404).json({ error: "Not found" });
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Tourist World API running on http://localhost:${PORT}`);
});
