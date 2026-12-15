import mongoose from 'mongoose';

// Demo data for local development and the course demo (PRD §7). Everything here is plain
// objects with pre-made ids, so it can be checked without a database; seed.js hashes the
// passwords and writes it. Never point the seed command at a real shop's database.

export const DEMO_LOGINS = Object.freeze({
  mechanic: Object.freeze({ email: 'alex.rivera@autotrack.dev', password: 'mechanic-demo-1' }),
  customer: Object.freeze({ email: 'jordan.lee@autotrack.dev', password: 'customer-demo-1' }),
});

// Every non-demo account shares this password, so any seeded account can be tried.
const DEFAULT_PASSWORD = 'autotrack-demo-1';

const MECHANICS = [
  ['Alex Rivera', 'Lead Technician'],
  ['Morgan Blake', 'Body Specialist'],
  ['Priya Nair', 'Electrical Technician'],
  ['Diego Santos', 'Engine Specialist'],
  ['Casey Kim', 'Apprentice Mechanic'],
];

// Each customer has an area code from a different US city; 555-0100 to 555-0199 are reserved
// for fiction, so no seeded number reaches a real person.
const CUSTOMERS = [
  ['Jordan Lee', '212-555-0100'], // New York, NY
  ['Sam Patel', '312-555-0101'], // Chicago, IL
  ['Riley Chen', '213-555-0102'], // Los Angeles, CA
  ['Taylor Brooks', '617-555-0103'], // Boston, MA
  ['Avery Johnson', '305-555-0104'], // Miami, FL
  ['Jamie Garcia', '206-555-0105'], // Seattle, WA
  ['Quinn Murphy', '713-555-0106'], // Houston, TX
  ['Drew Thompson', '404-555-0107'], // Atlanta, GA
  ['Hayden Scott', '303-555-0108'], // Denver, CO
  ['Reese Martinez', '602-555-0109'], // Phoenix, AZ
  ['Skyler Davis', '215-555-0110'], // Philadelphia, PA
  ['Parker Wilson', '214-555-0111'], // Dallas, TX
  ['Rowan Lopez', '702-555-0112'], // Las Vegas, NV
  ['Emerson Clark', '503-555-0113'], // Portland, OR
  ['Finley Lewis', '615-555-0114'], // Nashville, TN
  ['Kendall Young', '612-555-0115'], // Minneapolis, MN
  ['Logan Walker', '313-555-0116'], // Detroit, MI
  ['Marley Hall', '504-555-0117'], // New Orleans, LA
  ['Sage Allen', '801-555-0118'], // Salt Lake City, UT
  ['Blake Wright', '808-555-0119'], // Honolulu, HI
];

// [owner index, make, model, year, color, state, plate]. Some customers own several vehicles;
// the last few customers own none yet, which the mechanic dashboard handles too.
const VEHICLES = [
  [0, 'Toyota', 'Corolla', 2018, 'Blue', 'CA', '8ABC123'],
  [0, 'Ford', 'F-150', 2021, 'Black', 'CA', '7TRK456'],
  [1, 'Honda', 'Civic', 2019, 'Silver', 'CA', '6CIV789'],
  [1, 'Mazda', 'MX-5', 2016, 'Red', 'NV', 'MX5FUN'],
  [2, 'Tesla', 'Model 3', 2022, 'White', 'CA', '9EVX321'],
  [3, 'Subaru', 'Outback', 2017, 'Green', 'OR', 'OUT2017'],
  [4, 'Chevrolet', 'Malibu', 2015, 'Gray', 'CA', '5MAL654'],
  [5, 'Nissan', 'Altima', 2020, 'Blue', 'CA', '8ALT987'],
  [6, 'Jeep', 'Wrangler', 2019, 'Orange', 'AZ', 'JEEP419'],
  [7, 'Hyundai', 'Elantra', 2021, 'White', 'CA', '8ELN246'],
  [8, 'Kia', 'Sorento', 2018, 'Black', 'CA', '7SOR135'],
  [9, 'BMW', '330i', 2020, 'Blue', 'WA', 'BMW330I'],
  [10, 'Volkswagen', 'Jetta', 2016, 'Silver', 'CA', '7JET864'],
  [11, 'Toyota', 'RAV4', 2023, 'Red', 'CA', '9RAV202'],
  [12, 'Ram', '1500', 2017, 'White', 'TX', 'RAM1500'],
  [13, 'Audi', 'A4', 2019, 'Gray', 'CA', '8AUD404'],
  [14, 'Honda', 'CR-V', 2020, 'Blue', 'CA', '8CRV777'],
  [15, 'Ford', 'Mustang', 2015, 'Yellow', 'CA', '7MUS555'],
  [15, 'Toyota', 'Tacoma', 2022, 'Tan', 'CA', '9TAC818'],
  [16, 'Lexus', 'RX 350', 2018, 'Black', 'CA', '8LEX350'],
];

// [vehicle index, category, description, estimated cost, status, mechanic index or null,
//  received this many days ago, expected to take this many days]
/** @type {Array<[number, string, string, number, string, number | null, number, number]>} */
const REPAIRS = [
  [0, 'Oil', 'Oil and filter change', 89.99, 'Completed', 0, 20, 1],
  [0, 'Electronics', 'Diagnose flickering dashboard lights', 240, 'In Progress', 2, 3, 4],
  [1, 'Body', 'Repair dent in rear tailgate', 650, 'Pending', null, 1, 6],
  [2, 'Engine', 'Replace timing belt', 780, 'In Progress', 3, 4, 5],
  [3, 'Body', 'Repaint front bumper', 520, 'Completed', 1, 30, 4],
  [4, 'Electronics', 'Replace 12V battery and update firmware', 310, 'Pending', 2, 0, 2],
  [5, 'Oil', 'Synthetic oil change and tire rotation', 120, 'Completed', 4, 14, 1],
  [6, 'Engine', 'Fix coolant leak at water pump', 460, 'In Progress', 3, 2, 3],
  [7, 'Body', 'Replace cracked side mirror', 280, 'Pending', null, 0, 3],
  [8, 'Oil', 'Oil change', 79.99, 'Pending', null, 0, 1],
  [9, 'Electronics', 'Repair power window motor', 350, 'Completed', 2, 10, 2],
  [10, 'Engine', 'Check engine light diagnostic', 150, 'Pending', 0, 1, 2],
  [11, 'Body', 'Fix scratches on driver door', 400, 'In Progress', 1, 5, 4],
  [12, 'Oil', 'Oil change and new air filter', 110, 'Completed', 4, 8, 1],
  [13, 'Electronics', 'Install backup camera', 420, 'Pending', null, 2, 5],
  [14, 'Engine', 'Replace spark plugs and ignition coils', 380, 'In Progress', 3, 3, 2],
  [15, 'Body', 'Replace front windshield', 560, 'Pending', 1, 1, 3],
  [16, 'Oil', 'Oil change', 79.99, 'Completed', 0, 25, 1],
  [17, 'Engine', 'Rebuild transmission', 2400, 'In Progress', 3, 6, 10],
  [18, 'Electronics', 'Fix intermittent Bluetooth connection', 180, 'Pending', null, 0, 2],
  [19, 'Body', 'Replace rear bumper after collision', 900, 'Completed', 1, 18, 7],
  [1, 'Oil', 'Oil change and brake fluid flush', 160, 'Completed', 4, 40, 1],
];

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(date) {
  const day = new Date(date);
  day.setUTCHours(0, 0, 0, 0);
  return day;
}

function emailFor(name, domain) {
  return `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@${domain}`;
}

// Builds the full demo data set. Dates are relative to `now`, so the demo always shows
// recent work with some expected completions still ahead.
/** @param {{ now?: Date }} [options] */
export function buildSeedData({ now = new Date() } = {}) {
  const today = startOfDay(now);
  const newId = () => new mongoose.Types.ObjectId();

  const mechanics = MECHANICS.map(([name, position]) => {
    const email = emailFor(name, 'autotrack.dev');
    const password =
      email === DEMO_LOGINS.mechanic.email ? DEMO_LOGINS.mechanic.password : DEFAULT_PASSWORD;
    return { _id: newId(), name, position, email, password, role: 'mechanic' };
  });

  const customers = CUSTOMERS.map(([name, phone]) => {
    const email = emailFor(name, 'autotrack.dev');
    const password =
      email === DEMO_LOGINS.customer.email ? DEMO_LOGINS.customer.password : DEFAULT_PASSWORD;
    return { _id: newId(), name, email, phone, password, role: 'customer' };
  });

  const vehicles = VEHICLES.map(([owner, make, model, year, color, state, licensePlate]) => ({
    _id: newId(),
    make,
    model,
    year,
    color,
    state,
    licensePlate,
    owner: customers[owner]._id,
  }));

  const repairs = REPAIRS.map(
    ([vehicle, category, description, estimatedCost, status, mechanic, daysAgo, duration], i) => {
      const dateReceived = new Date(today.getTime() - daysAgo * DAY_MS);
      return {
        _id: newId(),
        repairNumber: `WO-${String(i + 1).padStart(4, '0')}`,
        vehicle: vehicles[vehicle]._id,
        customer: vehicles[vehicle].owner,
        mechanic: mechanic === null ? null : mechanics[mechanic]._id,
        category,
        description,
        estimatedCost,
        status,
        dateReceived,
        expectedCompletionDate: new Date(dateReceived.getTime() + duration * DAY_MS),
        notes: '',
      };
    },
  );

  return { mechanics, customers, vehicles, repairs, lastRepairNumber: repairs.length };
}
