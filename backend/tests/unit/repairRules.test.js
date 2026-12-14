import {
  ACTIVE_REPAIR_STATUSES,
  REPAIR_CATEGORIES,
  REPAIR_STATUSES,
  assertRepairChangeAllowed,
} from '../../src/services/repairRules.js';
import { AppError } from '../../src/utils/AppError.js';

const MECHANIC_ID = '64b7f0c2a1b2c3d4e5f60718';
const OTHER_MECHANIC_ID = '64b7f0c2a1b2c3d4e5f60719';

const pendingUnassigned = { status: 'Pending', mechanic: null };
const pendingAssigned = { status: 'Pending', mechanic: MECHANIC_ID };
const inProgress = { status: 'In Progress', mechanic: MECHANIC_ID };
const completed = { status: 'Completed', mechanic: MECHANIC_ID };

// Returns the AppError thrown by `fn`, or fails the test if nothing is thrown.
function errorFrom(fn) {
  try {
    fn();
  } catch (err) {
    return err;
  }
  throw new Error('Expected an error to be thrown');
}

describe('repair constants', () => {
  it('lists exactly the three statuses in workflow order', () => {
    expect(REPAIR_STATUSES).toEqual(['Pending', 'In Progress', 'Completed']);
  });

  it('treats Pending and In Progress as active', () => {
    expect(ACTIVE_REPAIR_STATUSES).toEqual(['Pending', 'In Progress']);
  });

  it('lists the four PRD categories', () => {
    expect(REPAIR_CATEGORIES).toEqual(['Oil', 'Electronics', 'Engine', 'Body']);
  });
});

describe('assertRepairChangeAllowed', () => {
  describe('allowed changes', () => {
    it.each([
      ['start an assigned Pending repair', pendingAssigned, { status: 'In Progress' }],
      [
        'assign a mechanic and start in one change',
        pendingUnassigned,
        { mechanic: MECHANIC_ID, status: 'In Progress' },
      ],
      ['assign a mechanic to a Pending repair', pendingUnassigned, { mechanic: MECHANIC_ID }],
      ['unassign a Pending repair', pendingAssigned, { mechanic: null }],
      ['complete an In Progress repair', inProgress, { status: 'Completed' }],
      ['complete an assigned Pending repair', pendingAssigned, { status: 'Completed' }],
      ['move an In Progress repair back to Pending', inProgress, { status: 'Pending' }],
      ['reassign an In Progress repair', inProgress, { mechanic: OTHER_MECHANIC_ID }],
      ['edit notes on an unassigned repair', pendingUnassigned, { notes: 'Waiting on parts' }],
    ])('allows: %s', (_name, current, changes) => {
      expect(() => assertRepairChangeAllowed(current, changes)).not.toThrow();
    });
  });

  describe('a repair cannot leave Pending without a mechanic', () => {
    it.each([
      ['In Progress', { status: 'In Progress' }],
      ['Completed', { status: 'Completed' }],
    ])('rejects moving an unassigned repair to %s with 409', (_status, changes) => {
      const err = errorFrom(() => assertRepairChangeAllowed(pendingUnassigned, changes));

      expect(err).toBeInstanceOf(AppError);
      expect(err.statusCode).toBe(409);
      expect(err.message).toMatch(/mechanic/i);
    });

    it('rejects removing the mechanic from an In Progress repair with 409', () => {
      const err = errorFrom(() => assertRepairChangeAllowed(inProgress, { mechanic: null }));

      expect(err.statusCode).toBe(409);
    });

    it('rejects unassigning and starting in the same change', () => {
      const err = errorFrom(() =>
        assertRepairChangeAllowed(pendingAssigned, { mechanic: null, status: 'In Progress' }),
      );

      expect(err.statusCode).toBe(409);
    });
  });

  describe('Completed is final', () => {
    it.each([
      ['status back to In Progress', { status: 'In Progress' }],
      ['status back to Pending', { status: 'Pending' }],
      ['reassigning the mechanic', { mechanic: OTHER_MECHANIC_ID }],
      ['editing notes', { notes: 'Late note' }],
      ['an empty change', {}],
    ])('rejects %s with 409', (_name, changes) => {
      const err = errorFrom(() => assertRepairChangeAllowed(completed, changes));

      expect(err).toBeInstanceOf(AppError);
      expect(err.statusCode).toBe(409);
      expect(err.message).toMatch(/completed/i);
    });
  });

  describe('only the three statuses exist', () => {
    it.each(['Done', 'Delayed', 'pending', '', null, 42])(
      'rejects status %p with 400',
      (status) => {
        const err = errorFrom(() => assertRepairChangeAllowed(pendingAssigned, { status }));

        expect(err).toBeInstanceOf(AppError);
        expect(err.statusCode).toBe(400);
        expect(err.message).toMatch(/status/i);
      },
    );
  });
});
