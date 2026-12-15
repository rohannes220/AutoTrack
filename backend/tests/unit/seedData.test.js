import { DEMO_LOGINS, buildSeedData } from '../../src/seed/seedData.js';
import { REPAIR_CATEGORIES, REPAIR_STATUSES } from '../../src/services/repairRules.js';
import { US_STATE_CODES } from '../../src/utils/usStates.js';

// The seed data is plain objects, so its shape is checked here without a database.
const data = buildSeedData();
const key = (id) => id.toString();

describe('buildSeedData', () => {
  it('has the PRD §7 counts: 5 mechanics, 20 customers, 20 vehicles', () => {
    expect(data.mechanics).toHaveLength(5);
    expect(data.customers).toHaveLength(20);
    expect(data.vehicles).toHaveLength(20);
    expect(data.repairs.length).toBeGreaterThanOrEqual(12);
  });

  it('includes one demo login for each role', () => {
    expect(DEMO_LOGINS.mechanic.password.length).toBeGreaterThanOrEqual(8);
    expect(DEMO_LOGINS.customer.password.length).toBeGreaterThanOrEqual(8);
    expect(data.mechanics.map((m) => m.email)).toContain(DEMO_LOGINS.mechanic.email);
    expect(data.customers.map((c) => c.email)).toContain(DEMO_LOGINS.customer.email);
  });

  it('gives every account a unique lowercase email and a plain password to hash', () => {
    const emails = [...data.mechanics, ...data.customers].map((account) => account.email);
    expect(new Set(emails).size).toBe(emails.length);
    for (const account of [...data.mechanics, ...data.customers]) {
      expect(account.email).toBe(account.email.toLowerCase());
      expect(account.password.length).toBeGreaterThanOrEqual(8);
      expect(account).not.toHaveProperty('passwordHash');
    }
  });

  it('gives every customer a full 10-digit phone number with an area code', () => {
    // 555-0100 to 555-0199 are reserved for fictional use, so no seeded number reaches a real person.
    for (const customer of data.customers) {
      expect(customer.phone).toMatch(/^[2-9]\d{2}-555-01\d{2}$/);
    }
    const phones = data.customers.map((c) => c.phone);
    expect(new Set(phones).size).toBe(phones.length);
  });

  it('spreads customer area codes across the US, one per customer', () => {
    const areaCodes = data.customers.map((c) => c.phone.slice(0, 3));
    expect(new Set(areaCodes).size).toBe(data.customers.length);
  });

  it('links every vehicle to a customer, with some customers owning several', () => {
    const customerIds = new Set(data.customers.map((c) => key(c._id)));
    const owners = data.vehicles.map((v) => key(v.owner));
    for (const owner of owners) {
      expect(customerIds.has(owner)).toBe(true);
    }
    const perOwner = owners.reduce(
      (counts, id) => counts.set(id, (counts.get(id) ?? 0) + 1),
      new Map(),
    );
    expect([...perOwner.values()].some((count) => count > 1)).toBe(true);
  });

  it('keeps each license plate unique within its state and uses valid state codes', () => {
    const plates = data.vehicles.map((v) => `${v.state}:${v.licensePlate}`);
    expect(new Set(plates).size).toBe(plates.length);
    for (const vehicle of data.vehicles) {
      expect(US_STATE_CODES).toContain(vehicle.state);
      expect(vehicle.licensePlate).toBe(vehicle.licensePlate.toUpperCase());
    }
  });

  it('gives every vehicle a model year from 2000 to 2026 and a color from the list', () => {
    const colors = [
      'Black',
      'White',
      'Gray',
      'Silver',
      'Blue',
      'Red',
      'Green',
      'Yellow',
      'Orange',
      'Brown',
      'Tan',
      'Beige',
      'Gold',
      'Purple',
    ];
    for (const vehicle of data.vehicles) {
      expect(Number.isInteger(vehicle.year)).toBe(true);
      expect(vehicle.year).toBeGreaterThanOrEqual(2000);
      expect(vehicle.year).toBeLessThanOrEqual(2026);
      expect(colors).toContain(vehicle.color);
    }
  });

  it('covers every repair status and category, with some repairs unassigned', () => {
    const statuses = new Set(data.repairs.map((r) => r.status));
    const categories = new Set(data.repairs.map((r) => r.category));
    expect([...statuses].sort()).toEqual([...REPAIR_STATUSES].sort());
    expect([...categories].sort()).toEqual([...REPAIR_CATEGORIES].sort());
    expect(data.repairs.some((r) => r.mechanic === null)).toBe(true);
  });

  it('follows the repair rules: only Pending repairs may be unassigned', () => {
    for (const repair of data.repairs) {
      if (repair.status !== 'Pending') {
        expect(repair.mechanic).not.toBeNull();
      }
    }
  });

  it("sets each repair's customer to its vehicle's owner and orders the dates", () => {
    const ownerOf = new Map(data.vehicles.map((v) => [key(v._id), key(v.owner)]));
    for (const repair of data.repairs) {
      expect(key(repair.customer)).toBe(ownerOf.get(key(repair.vehicle)));
      expect(repair.expectedCompletionDate >= repair.dateReceived).toBe(true);
      expect(repair.estimatedCost).toBeGreaterThanOrEqual(0);
    }
  });

  it('numbers repairs WO-0001 upward and reports the last number for the counter', () => {
    const numbers = data.repairs.map((r) => r.repairNumber);
    expect(numbers[0]).toBe('WO-0001');
    expect(numbers.every((n) => /^WO-\d{4}$/.test(n))).toBe(true);
    expect(new Set(numbers).size).toBe(numbers.length);
    expect(data.lastRepairNumber).toBe(numbers.length);
  });

  it('gives the demo customer repairs in more than one status', () => {
    const demo = data.customers.find((c) => c.email === DEMO_LOGINS.customer.email);
    const statuses = new Set(
      data.repairs.filter((r) => key(r.customer) === key(demo._id)).map((r) => r.status),
    );
    expect(statuses.size).toBeGreaterThanOrEqual(2);
  });

  it('is deterministic, so demo data is the same on every run', () => {
    const again = buildSeedData();
    expect(again.repairs.map((r) => r.description)).toEqual(data.repairs.map((r) => r.description));
    expect(again.vehicles.map((v) => v.licensePlate)).toEqual(
      data.vehicles.map((v) => v.licensePlate),
    );
  });
});
